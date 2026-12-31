// Chat 1-op-1 (fase 2, blok S7, flags.chat samen met flags.vrienden) en in groepen: gesprekken en berichten ophalen en bijwerken. Bovenop
// core/gedeeld/chat.js (server) en core/gedeeld/live.js (seintjes). Het geheugen: geheugen.js. Versturen: versturen.js. De quizgroep die dichtgaat: slot.js.
// Hoe een grote groep het rustig aan doet: drukte.js. Wat van jou bleef liggen: nietverstuurd.js.
// - Een seintje (live): ophalen vanaf g.tot, tot waar je alles echt hebt.
// - Terug in de app, of meer gemist dan een pagina: opnieuw beginnen bij de nieuwste pagina. Er kan ook iets verwijderd of verborgen zijn, en wat ervoor kwam
//   haal je op met 'Oudere berichten'. Alleen wie op dat moment terugbladert, houdt wat er staat.
// Schermen lezen alleen de standen hieronder; na elke wijziging roept de logica wijzig() aan (vrienden/echt-bron.js geeft het door aan de schermen).
import { flags } from '../../flags.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { openGesprek, haalGesprekken, haalBerichten, isGroep, zetGelezen, MAX_PAGINA } from '../../core/gedeeld/chat.js';
import { zetLiveAan } from '../../core/gedeeld/live.js';
import { NETWERK, stand, wisStand, gesprek, wijzig, zetLijst, voegToe, vervang, vergeetGeladen, hoogste } from './geheugen.js';
import { stuur as verstuur, stuurWachtende, wachtend } from './versturen.js';
import { inGebruik, metNietVerstuurd, telNiet } from './nietverstuurd.js';
import { isDicht, isQuizgroep, geloofServer, wachtOpSlot, stopSlot } from './slot.js';
import { DRUK, KIJK_MS, OPNIEUW_MS, isDruk, stopStraks, straks, toeval, zetInRij } from './drukte.js';

export { opWijziging, opDicht, naamUitGroep } from './geheugen.js';
export { isDicht } from './slot.js';
export { moetZelf } from './nietverstuurd.js';
export { controleer, opnieuw, verwijder } from './versturen.js';

/** Na zoveel ms de lijst met gesprekken opnieuw ophalen bij het openen. */
export const VERS_MS = 30_000;

export const chatAan = () => !!(flags.chat && flags.vrienden && flags.accounts && onthoudenAccount());

/** Seintjes binnen zoveel ms samen: één keer de gesprekkenlijst ophalen (een bericht en de 'gelezen'-seintjes erna). */
export const SEIN = { bundelMs: 400 };

let bijGroep = () => {};
/** Wat er moet gebeuren als er iets aan een groep verandert (vrienden/echt-bron.js). */
export const opGroep = fn => { bijGroep = fn };
let bijLijst = () => {};
/** Wat er moet gebeuren als er een nieuwe lijst met gesprekken van de server is (vrienden/echt-bron.js). fn(lijst) */
export const opLijst = fn => { bijLijst = fn };
let bijQuiz = () => {};
/** Wat er moet gebeuren als de filmquiz verzet of afgezegd is (quiz/index.js). */
export const opQuizSein = fn => { bijQuiz = fn };
let bijVriend = () => {};
/** Wat er moet gebeuren als iemand je als vriend vraagt of ja zegt (vrienden/echt-bron.js). fn(true): de verbinding was er even niet, dus dat kunnen we gemist hebben. */
export const opVriend = fn => { bijVriend = fn };
/** Welk gesprek er nu open staat, en of je daarin terugbladert: startLive geeft het mee. */
let openId = () => null, bladert = () => false;

// ---------- de lijst met gesprekken ----------
/** Zonder een quizgroep die dicht is. → {stand: 'laden' | 'fout' | 'ok', lijst, fout, laadt (er komt nog een nieuwere), oud (nog die van de vorige keer)} */
export function gesprekkenStand() {
  const s = stand();
  if (s.lijst === undefined) return s.fout && !s.laadt ? { stand: 'fout', fout: s.fout, lijst: [] } : { stand: 'laden', lijst: [] };
  return { stand: 'ok', lijst: metNietVerstuurd(s).filter(x => !isDicht(x)), fout: s.fout, laadt: s.laadt, oud: s.oud };
}
/** Hoeveel berichten van anderen je nog niet las (alle gesprekken samen). */
export const ongelezenTotaal = () => gesprekkenStand().lijst.reduce((n, g) => n + (g.ongelezen || 0), 0);

/**
 * De lijst (opnieuw) ophalen als hij er niet is of ouder is dan VERS_MS (opnieuw: altijd; eerste: alleen als er nog niets is). Ook na een
 * fout pas weer na VERS_MS: elke keer tekenen vraagt hierom. Loopt er al een ronde en komt er intussen iets nieuws (opnieuw), dan volgt
 * na die ronde nog één: wat tijdens het laden binnenkwam, valt niet weg. Klaar (await) als alles er is.
 */
export function laadGesprekken({ opnieuw = false, eerste = false } = {}) {
  const s = stand();
  if (s.loopt) { if (opnieuw) s.nogEens = true; return s.loopt }
  if (!opnieuw && s.op && (eerste || Date.now() - s.op < VERS_MS)) return Promise.resolve();
  return (s.loopt = haalLijst(s));
}
async function haalLijst(s) {
  try {
    do {
      s.nogEens = false; s.laadt = true;
      await meldGelezen(); if (stand() !== s) return;   // eerst: dan telt de server wat je al las niet meer mee
      const r = await haalGesprekken(); if (stand() !== s) return;
      s.op = Date.now(); s.fout = r.fout || null;
      if (!r.fout) {
        geloofServer(r.lijst); zetLijst(s, r.lijst); wachtOpSlot(s.lijst, wijzig);
        naLijst(s); bijLijst(s.lijst);
      }
      s.laadt = s.nogEens; wijzig();
    } while (s.nogEens);
  } finally { s.loopt = null; s.laadt = false }
}

/** Staat er een grote groep open, dan weten wij daar meer van dan deze lijst: die was al onderweg, en dat gesprek lees je. Staat er toch iets in dat bij
 *  ons niet binnenkwam, dan raakte het seintje weg, of het is je eigen bericht: dan alsnog ophalen. */
function naLijst(s) {
  const g = s.g.get(openId()), x = g?.geladen && isDruk(g.info) && s.lijst.find(r => r.id === g.id); if (!x) return;
  zetInRij(s, g); if (g.las) { x.ongelezen = 0; x.gelezenTot = Math.max(x.gelezenTot, g.las) }
  if (x.laatste?.volgnr > g.tot) { g.sein ||= g.tot + 1; berichtenStraks(g) }
}

let lijstTimer = 0, lijstOp = 0;
/** De lijst over zoveel ms ophalen. Komen er intussen meer seintjes, dan blijft het bij één keer: de vroegste. */
function planLijst(over) {
  const op = Date.now() + over; if (lijstTimer && lijstOp <= op) return;
  clearTimeout(lijstTimer); lijstOp = op;
  lijstTimer = setTimeout(() => { lijstTimer = 0; laadGesprekken({ opnieuw: true }) }, over);
}
const lijstStraks = () => planLijst(SEIN.bundelMs);
/** Voor een grote groep: niet iedereen tegelijk, en niet bij elk bericht. Is hij nu onderweg, dan telt de tijd vanaf nu. */
const lijstRustig = () => { if (!lijstTimer) planLijst(Math.max(toeval(DRUK.berichten), toeval(DRUK.lijst) - (stand().loopt ? 0 : Date.now() - stand().op))) };

// ---------- één gesprek ----------
/** Met wie, en of je kunt sturen (null = nog onbekend). */
export const infoVan = id => gesprek(id).info;
/** → {stand: 'laden' | 'fout' | 'ok', berichten, meer, laadtMeer, laadt (er kan nog iets nieuws bij komen), fout}. Nog niet geladen: alleen wat jij typte. */
export function berichtenStand(id) {
  const g = gesprek(id);
  if (!g.geladen) return g.fout && !g.laadt ? { stand: 'fout', fout: g.fout, berichten: g.berichten } : { stand: 'laden', berichten: g.berichten };
  return { stand: 'ok', berichten: g.berichten, meer: g.meer, laadtMeer: g.laadtMeer, laadt: g.laadt, fout: g.fout };
}

/** Het gesprek met een vriend openen (vanaf zijn profiel). → {ok, id} of {fout} */
export async function openMet(naam, weergavenaam) {
  const r = await openGesprek(naam);
  if (r.fout) return r;
  const g = gesprek(r.id);
  g.info = { kanSturen: true, anderGelezenTot: 0, ...g.info, gebruikersnaam: naam, weergavenaam }; weerVrienden(naam);
  return { ok: true, id: r.id };
}
/** Jullie zijn (weer) vrienden. Staat een gesprek met diegene nog niet in de lijst, dan zegt de server niet dat je weer kunt schrijven: dat weten we dan hieruit. */
export function weerVrienden(naam) { const s = stand(); for (const g of s.g.values()) if (g.info?.gebruikersnaam === naam && !s.lijst?.some(x => x.id === g.id)) g.info.kanSturen = true }

/**
 * De nieuwste berichten (de eerste keer, en als de app weg was) of alleen wat er nieuw is. Komt er een seintje terwijl dit gesprek nog
 * laadt, dan volgt na deze ronde nog één, ook als deze mislukte (anders verscheen het tweede van twee snelle berichten pas veel later).
 */
export function laadBerichten(id) {
  const g = gesprek(id);
  if (isDicht(g.info)) return Promise.resolve();
  if (g.loopt) { g.nogEens = true; return g.loopt }
  return (g.loopt = haalRondes(g, stand()));
}
/** Een grote groep die open staat: straks in één keer ophalen wat er intussen bij kwam. Ging het net mis, dan heeft de server het zwaar: langer wachten.
 *  Staat hij dan niet meer open (of is er een ander account), dan komt het zodra je hem weer opent. */
function berichtenStraks({ id, fout }) {
  straks('berichten:' + id, () => { const g = stand().g.get(id); if (g && (g.sein || g.oud) && id === openId()) laadBerichten(id) }, fout ? 4 : 1);
}
async function haalRondes(g, s) {
  try {
    do {
      g.nogEens = false; g.laadt = true;
      if (!await haalRonde(g, s)) return;   // intussen een ander account
      if (isDruk(g.info)) zetInRij(s, g);
      g.laadt = g.nogEens; wijzig();
    } while (g.nogEens);
  } finally { g.loopt = null; g.laadt = false }
}
/** Alles na nummer na, hooguit zoveel pagina's. → {berichten, meer} of {fout}, of null als er intussen een ander account is */
async function haalNa(id, na, paginas, s) {
  const berichten = [];
  for (;;) {
    const r = await haalBerichten(id, { na: hoogste(berichten, na), aantal: MAX_PAGINA }); if (stand() !== s) return null;
    if (r.fout) return r;
    berichten.push(...r.berichten); if (!r.meer || !--paginas) return { berichten, meer: r.meer };
  }
}
/** Zoveel pagina's krijgt wie terugbladert er hooguit in één keer bij, en zoveel kijken we er hooguit na van wat er al stond. */
const BIJ_HOOGUIT = 10;
/**
 * Eén ronde: alleen wat er nieuw is. Kwam er meer bij dan een pagina, of was de app weg, dan opnieuw beginnen bij de nieuwste pagina: dat is één verzoek, en je
 * ziet meteen waar het nu over gaat. Blader je net terug, dan mag er onder je ogen niets verdwijnen: dan alles opnieuw vanaf het eerste bericht dat er staat (ben
 * je heel ver terug, dan alleen de laatste duizend; wat daarboven staat, blijft zo).
 * → false als er intussen een ander account is
 */
async function haalRonde(g, s) {
  const terug = g.geladen && bladert(g.id), lang = isDruk(g.info) && !terug && Date.now() - g.op > OPNIEUW_MS, oud = g.oud || !g.geladen || lang;
  g.oud = false; if (g.sein) { g.tot = Math.min(g.tot, g.sein - 1); g.sein = 0 }
  let r, na = oud ? null : g.tot, paginas = terug ? BIJ_HOOGUIT : 1;   // alles na dit nummer; null = opnieuw beginnen
  if (oud && terug) {
    const al = g.berichten.filter(b => b.volgnr != null).slice(-BIJ_HOOGUIT * MAX_PAGINA);
    if (al.length) { na = al[0].volgnr - 1; paginas += Math.ceil(al.length / MAX_PAGINA) }
  }
  if (na != null) { r = await haalNa(g.id, na, paginas, s); if (r?.meer || (oud && r?.berichten?.length === 0)) na = null }
  if (na == null && stand() === s) r = await haalBerichten(g.id);
  if (stand() !== s) return false;
  if (!r.fout) { vervang(g, r.berichten, na ?? 0); if (na == null) Object.assign(g, { meer: r.meer, geladen: true, op: Date.now() }) }
  g.fout = r.fout || null; if (r.fout && oud) g.oud = g.geladen;
  return true;
}

/** Oudere berichten erbij (terugbladeren). → {fout} als het niet lukte */
export async function meerBerichten(id) {
  const g = gesprek(id), s = stand();
  if (!g.geladen || !g.meer || g.laadtMeer || isDicht(g.info)) return;
  const eerste = g.berichten.find(b => b.volgnr != null);
  if (!eerste) return;
  g.laadtMeer = true; wijzig();
  const r = await haalBerichten(id, { voor: eerste.volgnr });
  if (stand() !== s) return;
  g.laadtMeer = false;
  if (r.fout) g.fout = r.fout;
  else if (g.berichten.find(b => b.volgnr != null)?.volgnr === eerste.volgnr) { voegToe(g, r.berichten); g.meer = r.meer; g.fout = null }   // begon het intussen opnieuw, dan sluit dit niet meer aan
  wijzig(); return r;
}

/** Mislukte er iets door het netwerk of de server: de lijst, het open gesprek, of iets van jou dat nog weg moet? (vangnet.js) */
export const misteIets = open => NETWERK.has(stand().fout) || inGebruik().some(g => (g.id === open && NETWERK.has(g.fout)) || g.gelezenWacht || wachtend(g).length || [...g.weg.values()].includes(true));
/** Er staat een groot gesprek open en we keken al even niet: het laatste seintje kan zijn weggeraakt (vangnet.js). */
export function kijkNog(open) {
  if (!isDruk(infoVan(open)) || Date.now() - stand().op <= KIJK_MS) return;
  const g = gesprek(open); g.oud = g.geladen; laadGesprekken({ opnieuw: true }); laadBerichten(open);
}
/** Het internet is terug, of de app: alles wat door het netwerk bleef liggen alsnog (berichten, en een 'gelezen' die niet aankwam). */
export function verstuurWachtende() {
  return Promise.all(inGebruik().map(g => { if (g.gelezenWacht) haalGelezenIn(g); return stuurWachtende(g) }));
}
/** Zoveel van jou staat nog niet op de server. Zie nietverstuurd.js. */
export const nogTeVersturen = () => (chatAan() ? telNiet() : 0);

/** Alles in dit gesprek gelezen (het gesprek staat open): tot waar je alles echt hebt. */
export async function markeerGelezen(id) {
  const g = gesprek(id), l = (stand().lijst || []).find(x => x.id === id), tot = g.tot, eerste = !g.las;
  if (!tot || tot <= g.las || isDicht(g.info)) return;   // al gelezen (geen lus via wijzig)
  g.las = tot;
  const telde = l && l.ongelezen;
  if (l) { l.gelezenTot = Math.max(l.gelezenTot, tot); l.ongelezen = 0 }
  if (telde) wijzig();
  if (isDruk(g.info) && !eerste) lijstRustig(); else await geefGelezenDoor(g);   // in een grote groep gaat het daarna mee met de lijst
}
async function geefGelezenDoor(g) {
  const tot = g.gelezenGemeld = g.las; g.gelezenWacht = 0;
  const r = await zetGelezen(g.id, tot); if (!NETWERK.has(r.fout)) return;
  g.gelezenGemeld = 0; g.gelezenWacht = tot; if (!isDruk(g.info)) g.las = 0;   // straks opnieuw (verstuurWachtende). Klein: ook al bij de volgende wijziging
}
/** Wat je in een grote groep las en nog niet doorgaf. Ook als de app naar de achtergrond gaat (index.js). */
export const meldGelezen = () => Promise.all(inGebruik().filter(g => g.las > g.gelezenGemeld).map(geefGelezenDoor));
/** Een 'gelezen' die niet aankwam alsnog doorgeven, ook als het gesprek al dicht is. Precies tot waar je toen las. */
async function haalGelezenIn(g) {
  const tot = g.gelezenWacht; g.gelezenWacht = 0;
  const r = await zetGelezen(g.id, tot);
  if (NETWERK.has(r.fout)) { g.gelezenWacht = Math.max(tot, g.gelezenWacht); return }
  g.gelezenGemeld = Math.max(tot, g.gelezenGemeld); if (!r.fout) (isDruk(g.info) ? lijstRustig : lijstStraks)();
}

// ---------- live ----------
/** De live verbinding aanzetten (core/gedeeld/live.js). open() = id van het open gesprek (of null), terug(id) = je bladert daarin terug. */
export const startLive = ({ open, terug = () => false }) => { openId = open; bladert = terug; return zetLiveAan({
  opSein: s => { if (chatAan()) opSein(s) },
  opVerbonden: storing => { const bij = () => { if (chatAan()) { werkBij(open(), true); verstuurWachtende() } }; if (storing) straks('terug', bij, 1, DRUK.terug); else bij() }
}) };

/** Een seintje van de server: {soort: 'bericht' | 'gelezen' | 'verwijderd' | 'verborgen' | 'groep' | 'quiz' | 'vriend', gesprek, volgnr}. */
export function opSein({ soort, gesprek: id, volgnr }) {
  if (soort === 'vriend') return bijVriend(false);
  const g = stand().g.get(id), net = !g?.info && isQuizgroep(id), druk = net || isDruk(g?.info);   // net: hij ging net open en onze lijst kent hem nog niet
  if (soort === 'quiz') { bijQuiz(id); if (g?.info) lijstRustig(); return }   // staat de chat al open, dan verandert ook daar iets (andere sluittijd, of jij bent eruit)
  if (soort === 'verwijderd' || soort === 'verborgen') {
    const l = stand().lijst?.find(x => x.id === id)?.laatste;
    for (const b of [g?.berichten.find(x => x.volgnr === volgnr), l]) if (b?.volgnr === volgnr) Object.assign(b, { tekst: '', filmId: null, [soort]: true });
    if (g?.loopt) { g.oud = true; laadBerichten(id) }   // wat er nu onderweg is, kan de oude tekst nog hebben
    wijzig();   // meteen weg, niet pas als de lijst er is
  }
  if (soort === 'groep') { if (druk) straks('groep:' + id, () => bijGroep(id)); else bijGroep(id) }
  // ook een lager nummer dan je al hebt: een bericht van een ander van vlak vóór dat van jou
  if (soort === 'bericht' && g && (g.geladen || g.laadt) && !g.berichten.some(b => b.volgnr === volgnr)) {
    g.sein = g.sein ? Math.min(g.sein, volgnr) : volgnr;
    if (!druk) laadBerichten(id); else if (id === openId()) berichtenStraks(g); else g.oud = g.geladen;   // staat hij niet open, dan haal je de nieuwste op zodra je hem opent
  }
  if (druk && soort === 'gelezen' && volgnr <= g?.las) return;   // dat las je op dit toestel
  if (net) planLijst(toeval(DRUK.berichten)); else if (druk) lijstRustig(); else lijstStraks();   // ongelezen, laatste bericht en 'gelezen' kloppen dan weer (gebundeld: één keer per paar seintjes)
}

/** Terug in de app of de verbinding staat weer: bijwerken wat er gemist kan zijn. open = id van het open gesprek; de andere zodra je ze opent.
 *  samen: dit gebeurt bij iedereen op hetzelfde moment (live viel weg en is er weer). Voor een grote groep dan niet allemaal tegelijk naar de server. */
export function werkBij(open, samen = false) {
  bijVriend(true);
  for (const g of stand().g.values()) g.oud ||= g.geladen;
  if (samen && stand().lijst?.some(isDruk)) planLijst(toeval(DRUK.berichten)); else laadGesprekken({ opnieuw: true });
  if (open) { if (samen && isDruk(infoVan(open))) berichtenStraks(gesprek(open)); else laadBerichten(open) }
}
/** Een bericht versturen. In een grote groep meteen ook ophalen wat er al klaarstond: dat hoort boven dat van jou. */
export function stuur(id, wat) {
  const r = verstuur(id, wat), g = gesprek(id); if (isDruk(g.info) && g.sein) laadBerichten(id);
  return r;
}
/** Na (de)blokkeren zie je in een groep iets anders van die persoon: berichten en lijst opnieuw van de server (wat je nog niet verstuurde blijft). */
export function groepenVers() {
  for (const g of stand().g.values()) if (isGroep(g.info?.soort)) vergeetGeladen(g);
  laadGesprekken({ opnieuw: true });
}

/** Een groep die je verliet: meteen uit de lijst. */
export function vergeetGesprek(id) { const s = stand(); s.g.delete(id); if (s.lijst) s.lijst = s.lijst.filter(x => x.id !== id) }

/** Alleen voor tests en bij uitloggen: het geheugen leeg. */
export function vergeetChat() { wisStand(); stopSlot(); stopStraks(); clearTimeout(lijstTimer); lijstTimer = 0 }
