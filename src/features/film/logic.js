// Filmscherm: staat van het open filmscherm (cur) en wat je ermee doet (beoordelen, kijklijst,
// favoriet, kijkbeurten bewerken). Het scherm zelf staat in screen.js.
import { today, geldigeDag, norm, toStep } from '../../core/format.js';
import { META, haalGeopend, hasFailed } from '../../core/tmdb/meta.js';
import { beschrijving } from '../../core/tmdb/map.js';
import { t, lang } from '../../core/i18n/index.js';
import { topS } from '../../core/sheets.js';
import { store, REVIEW_MAX } from '../../core/store/index.js';
import { filmOf, docOf, docFor, werkkopie, recompute, saveDoc, verwijderFilm, favs, MAX_FAVS, milestones, titelVan } from '../../core/films.js';
import { eigenReviews } from './reviewbronnen.js';
import { volgConcept, parkeerConcept, vergeetConcept, conceptVan, alOpgeslagen } from './concept.js';
import { verderop } from './tijdlijn.js';
import { keuzeVan, keuzeVelden } from '../reviews/logic.js';

/** Het reviewvak houdt REV_TYP tekens aan. Was de review al langer (uit een import), dan mag hij dat blijven: anders deed typen niets, en haalde
 *  een woord vervangen alleen het oude woord weg. Blijft zo zolang deze film openstaat, ook als je er intussen in knipt. */
export const REV_TYP = 1000;
export const revMax = c => ((c.langeRev ||= (c.rev || '').length > REV_TYP) ? REVIEW_MAX : REV_TYP);
/** Beschrijving van de film in de app-taal (Engels als terugval). */
export const overOf = m => beschrijving(m, lang());

/**
 * Nieuwe staat voor een filmscherm. d is een kopie van het record: pas bij bewaren verandert het echte.
 * pick: false | 'suggest' (aanrader) | 'watch' (gekozen uit kijklijst) — zie registerPickHeader.
 * invoer: null (dicht) | 'nieuw' (een nieuwe kijkbeurt, bewaart pas bij 'Opslaan') | 'aanpas' (kijkbeurt c.log, bewaart zichzelf).
 */
export function filmState(id, pick = false) {
  const f = filmOf(id), d = werkkopie(f), c = { f, d, pick, confirm: null, net: false };
  if (!f.custom) haalGeopend(id);   // de film die je opent: meteen, niet achter de rij aan
  sluitInvoer(c); if (!halfTerug(c) && f.custom && !d.logs.length && !d.watch) openInvoer(c);   // net zelf toegevoegd: meestal omdat je hem zag
  return c;
}

/** Vulde je voor deze film al een nieuwe kijkbeurt half in (concept.js), dan staat die invoer weer open. → true als dat zo is */
export function halfTerug(c) {
  const h = !c.invoer && conceptVan(c); if (!h) return false;
  const { rt, date, rev, openbaar, begin } = h; Object.assign(c, { invoer: 'nieuw', log: null, rt, date, rev, openbaar, begin });
  volgConcept(c); if (h.invoer) sluitInvoer(h);   // hij stond nog open op een scherm eronder. Pas daarna dicht: anders ging hij even van het toestel
  if (alOpgeslagen(c)) { sluitInvoer(c); return false }
  return true;
}

/** Openging via een adres (link, verversen), maar TMDB kent hem niet en je hebt hem ook niet zelf: dan bestaat die pagina niet. */
export const bestaatNiet = c => !!c.uitAdres && hasFailed(c.f.id) && !docOf(c.f.id);
/** De titel als we die kennen, anders '' (een link naar een film die nog moet binnenkomen). */
export const titelBekend = id => { const naam = filmOf(id).t; return naam === t('ui.onbekendeFilm') ? '' : naam };

/** De film was bij het openen nog onbekend: de titel overnemen zodra TMDB hem geeft (ook in het record, dat hem bewaart). */
export function titelBij(c, m) { if (!c.f.custom && m?.t && c.f.t !== m.t && c.f.t === t('ui.onbekendeFilm')) c.f.t = c.d.t = m.t }

/** Wat er in de invoer staat als je kijkbeurt `log` aanpast. */
const invoerVan = log => ({ rt: log.r || null, date: log.d || '', rev: log.rev || '', openbaar: keuzeVan(log) });
/** Invoer openen: voor een nieuwe kijkbeurt (vandaag), of om kijkbeurt `log` aan te passen. */
export function openInvoer(c, log = null) {
  if (log) parkeerConcept(c); else volgConcept(c);
  Object.assign(c, log ? invoerVan(log) : { rt: c.d.rating || 70, date: today(), rev: '', openbaar: undefined },
    { invoer: log ? 'aanpas' : 'nieuw', log, net: false, confirm: null, gekozen: false });
  c.begin = { rt: c.rt, date: c.date, n: c.d.logs.length };
}
export function sluitInvoer(c) {
  if (verderop(c.d.logs, c.log)) c.alle = true;   // zette je hem net ver terug, dan zie je ook na Klaar waar hij gebleven is
  vergeetConcept(c); Object.assign(c, { invoer: null, log: null, rt: null, date: '', rev: '', openbaar: undefined, confirm: null });
}

/** Is deze film intussen ergens anders veranderd: in een ander tabblad, of op een ander toestel? */
export const eldersVeranderd = c => store.films.anders(c.d);
/**
 * Het scherm gelijkmaken aan die nieuwe stand (bij het tekenen). Wat je net invulde maar nog niet bewaard is, blijft staan. Is de kijkbeurt die
 * je aanpast daar weggehaald, dan gaat de invoer dicht; behalve als je er iets in veranderde, dan komt hij terug.
 */
export function haalBij(c) {
  if (!eldersVeranderd(c)) return;
  const oud = c.log, d = werkkopie(c.f); let log = oud && d.logs.find(l => l.id === oud.id);
  if (oud) {
    const stond = invoerVan(oud), zelf = k => (k === 'rev' ? c.rev.trim() !== stond.rev.trim() : c[k] !== undefined && c[k] !== stond[k]);
    const velden = Object.keys(stond), over = velden.filter(k => !zelf(k));
    if (log) { const nu = invoerVan(log); for (const k of over) c[k] = nu[k]; if (over.includes('date')) c.begin.date = nu.date }
    else if (over.length === velden.length) sluitInvoer(c);
    else d.logs.push(log = oud);
  }
  Object.assign(c, { d, log: log || null, open: null, confirm: null });   // open en confirm wijzen een plek in de rij aan: die kan verschoven zijn
  if (c.invoer === 'nieuw' && c.rev.trim() && alOpgeslagen(c)) sluitInvoer(c);   // deze review sloeg je net in een ander tabblad op
}

/** De staat van het open filmscherm, of van het menu dat erover ligt (c.menu, gezien.js). null als er geen van beide bovenaan staat. */
export function cur() { const d = topS(); return d && (d.k === 'film' || d.k === 'filmMenu') ? d.cur : null }

const releaseSources = [];
/** Een feature die bioscoopdatums kent (Zoeken: filter 'Binnenkort') meldt zich hier. */
export const registerReleaseDate = fn => { releaseSources.push(fn); };
/** Nederlandse bioscoopdatum als de film nog moet uitkomen, anders ''. */
export function soonDate(id) {
  for (const fn of releaseSources) { const d = fn(id); if (d && d > today()) return d }
  return '';
}

const pickHeaders = new Map();
/** Kop boven een film die voor je is gekozen ('Aanrader voor jou', 'Gekozen uit je kijklijst'). fn(cur) → html. */
export const registerPickHeader = (soort, fn) => { pickHeaders.set(soort, fn); };
export const pickHeader = c => { const fn = c.pick && pickHeaders.get(c.pick); return fn ? fn(c) : '' };

/** Originele titel als die anders is dan de getoonde titel, anders ''. */
export function origTitle(f) { const m = META.get(f.id); return m && m.ot && norm(m.ot) !== norm(f.t) ? m.ot : '' }

/** Cijfer begrenzen op 0,5–5 ster in stappen van 0,1 ster (10–100, stap 2). */
export const clampRating = v => Math.min(100, Math.max(10, Math.round(v / 2) * 2));

/** Je past een kijkbeurt aan: cijfer, datum en review bewaren zichzelf, zonder knop. */
export const automatisch = c => c.invoer === 'aanpas' && c.d.logs.includes(c.log);

/** Wat er bij de kijkbeurt die je aanpast komt te staan. Datum leeggemaakt: weer die van toen je begon, ook 'Datum onbekend'. */
export const aanpasVelden = c => ({ r: toStep(c.rt) || null, rev: c.rev.trim(), d: geldigeDag(c.date) ? c.date : c.begin.date, ...keuzeVelden(c) });
/**
 * Kijkbeurt opslaan: een nieuwe, of de kijkbeurt die je aanpast (automatisch, zie `automatisch`).
 * Geeft null als opslaan mislukte, anders {soort, mijlpaal?} voor de melding:
 * soort = 'bijgewerkt' | 'mijlpaal' | 'vanKijklijst' | 'opgeslagen'.
 */
export async function bewaar(c) {
  const { d } = c, updating = automatisch(c);
  const entry = { d: geldigeDag(c.date) ? c.date : today(), r: toStep(c.rt) || 70, rev: c.rev.trim(), at: Date.now(), ...keuzeVelden(c) };   // keuzeVelden: openbaar (S4)
  const wasWatch = d.watch, stond = updating && { ...c.log }, had = updating ? null : new Set(milestones().map(m => m.lbl));   // aanpassen geeft nooit een mijlpaal
  if (updating) Object.assign(c.log, aanpasVelden(c));
  else { d.logs.push(entry); d.watch = false }
  recompute(d);
  if (!await saveDoc(d)) {   // mislukt: alles terug zoals het was. Wat je invulde staat nog in de invoer, voor een volgende poging
    if (updating) terug(c.log, stond); else { d.logs.splice(d.logs.indexOf(entry), 1); d.watch = wasWatch }
    recompute(d); return null;
  }
  if (updating) return { soort: 'bijgewerkt' };
  const mijlpaal = milestones().find(m => !had.has(m.lbl));   // de mijlpaal die er net bij kwam, niet zomaar een van die dag
  return mijlpaal ? { soort: 'mijlpaal', mijlpaal } : { soort: wasWatch ? 'vanKijklijst' : 'opgeslagen' };
}
/** Object o weer precies zoals `stond` (het bewaren mislukte). */
function terug(o, stond) { for (const k of Object.keys(o)) if (!(k in stond)) delete o[k]; Object.assign(o, stond) }

/** Kijklijst aan/uit voor record d. Geeft true als het bewaard is. */
export async function toggleWatch(d) {
  const { watch, watchAt } = d;
  d.watch = !watch; d.watchAt = d.watch ? Date.now() : undefined;
  if (await saveDoc(d)) return true;
  Object.assign(d, { watch, watchAt }); return false;
}

/** Kijklijst aan/uit voor een film-id (knoppen op kaarten). Geeft het record, of null als het mislukte. */
export async function toggleWatchId(id) { const d = docFor(filmOf(id)); return await toggleWatch(d) ? d : null }

/** Favoriet aan/uit (max. 4). Geeft 'vol', 'aan', 'uit' of null (mislukt). */
export async function toggleFav(d) {
  if (!d.fav && favs().filter(x => x.id !== d.id).length >= MAX_FAVS) return 'vol';
  const was = d.fav; d.fav = was ? undefined : Date.now();
  if (await saveDoc(d)) return was ? 'uit' : 'aan';
  d.fav = was; return null;
}

/** Koos je op je telefoon en op je laptop een vierde favoriet voordat ze dat van elkaar wisten, dan zijn het er vijf. De laatst gekozen gaan er weer af, net als
 *  wanneer je er hier een vijfde bij wilt; elk toestel kiest dezelfde. Pas na een hele ronde van de sync. → de films die geen favoriet meer zijn */
export function hooguitVier() {
  const teVeel = favs().slice(MAX_FAVS); teVeel.forEach(d => { d.fav = undefined });
  if (teVeel.length) store.films.putMany(teVeel, { leegWeg: true }).catch(e => console.warn('Te veel favorieten:', e));
  return teVeel;
}
/** Een seintje van de opslag: waren het na een hele ronde meer dan vier favorieten, dan wat de app daarover zegt, anders ''. Van een ander toestel weten we de titel
 *  soms nog niet. */
export function favTeVeel(e) {
  const weg = e.heel ? hooguitVier() : [], titel = weg.length === 1 && titelVan(weg[0]);
  return !weg.length ? '' : titel ? t('film.favTeVeel', { titel }) : t('film.favTeVeelEerste');
}

/** Kijkbeurt i verwijderen. Geeft true als het bewaard is. */
export async function deleteLog(c, i) {
  const { d } = c, [weg] = d.logs.splice(i, 1); recompute(d); c.confirm = null;
  if (!await saveDoc(d)) { d.logs.splice(i, 0, weg); recompute(d); return false }
  if (weg === c.log) sluitInvoer(c);
  return true;
}

const vriendenBronnen = [];
/** Een feature die weet wat je vrienden van een film vonden, meldt zich hier. fn(id) → [{id, naam, r, rev, attr}] (attr = wat een tik doet). */
export const registerVriendenVanFilm = fn => { vriendenBronnen.push(fn) };
export const vriendenVanFilm = id => vriendenBronnen.flatMap(fn => fn(id) || []);

/** Jouw reviews bij record d (voor de sheet 'reviews'), nieuwste eerst. */
export { eigenReviews };
/** Kan de knop 'Reviews' aan: TMDB-reviews zijn mogelijk (tmdbAan) of je schreef zelf een review. */
export const reviewsMogelijk = (d, tmdbAan) => tmdbAan || eigenReviews(d).length > 0;

export { verwijderFilm as deleteFilm };
