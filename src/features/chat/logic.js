// Chat 1-op-1 (fase 2, blok S7, flags.chat samen met flags.vrienden): de gesprekken en berichten in het geheugen, per
// account; niets op het toestel bewaard. Bovenop core/gedeeld/chat.js (server) en core/gedeeld/live.js (seintjes).
// - Versturen: het bericht staat meteen in beeld ('wordt verstuurd'), met een id van de app. Lukt het niet door het
//   netwerk, dan 'niet verstuurd' en vanzelf opnieuw zodra het internet terugkomt (zelfde id: nooit dubbel).
// - Een seintje (live) of terugkomen in de app: alleen bijwerken wat nieuw is.
// Schermen lezen alleen de standen hieronder; na elke wijziging roept de logica wijzig() aan (index.js tekent dan).
import { flags } from '../../flags.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { openGesprek, haalGesprekken, haalBerichten, stuurBericht, zetGelezen, verwijderBericht, MAX_TEKENS, PER_PAGINA } from '../../core/gedeeld/chat.js';
import { bekendeVrienden, laadVrienden } from '../../core/gedeeld/vrienden.js';
import { zetLiveAan } from '../../core/gedeeld/live.js';

/** Na zoveel ms de lijst met gesprekken opnieuw ophalen bij het openen. */
export const VERS_MS = 30_000;
/** Fouten waarbij opnieuw proberen zin heeft (netwerk); de rest zegt de server zelf (te-snel, kan-niet-sturen…). */
const NETWERK = new Set(['offline', 'server', 'onbekend']);

export const chatAan = () => !!(flags.chat && flags.vrienden && flags.accounts && onthoudenAccount());

/** Seintjes binnen zoveel ms samen: één keer de gesprekkenlijst ophalen (een bericht en de 'gelezen'-seintjes erna). */
export const SEIN = { bundelMs: 400 };

const leeg = van => ({ van, lijst: undefined, laadt: false, nogEens: false, fout: null, op: 0, g: new Map() });
let st = leeg(null);
const wie = () => onthoudenAccount()?.id || null;
function stand() { if (st.van !== wie()) st = leeg(wie()); return st }
let bijWijziging = () => {};
/** index.js: wat er moet gebeuren na een wijziging (tab en sheet bijwerken). */
export const opWijziging = fn => { bijWijziging = fn };
const wijzig = () => bijWijziging();

/** Het gesprek in het geheugen (maakt een lege als hij er nog niet is). info: {gebruikersnaam, weergavenaam, kanSturen} */
function gesprek(id) {
  const s = stand();
  if (!s.g.has(id)) s.g.set(id, { id, berichten: [], geladen: false, laadt: false, nogEens: false, meer: false, laadtMeer: false, fout: null, info: null });
  return s.g.get(id);
}
const opVolgorde = lijst => lijst.sort((a, b) => (a.volgnr ?? Infinity) - (b.volgnr ?? Infinity) || a.moment - b.moment);
/** Berichten van de server erbij: bestaande (zelfde id) vervangen, wachtende eigen berichten blijven onderaan. */
function voegToe(g, nieuw) {
  const opId = new Map(g.berichten.map(b => [b.id, b]));
  for (const b of nieuw) opId.set(b.id, b);
  g.berichten = opVolgorde([...opId.values()]);
}
const laatsteVolgnr = g => g.berichten.reduce((m, b) => (b.volgnr != null && b.volgnr > m ? b.volgnr : m), 0);

// ---------- de lijst met gesprekken ----------
/** → {stand: 'laden' | 'fout' | 'ok', lijst, fout} */
export function gesprekkenStand() {
  const s = stand();
  if (s.lijst === undefined) return s.fout ? { stand: 'fout', fout: s.fout, lijst: [] } : { stand: 'laden', lijst: [] };
  return { stand: 'ok', lijst: s.lijst, fout: s.fout };
}
/** Hoeveel berichten van anderen je nog niet las (alle gesprekken samen). */
export const ongelezenTotaal = () => (stand().lijst || []).reduce((n, g) => n + (g.ongelezen || 0), 0);

/**
 * De lijst (opnieuw) ophalen als hij er niet is of ouder is dan VERS_MS (opnieuw: altijd). Loopt er al een ronde en komt
 * er intussen iets nieuws (opnieuw), dan volgt na die ronde nog één: wat tijdens het laden binnenkwam, valt niet weg.
 */
export async function laadGesprekken({ opnieuw = false } = {}) {
  const s = stand();
  if (s.laadt) { if (opnieuw) s.nogEens = true; return }
  if (!opnieuw && s.lijst !== undefined && Date.now() - s.op < VERS_MS) return;
  s.laadt = true;
  const r = await haalGesprekken();
  if (stand() !== s) return;
  s.laadt = false; s.op = Date.now();
  if (r.fout) s.fout = r.fout;
  else {
    s.fout = null; s.lijst = r.lijst;
    for (const x of r.lijst) gesprek(x.id).info = { gebruikersnaam: x.gebruikersnaam, weergavenaam: x.weergavenaam, kanSturen: x.kanSturen, anderGelezenTot: x.anderGelezenTot };
  }
  wijzig();
  if (s.nogEens) { s.nogEens = false; laadGesprekken({ opnieuw: true }) }
}

let lijstTimer = 0;
/** De gesprekkenlijst over SEIN.bundelMs ophalen (komen er intussen meer seintjes, dan blijft het bij één keer). */
function lijstStraks() {
  if (lijstTimer) return;
  lijstTimer = setTimeout(() => { lijstTimer = 0; laadGesprekken({ opnieuw: true }) }, SEIN.bundelMs);
}

// ---------- één gesprek ----------
/** Met wie, en of je kunt sturen (null = nog onbekend). */
export const infoVan = id => gesprek(id).info;
/** → {stand: 'laden' | 'fout' | 'ok', berichten, meer, laadtMeer, fout} */
export function berichtenStand(id) {
  const g = gesprek(id);
  if (!g.geladen) return g.fout ? { stand: 'fout', fout: g.fout, berichten: [] } : { stand: 'laden', berichten: [] };
  return { stand: 'ok', berichten: g.berichten, meer: g.meer, laadtMeer: g.laadtMeer, fout: g.fout };
}

/** Het gesprek met een vriend openen (vanaf zijn profiel). → {ok, id} of {fout} */
export async function openMet(naam, weergavenaam) {
  const r = await openGesprek(naam);
  if (r.fout) return r;
  const g = gesprek(r.id);
  g.info = { kanSturen: true, anderGelezenTot: 0, ...g.info, gebruikersnaam: naam, weergavenaam };
  return { ok: true, id: r.id };
}

/**
 * De nieuwste berichten (eerste keer) of alleen wat er nieuw is (daarna). Komt er een seintje terwijl dit gesprek nog
 * laadt, dan volgt na deze ronde nog één (anders verscheen het tweede van twee snelle berichten pas veel later).
 */
export async function laadBerichten(id) {
  const g = gesprek(id), s = stand();
  if (g.laadt) { g.nogEens = true; return }
  g.laadt = true;
  let r;
  if (!g.geladen) {
    r = await haalBerichten(id);
    if (stand() !== s) return;
    if (!r.fout) { voegToe(g, r.berichten); g.meer = r.meer; g.geladen = true }
  } else {
    // bijwerken tot er niets meer bij komt (een hele pagina = misschien nog meer)
    do {
      r = await haalBerichten(id, { na: laatsteVolgnr(g) });
      if (stand() !== s) return;
      if (!r.fout) voegToe(g, r.berichten);
    } while (!r.fout && r.berichten.length >= PER_PAGINA);
  }
  g.laadt = false; g.fout = r.fout || null;
  wijzig();
  if (g.nogEens) { g.nogEens = false; if (!r.fout) laadBerichten(id) }
}

/** Oudere berichten erbij (terugbladeren). */
export async function meerBerichten(id) {
  const g = gesprek(id), s = stand();
  if (!g.geladen || !g.meer || g.laadtMeer) return;
  const eerste = g.berichten.find(b => b.volgnr != null);
  if (!eerste) return;
  g.laadtMeer = true; wijzig();
  const r = await haalBerichten(id, { voor: eerste.volgnr });
  if (stand() !== s) return;
  g.laadtMeer = false;
  if (r.fout) g.fout = r.fout; else { voegToe(g, r.berichten); g.meer = r.meer; g.fout = null }
  wijzig();
}

/** Tekst klaarmaken: spaties aan begin en eind weg. → {tekst} of {fout: 'leeg' | 'te-lang'} */
export function controleer(tekst) {
  const t = String(tekst ?? '').trim();
  if (!t) return { fout: 'leeg' };
  if (Array.from(t).length > MAX_TEKENS) return { fout: 'te-lang' };
  return { tekst: t };
}

/** Een bericht (tekst en/of film) versturen; het staat meteen in beeld. → {ok} of {fout} */
export function stuur(id, { tekst = null, filmId = null }) {
  if (tekst != null) { const c = controleer(tekst); if (c.fout) return Promise.resolve(c); tekst = c.tekst }
  if (!tekst && filmId == null) return Promise.resolve({ fout: 'leeg' });
  const g = gesprek(id);
  const b = { id: crypto.randomUUID(), volgnr: null, vanMij: true, tekst: tekst || '', filmId: filmId ?? null, moment: Date.now(), verwijderd: false, status: 'bezig' };
  g.berichten.push(b); wijzig();
  return verstuur(id, b);
}

async function verstuur(id, b) {
  const g = gesprek(id), s = stand();
  b.status = 'bezig'; b.fout = null;
  const r = await stuurBericht({ id: b.id, gesprek: id, tekst: b.tekst || null, filmId: b.filmId });
  if (stand() !== s) return r;
  if (r.fout) {
    b.status = 'mislukt'; b.fout = r.fout;
    // geblokkeerd of geen vrienden meer (de lijst wist dat nog niet): het invoerveld gaat dicht
    if (r.fout === 'kan-niet-sturen') {
      g.info = { ...g.info, kanSturen: false };
      const x = (stand().lijst || []).find(l => l.id === id); if (x) x.kanSturen = false;
    }
    wijzig(); return r;
  }
  Object.assign(b, { volgnr: r.volgnr, moment: r.moment, status: null, fout: null });
  opVolgorde(g.berichten);
  werkLijstBij(id, b);
  wijzig();
  return { ok: true };
}

/** Een mislukt bericht opnieuw versturen (zelfde id: nooit dubbel). */
export function opnieuw(id, berichtId) {
  const b = gesprek(id).berichten.find(x => x.id === berichtId);
  return b && b.status === 'mislukt' ? verstuur(id, b) : Promise.resolve({ fout: 'ongeldig' });
}

/** Het internet is terug: alles wat door het netwerk niet verstuurd werd, opnieuw. */
export function verstuurWachtende() {
  for (const g of stand().g.values()) for (const b of g.berichten) if (b.status === 'mislukt' && NETWERK.has(b.fout)) verstuur(g.id, b);
}

/** Je eigen bericht verwijderen. → {ok} of {fout} */
export async function verwijder(id, berichtId) {
  const g = gesprek(id), b = g.berichten.find(x => x.id === berichtId);
  if (!b || !b.vanMij) return { fout: 'ongeldig' };
  if (b.volgnr == null) { g.berichten = g.berichten.filter(x => x !== b); wijzig(); return { ok: true } }   // nooit aangekomen
  const r = await verwijderBericht(berichtId);
  if (r.fout) return r;
  Object.assign(b, { tekst: '', filmId: null, verwijderd: true });
  werkLijstBij(id, null); wijzig();
  return { ok: true };
}

/** Alles in dit gesprek gelezen (het gesprek staat open). */
export async function markeerGelezen(id) {
  const g = gesprek(id), l = (stand().lijst || []).find(x => x.id === id);
  const hoogste = laatsteVolgnr(g);
  if (!hoogste || hoogste <= (g.gelezenGemeld || 0)) return;   // al doorgegeven (geen lus via wijzig)
  g.gelezenGemeld = hoogste;
  const telde = l && l.ongelezen;
  if (l) { l.gelezenTot = Math.max(l.gelezenTot, hoogste); l.ongelezen = 0 }
  if (telde) wijzig();
  const r = await zetGelezen(id, hoogste);
  if (r.fout) g.gelezenGemeld = 0;   // de volgende keer opnieuw
}

/** Het laatste bericht in de lijst bijwerken na versturen of verwijderen (de volgende keer haalt de lijst het echt op). */
function werkLijstBij(id, b) {
  const s = stand(), l = (s.lijst || []).find(x => x.id === id);
  if (!l) { s.op = 0; return }   // nieuw gesprek: de lijst bij de volgende keer opnieuw
  if (b) { l.laatste = { volgnr: b.volgnr, vanMij: true, tekst: b.tekst, filmId: b.filmId, verwijderd: false, moment: b.moment }; l.gelezenTot = b.volgnr }
  s.lijst = [l, ...s.lijst.filter(x => x !== l)];
}

// ---------- vrienden (om mee te chatten) ----------
/** Je vrienden (status 'vrienden'), of undefined als de lijst nog niet is opgehaald. */
export const vriendenOmMeeTeChatten = () => bekendeVrienden()?.filter(p => p.status === 'vrienden');
export const weergavenaamVan = naam => (bekendeVrienden() || []).find(p => p.gebruikersnaam === naam)?.weergavenaam || naam;
/** De vriendenlijst ophalen (voor 'Nieuwe chat'). */
export const haalVriendenOp = () => laadVrienden();

// ---------- live ----------
/** De live verbinding aanzetten (core/gedeeld/live.js). opVerbonden: open = id van het open gesprek (of null). */
export const startLive = ({ open }) => zetLiveAan({
  opSein: s => { if (chatAan()) opSein(s) },
  opVerbonden: () => { if (chatAan()) werkBij(open()) }
});

/** Een seintje van de server: {soort: 'bericht' | 'gelezen' | 'verwijderd' | 'verborgen', gesprek, volgnr}. */
export function opSein({ soort, gesprek: id, volgnr }) {
  const g = stand().g.get(id);
  if ((soort === 'verwijderd' || soort === 'verborgen') && g) {
    const b = g.berichten.find(x => x.volgnr === volgnr);
    if (b) Object.assign(b, { tekst: '', filmId: null }, soort === 'verwijderd' ? { verwijderd: true } : { verborgen: true });
  }
  if (soort === 'bericht' && g && g.geladen && volgnr > laatsteVolgnr(g)) laadBerichten(id);
  lijstStraks();   // ongelezen, laatste bericht en 'gelezen' kloppen dan weer (gebundeld: één keer per paar seintjes)
}

/** Terug in de app of de verbinding staat weer: bijwerken wat er gemist kan zijn. open = id van het open gesprek. */
export function werkBij(open) {
  laadGesprekken({ opnieuw: true });
  if (open && gesprek(open).geladen) laadBerichten(open);
}

/** Alleen voor tests en bij uitloggen: het geheugen leeg. */
export function vergeetChat() { st = leeg(null); clearTimeout(lijstTimer); lijstTimer = 0 }
