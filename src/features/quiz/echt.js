// De echte filmquiz (flags.quiz): haalt op en onthoudt wat de server zegt, per account en alleen in het geheugen. De voorbeeldquiz (demo/bron.js) geeft
// dezelfde vormen. Een scherm vraagt stand() en tekent wat er al is; komt er iets binnen, dan hoort opWijziging dat.
import { onthoudenAccount } from '../../core/auth/index.js';
import { maakServerklok } from '../../core/serverklok.js';
import { zodraLos } from '../../core/vinger.js';
import { store } from '../../core/store/index.js';
import * as Q from '../../core/gedeeld/quiz.js';
import { REGELS, TIJD, beginVan } from './klok.js';
import { isOud, totKijk } from './ritme.js';

export const voorbeeld = false;
/** Tussen twee keer ophalen zit minstens dit (ms). Lukt het niet, dan steeds twee keer zo lang, tot MAX_WACHT. */
export const MIN_TUSSEN = 1000, MAX_WACHT = 60_000;
const LANG = 60 * 60_000;   // langer zetten we geen wekker: een browser kan niet verder tellen dan 24 dagen

// lot: het toeval voor de volgende keer ophalen (ritme.js), één keer getrokken per stand. nogEens: er veranderde iets terwijl er al een verzoek liep. deed: hoe
// vaak jij iets veranderde (meedoen, afmelden, een kaartje invullen); een stand die toen al onderweg was, kan van ervoor zijn. verstuurd: hoeveel daarvan kaartjes
// waren. deedOp en haaldeOp: wanneer je laatste meedoen of afmelden vertrok, en het verzoek waar de stand van is
const leeg = van => ({ van, stand: null, fout: null, mis: 0, lot: 0, loopt: null, nogEens: false, deed: 0, deedOp: 0, haaldeOp: 0, prijzen: new Map(), verstuurd: 0 });
let st = leeg(null), klok = maakServerklok(), wekker = 0, wekkerOp = Infinity, waar = () => null;
const wie = () => onthoudenAccount()?.id || null;
function geheugen() { if (st.van !== wie()) { st = leeg(wie()); stopWekker() } return st }
function stopWekker() { clearTimeout(wekker); wekker = 0; wekkerOp = Infinity }
/** Staat er al een die eerder afgaat, dan blijft die: anders schoof hij bij elke keer tekenen weer op. */
function zetWekker(fn, over) {
  const op = Date.now() + over; if (op >= wekkerOp) return;
  stopWekker(); wekkerOp = op; wekker = setTimeout(() => { stopWekker(); if (waar()) fn() }, over);
}

const luisteraars = [];
/** fn() na elke verandering. Er wordt niet opnieuw getekend zolang er een vinger op het scherm ligt. */
export const opWijziging = fn => { luisteraars.push(fn) };
const teken = () => { for (const f of luisteraars) { try { f() } catch (e) { console.error('Quiz bijwerken:', e) } } };
const meld = () => zodraLos(teken);

/** Hoe laat het nu op de server is. */
export const nu = () => klok.nu();
/** fn() → 'pagina', 'lijst' of 'zaal': waar iemand nu naar de quiz kijkt, of null. index.js weet het. */
export const zetWaar = fn => { waar = fn };

/** → {stand: 'laden' | 'fout' | 'ok', fout, …}: alles van de laatste keer ophalen. Haalt zelf niets op: zie kijk(). */
export function stand() {
  const s = geheugen();
  return s.stand ? { ...s.stand, stand: 'ok', fout: s.fout } : s.fout ? { stand: 'fout', fout: s.fout } : { stand: 'laden' };
}

function neemStand(s, r, van) {
  if (r.stand.nu) klok.meet(r.stand.nu, van);
  s.stand = r.stand; s.fout = null; s.mis = 0; s.lot = Math.random();
}
/** Nu ophalen. Loopt er al een, dan wacht je daarop. → de foutsoort, of null */
export function ververs() {
  const s = geheugen();
  return (s.loopt ??= (async () => {
    const van = Date.now(), { deed } = s, r = await Q.haalStand();
    s.loopt = null; if (geheugen() !== s) return null;
    if (!r.ok) { s.fout = r.fout; s.mis++ } else if (s.deed === deed) { s.haaldeOp = van; neemStand(s, r, van) }
    else if (van > s.deedOp) s.nogEens = true;   // deed je intussen mee, dan is wat je daarvan terugkreeg nieuwer. Vertrok dit later, of vulde je een kaartje in, dan weten we het niet
    stopWekker(); meld(); if (s.nogEens) { s.nogEens = false; ververs() } else plan();
    return r.fout || null;
  })());
}
/** Er is iets veranderd. Loopt er al een verzoek, dan kan dat antwoord nog van ervoor zijn: daarna halen we het nog eens op. */
const opnieuwOphalen = s => { if (s.loopt) s.nogEens = true; else ververs() };
/** De volgende keer klaarzetten, als er iemand kijkt. */
function plan() {
  const s = geheugen(), plek = waar();
  if (!plek) return stopWekker();
  if (s.loopt) return;
  if (s.fout) return zetWekker(ververs, Math.min(MAX_WACHT, MIN_TUSSEN * 2 ** s.mis) * (0.75 + Math.random() / 2));
  const over = s.stand && totKijk(s.stand, nu(), plek, () => s.lot);   // steeds hetzelfde lot: anders schoof het moment bij elke keer tekenen naar voren
  if (over != null) zetWekker(over > LANG ? plan : ververs, Math.min(LANG, Math.max(MIN_TUSSEN, over)));
}
/** Iemand kijkt: ophalen als wat we hebben oud is, en daarna bijhouden. Mag bij elke keer tekenen. opnieuw: hoe dan ook ophalen. zelf: niet jij opende iets, maar
 *  de klok tekende opnieuw, op dezelfde tel als bij iedereen die kijkt. Dan haalt alleen de wekker op, en die spreidt het (ritme.js). */
export function kijk({ opnieuw = false, zelf = false } = {}) {
  const s = geheugen(); if (!s.van) return; if (opnieuw) return opnieuwOphalen(s);
  if (s.loopt) return; if (!s.fout && (zelf ? !s.stand : isOud(s.stand, nu()))) ververs(); else plan();
}
/** Vast ophalen terwijl er nog niemand naar de quiz kijkt: dan staat de kaart er al als je op Groepen tikt (leven.js). Alleen de eerste keer. */
export function alvast() { const s = geheugen(); if (s.van && !s.stand && !s.fout) ververs() }
/** Het internet is terug, of je bent terug in de app. */
export const terug = () => kijk({ opnieuw: true });

/** Iets doen dat de nieuwe stand teruggeeft. */
async function doe(werk) {
  const s = geheugen(), van = Date.now(), r = await werk();
  if (geheugen() !== s) return r;
  if (r.ok) {
    const ouder = s.haaldeOp > van; s.deed++; s.deedOp = van; neemStand(s, r, van); stopWekker(); if (ouder) opnieuwOphalen(s);   // intussen kwam er al een stand binnen
  } else if (['vol', 'dicht', 'gewonnen', 'uitgesloten', 'te-weinig-films', 'geen-profiel', 'geschorst', 'beheerder', 'niet-gevonden'].includes(r.fout)) opnieuwOphalen(s);   // wat er stond klopt niet meer
  meld(); plan(); return r;
}
const wacht = ms => new Promise(ok => { setTimeout(ok, ms) });
/** De groep ging net open. Onze klok kan een tel voorlopen op die van de server, en dan zegt die nog 'dicht'. */
function netOpen(quiz) {
  const s = geheugen().stand, w = [s?.quiz, ...(s?.volgende || [])].find(x => x?.id === quiz), over = w ? nu() - w.openOp : -1;
  return over >= 0 && over < 5000;
}
/** Bleef het verzoek hangen, of haperde de server, dan proberen we het zelf nog twee keer. Dat mag bij meedoen en bij afmelden: twee keer hetzelfde is voor de server
 *  geen fout. nog(r, keer) → om een andere reden toch nog eens? */
async function metGeduld(werk, nog = () => false) {
  for (let keer = 1; ; keer++) {
    const r = await werk(), hapert = ['server', 'onbekend'].includes(r.fout) && keer < 3;
    if (!hapert && !nog(r, keer)) return r;
    await wacht(500);
  }
}
/** Meedoen. Kent de server nog te weinig films van je, dan gaat eerst wat je net invulde ernaartoe. Kent hij er genoeg, dan niet: vol is vol, dus elke tel telt. */
export const doeMee = (quiz, akkoord) => doe(async () => {
  const s = geheugen().stand; if (!((s?.mij.gezien ?? 0) >= (s?.filmsNodig ?? 1))) await store.syncNu();
  return metGeduld(() => Q.doeMee(quiz, akkoord, REGELS), (r, keer) => r.fout === 'dicht' && keer <= 4 && netOpen(quiz));
});
export const meldAf = quiz => doe(() => metGeduld(() => Q.meldAf(quiz)));

/**
 * Waar het spelen mee werkt (spel.js), voor deze quiz en dit account: log je uit, of logt er iemand anders in, dan gaat er niets meer weg. Bij elke vraag zegt de
 * server hoeveel tijd je nog hebt, en daarmee meten we de klok opnieuw: was de meting bij het binnenkomen traag, dan loopt hij niet de hele quiz achter. Dat gaat
 * met de tijden van nu, niet met die van q: de quiz kan intussen verzet zijn.
 */
export function spelBron(q) {
  const van = wie(), mits = fn => async (...wat) => (wie() === van ? fn(...wat) : { fout: 'ander-account' });
  const beginNu = nr => { const w = geheugen().stand?.quiz; return w?.id === q.id ? beginVan(w, nr) : null };
  return {
    nu,
    vraag: mits(async nr => {
      const op = Date.now(), begin = beginNu(nr), r = await Q.haalVraag(q.id, nr);
      if (r.ok && begin && beginNu(nr) === begin) klok.meet(begin + TIJD - r.overMs, op);
      return r;
    }),
    antwoord: mits((nr, wat) => Q.stuurAntwoord(q.id, nr, wat)), uitkomst: mits(nr => Q.haalUitkomst(q.id, nr))
  };
}

// ---------- de kaartjes ----------
/** De prijs bij een gesprek met Fillem, uit het geheugen. → {stand: 'laden' | 'fout' | 'ok', prijs, fout} */
export const prijs = gesprek => geheugen().prijzen.get(gesprek) || { stand: 'laden' };
export async function laadPrijs(gesprek) {
  const s = geheugen(), toen = s.verstuurd, r = await Q.haalPrijs(gesprek); if (geheugen() !== s) return r;
  if (r.ok && s.verstuurd !== toen) return laadPrijs(gesprek);   // intussen verstuurde je het kaartje: dit antwoord kan van ervoor zijn, en dan leek het weer leeg
  if (r.ok) s.prijzen.set(gesprek, { stand: 'ok', prijs: r.prijs }); else if (!s.prijzen.get(gesprek)?.prijs) s.prijzen.set(gesprek, { stand: 'fout', fout: r.fout });
  meld(); return r;
}
/** Het kaartje invullen. wat = {filmId, film2Id, bioscoop, dag, dagdeel} */
export async function vulIn(gesprek, wat) {
  const s = geheugen(), p = prijs(gesprek).prijs; if (!p) return { fout: 'niet-gevonden' };
  const r = await Q.vulIn(p.id, wat); if (geheugen() !== s) return r;
  if (r.ok) {
    s.verstuurd++; s.deed++; s.prijzen.set(gesprek, { stand: 'ok', prijs: r.prijs });
    if (s.stand?.prijs?.gesprek === gesprek) s.stand = { ...s.stand, prijs: { ...s.stand.prijs, stand: r.prijs.stand } };   // de quizpagina vraagt er dan ook niet meer om
    meld();
  } else if (['al-ingevuld', 'te-laat'].includes(r.fout)) { laadPrijs(gesprek); opnieuwOphalen(s) }
  return r;
}
export const kaartje = pad => Q.haalKaartje(pad);

/** Bij uitloggen, en in de tests. */
export function vergeet() { stopWekker(); st = leeg(null); klok = maakServerklok() }
