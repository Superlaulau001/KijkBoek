// Sync van de eigen gegevens met de server (fase 1). Gedeelde live gegevens (chat e.d.) lopen NIET hier, maar via
// core/gedeeld. Zie docs/plan-fase1.md ('Sync'). De motor kent geen IndexedDB en geen Supabase: hij krijgt twee
// adapters mee, zodat hij met een nep-server getest kan worden (test/sync.test.js).
//
//   lokaal: { alle(store) → records van deze gebruiker (niet aanpassen: in core/store zijn het die uit het geheugen),
//             wissel({schrijf: {store: [records]}, weg: {store: [ids]}}) → eerst weg, dan schrijven, in één transactie,
//             verwijder({store: [ids]}), rij(fn) → voert fn uit in de schrijfrij van core/store (nooit tegelijk met een
//             gebruikerswijziging; kan fn opnieuw doen als een ander tabblad er net tussen schreef),
//             gewist(op) (optioneel) → elders is alles gewist: ook weg wat hier van vóór het account nog staat (overnemen.js),
//             begin() (optioneel) → vóór elke ronde: het geheugen bijwerken, of gooien als dit account weg is }
//   server: { stuur(tabel, rijen, {gewist, toestel, bon}) → rijen zoals ze op de server staan (met id en updated_at van de server); gewist: zie wasGewist, toestel en bon: zie onderweg.js,
//             haal(tabel, {vanaf, naId, limiet}) → rijen met (updated_at, id) > (vanaf, naId), op die volgorde }
//   alleen(fn) (optioneel) → voert fn uit terwijl geen ander tabblad iets verstuurt (tabbladen.js)
//   cursors: { get(tabel) → {at, id} of null, set(tabel, {at, id}) }   (servertijd, per account en tabel; 'gewist': zie onder, 'onderweg': onderweg.js)
//   server.laatsteBon(toestel) (optioneel) → het nummer dat het laatst aankwam, '' = nog geen, null = de server weet het niet
//   server.stand() (optioneel) → gewist_op van het account (servertijd) of null: 'Alles wissen' op een ander toestel
//   server.overzicht() (optioneel) → {gewist, teruggezet, laatste: {tabel: tijd van de nieuwste rij}}: in één vraag wat de twee hieronder en vier keer haal() zeggen.
//     null = de server kent dat nog niet, dan vragen we het los
//   server.teruggezet() (optioneel) → is de database teruggezet naar een backup? Zie teruggezet.js
//
// Volgorde: eerst omhoog (wat dirty is), dan omlaag (alles na de cursor). Laatste aankomst bij de server wint. Iets nog eens versturen omdat het antwoord
// wegviel, is geen nieuwe aankomst: zie onderweg.js. Haalde dit toestel nog nooit iets op, dan andersom: eerst omlaag (eerstHalen).
import { TABELLEN, VOLGORDE, naarServer, vanServer, controleer, wachtOpServer, SLEUTEL, EIGEN_ID_VANAF } from './servervorm.js';
import { bijOphalen, naVersturen, zoekLokaal } from './samenvoegen.js';
import { naWissen } from './records.js';
import { gat, inGat, hierLater, opnieuwVersturen } from './teruggezet.js';
import { alleRijen } from './ophalen.js';
import { gaatWeg, metBon, zekerWeten } from './onderweg.js';
import { maakPlanner } from './planner.js';

export const BROK = 500;              // records per keer omhoog
export const OVERLAP_MS = 5 * 60e3;   // 5 minuten terug, zodat een trage transactie op de server niet gemist wordt
export const TOMBSTONE_DAGEN = 30;    // zacht verwijderd en verstuurd: na 30 dagen ook lokaal weg
// Langer niet gesynchroniseerd: alles vergelijken, want de server ruimt tombstones na 90 dagen op (migratie 1, cron). Iets
// eerder dan die 90, zodat een klok die achterloopt of een cron die op een ander moment draait, geen verwijdering laat missen.
export const VOLLEDIG_DAGEN = 80;
/** Na een eigen wijziging gaat die alleen omhoog. Is het langer dan dit geleden dat er ook iets werd opgehaald, dan dat meteen mee. */
export const VERS_MS = 5 * 60e3;

/** Kom je zo kort na een hele ronde terug in de app (even een berichtje gelezen), dan hoeft er niet weer een. Wat nog weg moet, gaat wel. */
export const TERUG_MS = 60e3;

const DAG = 864e5;

const brokken = (a, n) => { const out = []; for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n)); return out };
const per = () => Object.fromEntries(VOLGORDE.map(s => [s, []]));

/** Id's van eigen films (hun titel mag wel naar de server, ook in lijsten). */
const eigenIdsVan = films => new Set(films.filter(f => f.custom || Number(f.film_id) >= EIGEN_ID_VANAF).map(f => Number(f.film_id)));

/**
 * Weigerde de database de rij zelf, of lag het aan netwerk, sessie of server? Alleen het eerste ligt aan een rij.
 * SQLSTATE: 21 (zelfde sleutel twee keer in één brok), 22 (ongeldige waarde), 23 (check, not null), P0 (grens per
 * account). Niet: 23503 (account bestaat niet meer) en 42501 (geen rechten, bijv. zonder sessie): dat geldt voor alles.
 */
export const geweigerd = e => !!e && typeof e.code === 'string' && /^(21|22|23|P0)[0-9A-Z]{3}$/.test(e.code) && e.code !== '23503';

/** Rijen die de database weigerde: store:id → updated_at op dat moment. Pas opnieuw proberen als het record verandert
 *  (of na het herstarten van de app), zodat één slechte rij niet elke ronde tientallen verzoeken kost. */
const afgewezen = new Map();

/** Een brok versturen. Weigert de database hem, dan in tweeën en opnieuw, tot de rij(en) die niet mogen gevonden zijn:
 *  die blijven dirty, de rest gaat gewoon mee. Andere fouten (geen netwerk): gooien, de hele ronde later opnieuw. */
async function stuurVeilig(stuur, brok, afwijzen) {
  try { return await stuur(brok) }
  catch (e) {
    if (!geweigerd(e)) throw e;
    if (brok.length === 1) { afwijzen(brok[0][0], e.code); return [] }
    const h = Math.ceil(brok.length / 2);
    return [...await stuurVeilig(stuur, brok.slice(0, h), afwijzen), ...await stuurVeilig(stuur, brok.slice(h), afwijzen)];
  }
}

/** fn(n) terwijl geen ander tabblad iets verstuurt. Eerst kijken wat dat ander intussen deed: wat het bewaarde of al verstuurde (begin), en of een brok waar
 *  het geen antwoord op kreeg toch aankwam (n = hoeveel records daardoor de versie van de server kregen). */
const naElkaar = (ctx, fn) => (ctx.alleen || (f => f()))(async () => { await ctx.lokaal.begin?.(); return fn(await zekerWeten(ctx)) });

/**
 * Omhoog: alle dirty records, per tabel in brokken. Een record dat intussen opnieuw gewijzigd is, blijft dirty.
 * Krijgt een film of voorkeur van de server een ander id (dezelfde key bestond daar al), dan neemt het toestel dat over.
 * Wat ongeldig is of door de database geweigerd wordt, blijft dirty en staat in fouten; de rest gaat wel mee.
 * Een weggehaalde film gaat als laatste, na zijn kijkbeurten. Viel de verbinding er net tussen weg, dan leek het voor je andere toestellen alsof er nog een
 * kijkbeurt bij kwam, en zetten die de film terug (records.js, levendDoc). Haal je hem weg terwijl deze ronde al bezig is, dan wacht hij op de volgende:
 * zijn kijkbeurten gingen dan nog niet mee.
 * Veel films zijn veel brokken. Wordt er intussen op een ander toestel alles gewist, dan stopt het daar: anders kwam de rest alsnog terug.
 * Elk brok gaat in zijn eigen beurt (naElkaar). Veranderde een film terwijl we daarop wachtten, dan gaat die niet mee: de nieuwe versie gaat met de volgende ronde.
 * → {aantal, daar, fouten: [{store, id, updated_at, velden}], gewist}  (updated_at: de versie die geweigerd werd; daar: zie n bij naElkaar)
 */
async function omhoog(ctx) {
  const { lokaal, server, cursors } = ctx, gewist = (cursors.get('gewist') || {}).at;
  let aantal = 0, daar = 0, brokkenWeg = 0; const fouten = [];
  const eigenIds = eigenIdsVan(await lokaal.alle('films_v3'));
  for (const [store, laatst] of [...VOLGORDE.map(s => [s, false]), ['films_v3', true]]) {
    const mis = new Set(fouten.map(f => f.store + f.id + f.updated_at));   // een kijkbeurt die de server niet wil, houdt zijn film niet tegen
    const wacht = new Set(laatst ? (await lokaal.alle('logs')).filter(l => l.dirty && !mis.has('logs' + l.id + l.updated_at)).map(l => l.film_key) : []);
    const vuil = (await lokaal.alle(store)).filter(r => r.dirty && !wachtOpServer(store, r) && (store !== 'films_v3' || !!r.deleted_at === laatst) && !(laatst && wacht.has(r.key)));
    const goed = [];
    for (const r of vuil) {
      const rij = naarServer(store, r, { eigenIds }), f = controleer(store, rij);
      if (f.length) fouten.push({ store, id: r.id, updated_at: r.updated_at, velden: f });
      else if (afgewezen.get(store + ':' + r.id) === r.updated_at) fouten.push({ store, id: r.id, updated_at: r.updated_at, velden: ['server'] });
      else goed.push([r, rij]);
    }
    const afwijzen = (r, code) => { afgewezen.set(store + ':' + r.id, r.updated_at); fouten.push({ store, id: r.id, updated_at: r.updated_at, velden: ['server:' + code] }) };
    for (const deel of brokken(goed, BROK)) {
      if (brokkenWeg++ && await wasGewist(ctx)) return { aantal, daar, fouten: [], gewist: true };
      await naElkaar(ctx, async n => {
        daar += n; const nog = new Map((await lokaal.alle(store)).filter(x => x.dirty).map(x => [x.id, x.updated_at]));
        const brok = deel.filter(([r]) => nog.get(r.id) === r.updated_at); if (!brok.length) return;
        const klaar = gaatWeg(cursors, store, brok.map(([r]) => r));
        const terug = await stuurVeilig(b => metBon(cursors, b.map(([r]) => r.id), nr => server.stuur(TABELLEN[store], b.map(([, rij]) => rij), { gewist, ...nr })), brok, afwijzen);
        const sl = SLEUTEL[store], opSleutel = new Map(terug.map(t => [sl ? t[sl] : t.id, t]));
        await lokaal.rij(async () => {
          const nu = new Map((await lokaal.alle(store)).map(x => [x.id, x]));
          const schrijf = [], weg = [];
          for (const [r] of brok) {
            const s = opSleutel.get(sl ? r[sl] : r.id); if (!s) continue;
            const cur = nu.get(r.id); if (!cur) continue;            // intussen echt weg ('Alles wissen'): niets doen
            const na = naVersturen(store, cur, s, cur.updated_at !== r.updated_at); schrijf.push(na); if (na.openbaar !== cur.openbaar) daar++;
            if (s.id !== r.id) weg.push(r.id);
          }
          await lokaal.wissel({ schrijf: { [store]: schrijf }, weg: { [store]: weg } });   // ander id: oud weg en nieuw erin, nooit half
          aantal += schrijf.length;
        });
        klaar(terug);
      });
    }
  }
  return { aantal, daar, fouten, gewist: false };
}

/** Zacht verwijderd, verstuurd en ouder dan 30 dagen: lokaal echt weg. Zoeken en weghalen in één stap van de rij: een
 *  film die je net opnieuw toevoegde (zelfde record, nu weer levend), mag niet alsnog verdwijnen. Ook niet als er nog een kijkbeurt bij hoort: je logde
 *  hem hier, en had hem lang geleden op een ander toestel weggehaald. Zonder die film was de kijkbeurt nergens meer te zien (bewaren.js, teHerstellen). */
async function ruimTombstonesOp({ lokaal }, nu) {
  let n = 0;
  await lokaal.rij(async () => {
    const weg = per(), gelogd = new Set((await lokaal.alle('logs')).filter(l => !l.deleted_at).map(l => l.film_key)); n = 0;   // een stap kan opnieuw moeten (een ander tabblad schreef er net tussen)
    for (const s of VOLGORDE) for (const r of await lokaal.alle(s)) {
      if (r.deleted_at && !r.dirty && nu - Date.parse(r.deleted_at) > TOMBSTONE_DAGEN * DAG && !(s === 'films_v3' && gelogd.has(r.key))) { weg[s].push(r.id); n++ }
    }
    if (n) await lokaal.verwijder(weg);
  });
  return n;
}

/**
 * Omlaag: per tabel alles na de cursor (met 5 minuten overlap), in pagina's. Samenvoegen met samenvoegen.js.
 * Was de laatste sync langer dan VOLLEDIG_DAGEN geleden, dan alles ophalen en wat lokaal schoon is maar op de server
 * ontbreekt weghalen (die tombstones zijn op de server al opgeruimd).
 * Staat er van een tabel niets op het toestel, dan telt de cursor niet en komt alles: de records staan in IndexedDB en de
 * cursor in localStorage, dus het ene kan weg zijn terwijl het andere er nog is. Je films bleven dan voor altijd weg.
 * De cursor: {at, id} = de laatste rij die binnenkwam (servertijd). Verder tijden van de klok van het toestel (die kan voor- of achterlopen,
 * dus niet mengen): gesynct = wanneer dit toestel voor het laatst ophaalde, sinds = wanneer die laatste rij binnenkwam.
 * De overlap is er voor een trage transactie, die na ons vorige bezoek nog iets met een eerder tijdstip neerzette. Keek een ronde meer dan
 * vijf minuten na de laatste rij nog eens terug, dan komt daar niets meer bij: `rustig`. Dan verder precies vanaf die rij. Anders haalde na
 * een import elke ronde al je films opnieuw op, elke keer dat je de app opende.
 * g = de server is teruggezet (teruggezet.js): wat hier uit dat stuk staat en later is dan wat er binnenkomt, blijft.
 * stores = welke tabellen; eerst = vóór het versturen (eerstHalen): dan hoeft een tabel waar op de server niets in staat niet.
 * o = wat server.overzicht() aan het begin van de ronde zei. Is een tabel `rustig` en staat er niets nieuwers dan zijn cursor, dan vragen we niets. Ook niet als hij hier en daar leeg is. Verder altijd wel: zolang
 * hij niet rustig is, kan er nog iets met een eerder tijdstip bij komen, en dat zie je niet aan de nieuwste rij.
 * → aantal records dat lokaal veranderde
 */
async function omlaag({ lokaal, server, cursors }, nu, g, o, stores = VOLGORDE, eerst = false) {
  let aantal = 0;
  for (const store of stores) {
    const tabel = TABELLEN[store], leeg = !(await lokaal.alle(store)).length, c = leeg ? null : cursors.get(tabel);
    // gesynct ontbreekt bij oude cursors: dan het moment van de laatste rij (één keer te vaak volledig is niet erg)
    const volledig = !!c && nu - (c.gesynct || Date.parse(c.at)) > VOLLEDIG_DAGEN * DAG;
    const rustig = !!c && !volledig && !!c.rustig;
    const daar = o && !g ? o.laatste[tabel] || '' : null;
    if (daar !== null && (c ? rustig && daar <= c.at : (leeg || eerst) && !daar)) { if (c) cursors.set(tabel, { ...c, gesynct: nu }); continue }
    const vanaf = !c || volledig ? null : rustig ? c.at : new Date(Date.parse(c.at) - OVERLAP_MS).toISOString();
    const rijen = await alleRijen(server, tabel, vanaf, rustig ? c.id : null);
    // niets binnen (de meeste rondes): geen stap in de schrijfrij nodig
    if (rijen.length || volledig) await lokaal.rij(async () => {
      const lokale = await lokaal.alle(store), sl = SLEUTEL[store];
      const opId = new Map(lokale.map(r => [r.id, r])), opSleutel = sl ? new Map(lokale.map(r => [r[sl], r])) : null;
      const gelogd = new Set(store === 'films_v3' && lokale.some(r => r.dirty) ? (await lokaal.alle('logs')).filter(l => !l.deleted_at).map(l => l.film_key) : []);
      const schrijf = new Map(), weg = new Set();
      for (const rij of rijen) {
        const binnen = vanServer(store, rij), l = zoekLokaal(store, binnen, opId, opSleutel);
        // al bekend (eigen wijziging). Ouder dan wat hier staat, kan alleen na het terugzetten van de server
        if (l && !l.dirty && l.id === binnen.id && (l.updated_at >= binnen.updated_at || hierLater(l, binnen, g))) continue;
        const { record, weg: w } = bijOphalen(store, l, binnen, gelogd.has(binnen.key));
        if (w) { weg.add(w); opId.delete(w) }
        if (record) { schrijf.set(record.id, record); opId.set(record.id, record); if (sl) opSleutel.set(record[sl], record) }
      }
      if (volledig) {
        const opServer = new Set(rijen.map(r => r.id));
        for (const r of lokale) if (!r.dirty && !opServer.has(r.id) && !schrijf.has(r.id) && !inGat(r, g)) weg.add(r.id);
      }
      for (const id of schrijf.keys()) weg.delete(id);
      await lokaal.wissel({ schrijf: { [store]: [...schrijf.values()] }, weg: { [store]: [...weg] } });
      aantal += schrijf.size + weg.size;
    });
    const laatste = rijen.reduce((m, r) => (!m || r.updated_at > m.updated_at || (r.updated_at === m.updated_at && r.id > m.id) ? r : m), null);
    // na een volledige ronde staat de laatste rij vaak nog steeds lang geleden: gesynct voorkomt dat elke ronde volledig wordt
    if (laatste && !(c && c.at === laatste.updated_at && c.id === laatste.id)) cursors.set(tabel, { at: laatste.updated_at, id: laatste.id, gesynct: nu, sinds: nu });
    else if (c) { const sinds = c.sinds ?? nu; cursors.set(tabel, { ...c, gesynct: nu, sinds, rustig: rustig || nu - sinds > OVERLAP_MS }) }
  }
  return aantal;
}

/**
 * Kwam er van een tabel hier nog nooit iets binnen, en veranderde je er al wel iets in? Een nieuwe telefoon waar het ophalen eerst niet lukte. Dan die tabel eerst
 * omlaag: wat je hier maakte en wat er al stond wordt één (samenvoegen.js, losGemaakt), en dat gaat daarna omhoog. Lukt het niet, dan gaat er ook niets omhoog.
 */
async function eerstHalen(ctx, nu, g, o) {
  const nieuw = [];
  for (const s of VOLGORDE) if (!ctx.cursors.get(TABELLEN[s]) && (await ctx.lokaal.alle(s)).some(r => r.dirty)) nieuw.push(s);
  return nieuw.length ? omlaag(ctx, nu, g, o, nieuw, true) : 0;
}

/**
 * Is er op een ander toestel 'Alles wissen' gedaan (migratie 2, wis_alles)? Dan staat er op de server een nieuwere
 * gewist_op dan dit toestel kent: alles van dit account hier weg (ook wat nog niet verstuurd was: alles wissen is
 * alles wissen; alleen wat je hier daarna nog maakte blijft, records.js naWissen), cursors terug, en daarna gewoon
 * verder (omlaag haalt op wat er sindsdien op de server staat).
 * De eerste keer op een toestel (of als de cursors weg zijn) gaat alleen weg wat hier van vóór dat wissen is en al verstuurd was. De rest is nieuwer.
 * Elk brok zegt erbij welk wissen dit toestel kent, zodat de server een brok kan weigeren dat nog onderweg was toen er gewist werd.
 * o = server.overzicht(), als dat net gevraagd is.
 * → true als er gewist is
 */
async function wasGewist({ lokaal, server, cursors }, o) {
  if (!server.stand) return false;
  const op = (o ? o.gewist : await server.stand()) || '', bekend = cursors.get('gewist');
  if (bekend && (!op || op <= bekend.at)) return false;   // servertijden van PostgREST zijn als tekst te vergelijken
  let gewist = !!bekend;
  if (op) await lokaal.rij(async () => {
    const alles = per(); for (const s of VOLGORDE) alles[s] = await lokaal.alle(s);
    const uit = naWissen(alles, op, { eerste: !bekend });
    if (gewist ||= VOLGORDE.some(s => uit.weg[s].length)) await lokaal.wissel(uit);
  });
  if (gewist) for (const s of VOLGORDE) cursors.set(TABELLEN[s], null);
  if (bekend) await lokaal.gewist?.(op);
  cursors.set('gewist', { at: op });
  return gewist;
}

/**
 * Eén volledige sync: (hoe staat de server ervoor?), (gewist elders?), (nog iets onderweg?), (nog nooit iets opgehaald?), omhoog, omlaag, opruimen. Gooit een fout als de server niet bereikbaar is; wat al gelukt is
 * blijft gelukt (dirty records die nog niet verstuurd zijn, gaan de volgende keer mee).
 * Met heel: false alleen het eerste deel (na een eigen wijziging): dat scheelt twee derde van de verzoeken.
 * → {omhoog, omlaag, opgeruimd, fouten, gewist, heel}
 */
export async function syncEenKeer(ctx, nu = Date.now(), { heel = true } = {}) {
  if (ctx.lokaal.begin) await ctx.lokaal.begin();
  const o = heel && ctx.server.overzicht ? await ctx.server.overzicht() : null;
  const [vooraf, g] = await Promise.all([wasGewist(ctx, o), heel ? gat(ctx, o) : null]), voor = (ctx.cursors.get('onderweg') || {}).brok ? await naElkaar(ctx, n => n) : 0;
  const eerst = heel || vooraf ? await eerstHalen(ctx, nu, g, o) : 0, up = await omhoog(ctx), daar = voor + eerst + up.daar, gewist = vooraf || up.gewist;
  if (!heel && !gewist) return { omhoog: up.aantal, omlaag: daar, opgeruimd: 0, fouten: up.fouten, gewist, heel: false };
  const down = daar + await omlaag(ctx, nu, g, o);
  // de server is teruggezet: wat hij kwijt is nog een keer omhoog, en pas daarna opruimen (ook iets weghalen moet hij opnieuw horen)
  const nog = g && await opnieuwVersturen(ctx, g) ? await omhoog(ctx) : { aantal: 0, fouten: up.fouten, gewist };
  const opgeruimd = await ruimTombstonesOp(ctx, nu);
  return { omhoog: up.aantal + nog.aantal, omlaag: down, opgeruimd, fouten: nog.fouten, gewist: gewist || nog.gewist, heel: true };
}

// ---------- wanneer: bij starten, kort na een wijziging, als de verbinding terugkomt, als de app weer voor komt ----------

let planner = null, laatstHeel = -Infinity;
/** Lukte er net nog een hele ronde? Zo niet, dan eerst kijken of de server echt alles heeft (vóór uitloggen). */
export const isVers = () => Date.now() - laatstHeel <= VERS_MS;
/** Seintje na een wijziging in core/store (doet niets zolang er geen sync gestart is, dus zonder account). */
export const naWijziging = () => planner && planner.seintje();

/**
 * Start de sync (fase 1, na inloggen). ctx = {lokaal, server, cursors}; opties: onKlaar(uitkomst), onFout(err), luister
 * (functie die `nu`, `weg` en `terug` aan gebeurtenissen koppelt: online, app naar de achtergrond, app weer voor; geeft een stop-functie terug).
 * Geeft een stop-functie terug; die geeft een Promise die klaar is als een lopende ronde af is.
 * Zonder ctx (geen account, flags.accounts uit) gebeurt er niets.
 */
export function startSync(ctx, { onKlaar = () => {}, onFout = e => console.warn('Sync mislukt:', e), luister, wacht, beurt = fn => fn() } = {}) {
  if (!ctx) return () => {};
  laatstHeel = -Infinity;
  const p = planner = maakPlanner(async heel => {
    const nu = Date.now(); heel ||= nu - laatstHeel > VERS_MS;
    let uit; try { uit = await beurt(() => syncEenKeer(ctx, nu, { heel })) } catch (e) { onFout(e); return false }   // beurt: één tabblad tegelijk
    if (uit.heel) laatstHeel = nu;
    onKlaar(uit); return uit;
  }, { wacht });
  const terug = async () => {
    const sinds = Date.now() - laatstHeel; if (!(sinds >= 0 && sinds < TERUG_MS)) return p.nu();   // onder nul: de klok van het toestel is verzet
    try { for (const s of VOLGORDE) if ((await ctx.lokaal.alle(s)).some(r => r.dirty)) return p.seintje() } catch (e) { return p.nu() }
  };
  const stop = luister ? luister(() => p.nu(), () => p.weg(), terug) : () => {};
  p.nu();
  // stoppen: geen nieuwe rondes meer; geeft een Promise die klaar is als een lopende ronde af is
  return () => { stop(); p.stop(); if (planner === p) planner = null; return p.lopend() };
}

/** Nu meteen synchroniseren (bijv. vóór uitloggen). Loopt er al een ronde, dan die afwachten en daarna een verse
 *  (anders gaat een wijziging van tijdens die ronde niet mee). Zonder gestarte sync: niets. */
export async function syncNow() {
  const p = planner; if (!p) return { omhoog: 0, omlaag: 0 };
  if (p.bezig()) await p.nu();
  return p.nu();
}
