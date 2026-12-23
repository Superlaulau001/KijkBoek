// Sync van de eigen gegevens met de server (fase 1). Gedeelde live gegevens (chat e.d.) lopen NIET hier, maar via
// core/gedeeld. Zie docs/plan-fase1.md ('Sync'). De motor kent geen IndexedDB en geen Supabase: hij krijgt twee
// adapters mee, zodat hij met een nep-server getest kan worden (test/sync.test.js).
//
//   lokaal: { alle(store) → records van deze gebruiker (niet aanpassen: in core/store zijn het die uit het geheugen),
//             wissel({schrijf: {store: [records]}, weg: {store: [ids]}}) → eerst weg, dan schrijven, in één transactie,
//             verwijder({store: [ids]}), rij(fn) → voert fn uit in de schrijfrij van core/store (nooit tegelijk met een
//             gebruikerswijziging; kan fn opnieuw doen als een ander tabblad er net tussen schreef),
//             begin() (optioneel) → vóór elke ronde: het geheugen bijwerken, of gooien als dit account weg is }
//   server: { stuur(tabel, rijen, {gewist}) → rijen zoals ze op de server staan (met id en updated_at van de server); gewist: zie wasGewist,
//             haal(tabel, {vanaf, naId, limiet}) → rijen met (updated_at, id) > (vanaf, naId), op die volgorde }
//   cursors: { get(tabel) → {at, id} of null, set(tabel, {at, id}) }   (servertijd, per account en tabel; 'gewist': zie onder)
//   server.stand() (optioneel) → gewist_op van het account (servertijd) of null: 'Alles wissen' op een ander toestel
//
// Volgorde: eerst omhoog (wat dirty is), dan omlaag (alles na de cursor). Laatste aankomst bij de server wint.
import { TABELLEN, VOLGORDE, naarServer, vanServer, controleer, SLEUTEL, EIGEN_ID_VANAF } from './servervorm.js';
import { bijOphalen, zoekLokaal } from './samenvoegen.js';
import { naWissen } from './records.js';

export const BROK = 500;              // records per keer omhoog
export const PAGINA = 1000;           // rijen per keer omlaag
export const OVERLAP_MS = 5 * 60e3;   // 5 minuten terug, zodat een trage transactie op de server niet gemist wordt
export const TOMBSTONE_DAGEN = 30;    // zacht verwijderd en verstuurd: na 30 dagen ook lokaal weg
// Langer niet gesynchroniseerd: alles vergelijken, want de server ruimt tombstones na 90 dagen op (migratie 1, cron). Iets
// eerder dan die 90, zodat een klok die achterloopt of een cron die op een ander moment draait, geen verwijdering laat missen.
export const VOLLEDIG_DAGEN = 80;
/** Mislukt een ronde (server even weg, slecht netwerk), dan vanzelf opnieuw na zoveel ms; blijft het mislukken, dan steeds de laatste. */
export const OPNIEUW = [10e3, 30e3, 120e3, 300e3];
/** Na een eigen wijziging gaat die alleen omhoog. Is het langer dan dit geleden dat er ook iets werd opgehaald, dan dat meteen mee. */
export const VERS_MS = 5 * 60e3;
/** Blijf je bezig (steeds binnen `wacht` ms iets nieuws), dan gaat er hooguit na zoveel ms toch iets omhoog. */
export const HOOGUIT_MS = 10e3;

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
  try { return await stuur(brok.map(([, rij]) => rij)) }
  catch (e) {
    if (!geweigerd(e)) throw e;
    if (brok.length === 1) { afwijzen(brok[0][0], e.code); return [] }
    const h = Math.ceil(brok.length / 2);
    return [...await stuurVeilig(stuur, brok.slice(0, h), afwijzen), ...await stuurVeilig(stuur, brok.slice(h), afwijzen)];
  }
}

/**
 * Omhoog: alle dirty records, per tabel in brokken. Een record dat intussen opnieuw gewijzigd is, blijft dirty.
 * Krijgt een film of voorkeur van de server een ander id (dezelfde key bestond daar al), dan neemt het toestel dat over.
 * Wat ongeldig is of door de database geweigerd wordt, blijft dirty en staat in fouten; de rest gaat wel mee.
 * Een weggehaalde film gaat als laatste, na zijn kijkbeurten. Viel de verbinding er net tussen weg, dan leek het voor je andere toestellen alsof er nog een
 * kijkbeurt bij kwam, en zetten die de film terug (records.js, levendDoc).
 * Veel films zijn veel brokken. Wordt er intussen op een ander toestel alles gewist, dan stopt het daar: anders kwam de rest alsnog terug.
 * → {aantal, fouten: [{store, id, updated_at, velden}], gewist}  (updated_at: de versie die geweigerd werd)
 */
async function omhoog(ctx) {
  const { lokaal, server, cursors } = ctx, gewist = (cursors.get('gewist') || {}).at;
  let aantal = 0, brokkenWeg = 0; const fouten = [];
  const eigenIds = eigenIdsVan(await lokaal.alle('films_v3'));
  for (const [store, laatst] of [...VOLGORDE.map(s => [s, false]), ['films_v3', true]]) {
    const vuil = (await lokaal.alle(store)).filter(r => r.dirty && (store !== 'films_v3' || !!r.deleted_at === laatst));
    const goed = [];
    for (const r of vuil) {
      const rij = naarServer(store, r, { eigenIds }), f = controleer(store, rij);
      if (f.length) fouten.push({ store, id: r.id, updated_at: r.updated_at, velden: f });
      else if (afgewezen.get(store + ':' + r.id) === r.updated_at) fouten.push({ store, id: r.id, updated_at: r.updated_at, velden: ['server'] });
      else goed.push([r, rij]);
    }
    const afwijzen = (r, code) => { afgewezen.set(store + ':' + r.id, r.updated_at); fouten.push({ store, id: r.id, updated_at: r.updated_at, velden: ['server:' + code] }) };
    for (const brok of brokken(goed, BROK)) {
      if (brokkenWeg++ && await wasGewist(ctx)) return { aantal, fouten: [], gewist: true };
      const terug = await stuurVeilig(rijen => server.stuur(TABELLEN[store], rijen, { gewist }), brok, afwijzen);
      const sl = SLEUTEL[store], opSleutel = new Map(terug.map(t => [sl ? t[sl] : t.id, t]));
      await lokaal.rij(async () => {
        const nu = new Map((await lokaal.alle(store)).map(x => [x.id, x]));
        const schrijf = [], weg = [];
        for (const [r] of brok) {
          const s = opSleutel.get(sl ? r[sl] : r.id); if (!s) continue;
          const cur = nu.get(r.id); if (!cur) continue;            // intussen echt weg ('Alles wissen'): niets doen
          const ongewijzigd = cur.updated_at === r.updated_at;
          schrijf.push({ ...cur, id: s.id, created_at: s.created_at || cur.created_at, ...(ongewijzigd ? { updated_at: s.updated_at, dirty: 0 } : {}) });
          if (s.id !== r.id) weg.push(r.id);
        }
        await lokaal.wissel({ schrijf: { [store]: schrijf }, weg: { [store]: weg } });   // ander id: oud weg en nieuw erin, nooit half
        aantal += schrijf.length;
      });
    }
  }
  return { aantal, fouten, gewist: false };
}

/** Zacht verwijderd, verstuurd en ouder dan 30 dagen: lokaal echt weg. Zoeken en weghalen in één stap van de rij: een
 *  film die je net opnieuw toevoegde (zelfde record, nu weer levend), mag niet alsnog verdwijnen. */
async function ruimTombstonesOp({ lokaal }, nu) {
  let n = 0;
  await lokaal.rij(async () => {
    const weg = per(); n = 0;   // een stap kan opnieuw moeten (een ander tabblad schreef er net tussen)
    for (const s of VOLGORDE) for (const r of await lokaal.alle(s)) {
      if (r.deleted_at && !r.dirty && nu - Date.parse(r.deleted_at) > TOMBSTONE_DAGEN * DAG) { weg[s].push(r.id); n++ }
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
 * → aantal records dat lokaal veranderde
 */
async function omlaag({ lokaal, server, cursors }, nu) {
  let aantal = 0;
  for (const store of VOLGORDE) {
    const tabel = TABELLEN[store], c = (await lokaal.alle(store)).length ? cursors.get(tabel) : null;
    // gesynct ontbreekt bij oude cursors: dan het moment van de laatste rij (één keer te vaak volledig is niet erg)
    const volledig = !!c && nu - (c.gesynct || Date.parse(c.at)) > VOLLEDIG_DAGEN * DAG;
    const rustig = !!c && !volledig && !!c.rustig;
    let vanaf = !c || volledig ? null : rustig ? c.at : new Date(Date.parse(c.at) - OVERLAP_MS).toISOString(), naId = rustig ? c.id : null;
    const rijen = [];
    // Door tot een lege pagina, niet tot een korte: geeft de server minder rijen per keer dan gevraagd (max_rows in Supabase
    // lager dan PAGINA), dan zou je anders rijen missen, en bij een volledige ronde zelfs lokale records weghalen.
    for (;;) {
      const p = await server.haal(tabel, { vanaf, naId, limiet: PAGINA });
      if (!p.length) break;
      rijen.push(...p);
      const z = p[p.length - 1];
      if (z.updated_at === vanaf && z.id === naId) break;   // geen voortgang (kan niet): niet eindeloos blijven vragen
      vanaf = z.updated_at; naId = z.id;
    }
    // niets binnen (de meeste rondes): geen stap in de schrijfrij nodig
    if (rijen.length || volledig) await lokaal.rij(async () => {
      const lokale = await lokaal.alle(store), sl = SLEUTEL[store];
      const opId = new Map(lokale.map(r => [r.id, r])), opSleutel = sl ? new Map(lokale.map(r => [r[sl], r])) : null;
      const schrijf = new Map(), weg = new Set();
      for (const rij of rijen) {
        const binnen = vanServer(store, rij), l = zoekLokaal(store, binnen, opId, opSleutel);
        if (l && !l.dirty && l.id === binnen.id && l.updated_at === binnen.updated_at) continue;   // eigen wijziging, al bekend
        const { record, weg: w } = bijOphalen(store, l, binnen);
        if (w) { weg.add(w); opId.delete(w) }
        if (record) { schrijf.set(record.id, record); opId.set(record.id, record); if (sl) opSleutel.set(record[sl], record) }
      }
      if (volledig) {
        const opServer = new Set(rijen.map(r => r.id));
        for (const r of lokale) if (!r.dirty && !opServer.has(r.id) && !schrijf.has(r.id)) weg.add(r.id);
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
 * Is er op een ander toestel 'Alles wissen' gedaan (migratie 2, wis_alles)? Dan staat er op de server een nieuwere
 * gewist_op dan dit toestel kent: alles van dit account hier weg (ook wat nog niet verstuurd was: alles wissen is
 * alles wissen; alleen wat je hier daarna nog maakte blijft, records.js naWissen), cursors terug, en daarna gewoon
 * verder (omlaag haalt op wat er sindsdien op de server staat).
 * De eerste keer op een toestel wordt gewist_op alleen onthouden: wat hier staat, is nieuwer dan dat wissen.
 * Elk brok zegt erbij welk wissen dit toestel kent, zodat de server een brok kan weigeren dat nog onderweg was toen er gewist werd.
 * → true als er gewist is
 */
async function wasGewist({ lokaal, server, cursors }) {
  if (!server.stand) return false;
  const op = (await server.stand()) || '', bekend = cursors.get('gewist');
  if (!bekend) { cursors.set('gewist', { at: op }); return false }
  if (!op || op <= bekend.at) return false;   // servertijden van PostgREST zijn als tekst te vergelijken
  await lokaal.rij(async () => {
    const alles = per(); for (const s of VOLGORDE) alles[s] = await lokaal.alle(s);
    await lokaal.wissel(naWissen(alles, op));
  });
  for (const s of VOLGORDE) cursors.set(TABELLEN[s], null);
  cursors.set('gewist', { at: op });
  return true;
}

/**
 * Eén volledige sync: (gewist elders?), omhoog, opruimen, omlaag. Gooit een fout als de server niet bereikbaar is; wat al gelukt is
 * blijft gelukt (dirty records die nog niet verstuurd zijn, gaan de volgende keer mee).
 * Met heel: false alleen het eerste deel (na een eigen wijziging): dat scheelt twee derde van de verzoeken.
 * → {omhoog, omlaag, opgeruimd, fouten, gewist, heel}
 */
export async function syncEenKeer(ctx, nu = Date.now(), { heel = true } = {}) {
  if (ctx.lokaal.begin) await ctx.lokaal.begin();
  const vooraf = await wasGewist(ctx), up = await omhoog(ctx), gewist = vooraf || up.gewist;
  if (!heel && !gewist) return { omhoog: up.aantal, omlaag: 0, opgeruimd: 0, fouten: up.fouten, gewist, heel: false };
  const opgeruimd = await ruimTombstonesOp(ctx, nu);
  const down = await omlaag(ctx, nu);
  return { omhoog: up.aantal, omlaag: down, opgeruimd, fouten: up.fouten, gewist, heel: true };
}

// ---------- wanneer: bij starten, kort na een wijziging, als de verbinding terugkomt, als de app weer voor komt ----------

/**
 * Planner: voert `doe(heel)` nooit twee keer tegelijk uit. seintje() = binnenkort versturen (samengevoegd, na `wacht` ms);
 * nu() = meteen een hele ronde. Komt er tijdens een ronde iets bij, dan volgt er direct daarna nog één.
 * weg() = de app gaat naar de achtergrond: wat nog wachtte meteen versturen, en wat er dan nog net bij komt ook (iOS geeft maar een paar
 * tellen). Anders stond een film die je net opsloeg pas op de server als je de app weer opende. Tot de volgende nu().
 * Geeft doe() false (mislukt), dan vanzelf nog eens na opnieuw[0] ms, daarna opnieuw[1], enzovoort: anders bleef een wijziging
 * op het toestel tot je weer iets veranderde of de app opnieuw opende.
 */
export function maakPlanner(doe, { wacht = 2000, hooguit = HOOGUIT_MS, opnieuw = OPNIEUW, timer = setTimeout, stopTimer = clearTimeout } = {}) {
  let bezig = null, nogEens = false, heel = false, t = null, mis = 0, gestopt = false, eerste = 0, haast = false;
  function straks(ms) { if (t) stopTimer(t); t = timer(() => { t = null; begin() }, ms); t?.unref?.() }   // unref: alleen Node (tests)
  function begin() {
    if (t) { stopTimer(t); t = null }
    eerste = 0;
    if (bezig) { nogEens = true; return bezig }
    const h = heel; heel = false;
    return bezig = (async () => {
      let gelukt = false;
      try { const uit = await doe(h); gelukt = uit !== false; return uit }
      finally {
        bezig = null; mis = gelukt ? 0 : mis + 1; heel ||= !gelukt && h;
        // staat er al een seintje klaar, dan is dat eerder: niet uitstellen
        if (!gestopt && !t) { if (nogEens) straks(haast ? 0 : wacht); else if (!gelukt) straks(opnieuw[Math.min(mis, opnieuw.length) - 1]) }
        nogEens = false;
      }
    })();
  }
  return {
    nu() { heel = true; haast = false; return begin() },
    seintje() { const nu = Date.now(); eerste ||= nu; straks(haast ? 0 : Math.max(0, Math.min(wacht, eerste + hooguit - nu))) },
    weg() { haast = true; if (t) begin() },
    stop() { gestopt = true; if (t) { stopTimer(t); t = null } },
    bezig: () => !!bezig, lopend: () => (bezig || Promise.resolve()).catch(() => {})
  };
}

let planner = null;
/** Seintje na een wijziging in core/store (doet niets zolang er geen sync gestart is, dus zonder account). */
export const naWijziging = () => planner && planner.seintje();

/**
 * Start de sync (fase 1, na inloggen). ctx = {lokaal, server, cursors}; opties: onKlaar(uitkomst), onFout(err), luister
 * (functie die `nu` en `weg` aan gebeurtenissen koppelt: online en app weer voor, app naar de achtergrond; geeft een stop-functie terug).
 * Geeft een stop-functie terug; die geeft een Promise die klaar is als een lopende ronde af is.
 * Zonder ctx (geen account, flags.accounts uit) gebeurt er niets.
 */
export function startSync(ctx, { onKlaar = () => {}, onFout = e => console.warn('Sync mislukt:', e), luister, wacht, beurt = fn => fn() } = {}) {
  if (!ctx) return () => {};
  let laatstHeel = -Infinity;
  const p = planner = maakPlanner(async heel => {
    const nu = Date.now(); heel ||= nu - laatstHeel > VERS_MS;
    let uit; try { uit = await beurt(() => syncEenKeer(ctx, nu, { heel })) } catch (e) { onFout(e); return false }   // beurt: één tabblad tegelijk
    if (uit.heel) laatstHeel = nu;
    onKlaar(uit); return uit;
  }, { wacht });
  const stop = luister ? luister(() => p.nu(), () => p.weg()) : () => {};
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
