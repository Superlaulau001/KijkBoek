// De voorbeeldquiz (flags.quizDemo, samen met het voorbeeld van Vrienden): een hele week die je zelf doorloopt. De klok van het voorbeeld loopt gewoon door,
// maar met 'Volgende moment' spring je naar het volgende punt van de week. Geeft dezelfde vormen als de echte quiz (echt.js), dus de schermen weten niet welke
// van de twee het is. Alles staat alleen in het geheugen: er gaat niets naar de server, en na opnieuw openen begint de week opnieuw.
import VRAGEN from './vragen.json' with { type: 'json' };
import BERICHTEN from './berichten.json' with { type: 'json' };
import { fmtDatum, lang } from '../../../core/i18n/index.js';
import { cap, iso } from '../../../core/format.js';
import { LEDEN_MAX } from '../../groepen/logic.js';
import { haalGesprekWeg, persoon, zetGesprek } from '../../vrienden/demo/bron.js';
import { FILLEM, JIJ, ikPersoon } from '../../vrienden/ik.js';
import { eindVan, volgendeWissel } from '../klok.js';
import { husselAlles, maakLokaal } from '../lokaal.js';
import { ANDEREN, MOMENTEN, SPEELDEN, TOP, WINST, uitslagVan, weekNa } from './week.js';
import { tekenKaartje } from './kaartje.js';

export const voorbeeld = true;
const GROEP = 'quiz-groep', FILLEMS = 'quiz-fillem', DAG = 864e5, FILMS_NODIG = 50, MINIMUM = 5;

let st = null, wekker = 0;
const luisteraars = [];
export const opWijziging = fn => { luisteraars.push(fn) };
const meld = () => luisteraars.forEach(f => f());

function begin() {
  const weken = [0, 1, 2, 3, 4].map(n => weekNa(n)), q = weken[0], s = { verschil: MOMENTEN[0](q) - Date.now(), q, weken, mee: false, akkoord: false, gewonnen: false, prijs: null };
  s.spel = maakLokaal({ quiz: q, vragen: husselAlles(VRAGEN, lang()), nu: () => Date.now() + s.verschil });
  return s;
}
const geheugen = () => (st ??= begin());
export const nu = () => Date.now() + geheugen().verschil;

/** Wat jij haalde, zodra de quiz voorbij is. null = niet gespeeld. */
function mijnPunten() {
  const s = geheugen(); if (nu() < eindVan(s.q)) return null;
  if (s.gewonnen) return WINST;
  if (!s.mee || !s.spel.gegeven.size) return null;
  const { totaal, aantalGoed } = s.spel.telling(); return { punten: totaal, goed: aantalGoed };
}
const uitslag = () => { const ik = ikPersoon(); return uitslagVan(mijnPunten(), persoon, { gebruikersnaam: ik.id, weergavenaam: ik.naam, goud: ik.goud }) };

export function stand() {
  const s = geheugen(), n = nu(), q = s.q, na = op => n >= op, punten = mijnPunten();
  return {
    stand: 'ok', fout: null, nu: n, aan: true, max: LEDEN_MAX, minimum: MINIMUM, filmsNodig: FILMS_NODIG,
    mij: { profiel: true, geschorst: false, beheerder: false, gezien: null, akkoord: s.akkoord, weerVanaf: s.prijs ? s.weken[2].openOp : null },
    quiz: !na(q.openOp) ? null : { ...q, bezet: ANDEREN + (s.mee ? 1 : 0), spelers: na(q.uitslagOp) ? SPEELDEN + (punten ? 1 : 0) : null, afgezegd: null, meedoen: s.mee, uitgesloten: null,
      gesprek: s.mee && !na(q.sluitOp) ? GROEP : null, films: na(q.filmsOp) ? VRAGEN.films : null, punten: punten && { ...punten, van: VRAGEN.nl.length }, uitslag: s.mee && na(q.uitslagOp) ? uitslag() : null },
    volgende: s.weken.filter(w => w.openOp > n).slice(0, 4),
    prijs: s.prijs && { id: s.prijs.id, gesprek: FILLEMS, stand: s.prijs.stand, plek: s.prijs.plek, tot: s.prijs.tot }
  };
}
// Alles staat er al: ophalen hoeft niet.
export const kijk = () => {};
export const alvast = () => {};
export const terug = () => {};
export const zetWaar = () => {};
export const ververs = async () => null;

export async function doeMee(quiz, akkoord = false) {
  const s = geheugen();
  if (nu() >= s.q.dichtOp) return { fout: 'dicht' };
  if (!s.akkoord && !akkoord) return { fout: 'geen-akkoord' };
  s.akkoord = s.mee = true; bij(); return { ok: true };
}
export async function meldAf() { geheugen().mee = false; bij(); return { ok: true } }
export const spelBron = () => geheugen().spel;

// ---------- de klok vooruit ----------
/** Naar het volgende moment van de week, minstens een halve minuut verder. Na het laatste begint de week opnieuw. */
export function volgendMoment() {
  const s = geheugen(), op = MOMENTEN.map(m => m(s.q)).find(ms => ms > nu() + 30_000);
  if (op == null) vergeet(); else s.verschil = op - Date.now();
  bij();
}
/** Kun je doen alsof je won? Vanaf de laatste vraag tot de uitslag er is. */
export const kanWinnen = () => { const s = geheugen(); return s.mee && !s.gewonnen && nu() >= eindVan(s.q) && nu() < s.q.uitslagOp };
export function doeAlsofGewonnen() { if (kanWinnen()) { geheugen().gewonnen = true; volgendMoment() } }

/** De gesprekken en de kaartjes laten kloppen met hoe laat het is. */
function bij() {
  const s = geheugen(), q = s.q, n = nu();
  if (s.mee && n >= eindVan(q) && n < q.sluitOp) zetGroep(s, n); else { haalGesprekWeg(GROEP); s.groep = null }
  if (!s.prijs && n >= q.uitslagOp && s.mee && uitslag().gewonnen) {
    s.prijs = { id: 'demo-prijs', stand: 'invullen', plek: 1, tot: q.uitslagOp + 7 * DAG + (q.sluitOp - q.uitslagOp), filmId: null, film2Id: null, bioscoop: '', dag: null, dagdeel: null, ingevuldOp: null, gestuurdOp: null, beelden: [] };
    zetFillem(s, [{ kaart: 'gewonnen' }]);
  }
  if (s.prijs?.stand === 'ingevuld' && n >= q.sluitOp) { Object.assign(s.prijs, { stand: 'gestuurd', gestuurdOp: n, beelden: ['demo-prijs/kaartje.png'] }); zetFillem(s, [{ kaart: 'kaartjes', tekst: BERICHTEN.kaartjes }]) }
  clearTimeout(wekker); const wissel = volgendeWissel(q, n);
  if (wissel && wissel - n < 2 * 3600e3) wekker = setTimeout(bij, wissel - n + 20);   // de klok loopt ook gewoon door
  meld();
}
// Een bericht krijgt de tijd van nu: de chat van het voorbeeld loopt niet mee met de klok van de quiz.
const maak = (van, tekst, min, kaart = null) => ({ id: crypto.randomUUID(), van, tekst, filmId: null, stem: null, moment: Date.now() - min * 60e3, kaart });
function zetGroep(s, n) {
  const q = s.q, uit = n >= q.uitslagOp;
  s.groep ??= { id: GROEP, soort: 'quiz', met: null, leden: [...TOP.map(x => x[0]), JIJ], aantal: ANDEREN + 1, quiz: { id: q.id, genre: q.genre, maandag: q.maandag, openOp: eindVan(q), sluitOp: q.sluitOp },
    nieuw: BERICHTEN.groep.length, gemaakt: Date.now(), b: BERICHTEN.groep.map(b => maak(b.van, { nl: b.nl, en: b.en }, b.min)) };
  if (uit && !s.groep.b.some(b => b.kaart)) { s.groep.b.push(maak(FILLEM, '', 0, 'uitslag')); s.groep.nieuw++ }
  zetGesprek(s.groep);
}
function zetFillem(s, erbij) {
  s.fillem ??= { id: FILLEMS, soort: 'fillem', met: FILLEM, leden: [], aantal: 1, quiz: { id: s.q.id, genre: s.q.genre, maandag: s.q.maandag, openOp: null, sluitOp: null }, nieuw: 0, gemaakt: Date.now(), b: [] };
  for (const b of erbij) { s.fillem.b.push(maak(FILLEM, b.tekst || '', 0, b.kaart)); s.fillem.nieuw++ }
  zetGesprek(s.fillem);
}

// ---------- de kaartjes ----------
const dagNa = n => iso(new Date(nu() + n * DAG));
export function prijs(gesprek) {
  const s = geheugen(), p = gesprek === FILLEMS && s.prijs; if (!p) return { stand: 'fout', fout: 'niet-gevonden' };
  return { stand: 'ok', prijs: { ...p, eersteDag: dagNa(3), laatsteDag: dagNa(60), genre: s.q.genre, maandag: s.q.maandag } };
}
export const laadPrijs = async gesprek => { const p = prijs(gesprek); return p.prijs ? { ok: true, prijs: p.prijs } : { fout: p.fout } };
export async function vulIn(gesprek, { filmId, film2Id = null, bioscoop, dag, dagdeel }) {
  const s = geheugen(), p = s.prijs; if (gesprek !== FILLEMS || !p) return { fout: 'niet-gevonden' };
  if (p.stand !== 'invullen') return { fout: 'al-ingevuld' };
  if (!filmId || bioscoop.trim().length < 2 || !dagdeel) return { fout: 'ongeldig' };
  if (dag < dagNa(3) || dag > dagNa(60)) return { fout: 'dag' };
  Object.assign(p, { filmId, film2Id, bioscoop: bioscoop.trim(), dag, dagdeel, stand: 'ingevuld', ingevuldOp: nu() }); bij();
  return laadPrijs(gesprek);
}
export async function kaartje() {
  const p = geheugen().prijs; if (!p?.dag) return { fout: 'onbekend' };
  const wanneer = cap(fmtDatum(Date.parse(p.dag), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }));
  const blob = await tekenKaartje({ bioscoop: p.bioscoop, wanneer });
  return blob ? { ok: true, blob } : { fout: 'onbekend' };
}

/** Het voorbeeld begint opnieuw (ook bij uitloggen en in de tests). */
export function vergeet() { clearTimeout(wekker); st = null; haalGesprekWeg(GROEP); haalGesprekWeg(FILLEMS) }
