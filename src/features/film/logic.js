// Filmscherm: staat van het open filmscherm (cur) en wat je ermee doet (beoordelen, kijklijst,
// favoriet, kijkbeurten bewerken). Het scherm zelf staat in screen.js.
import { today, norm, toStep } from '../../core/format.js';
import { META, want, hasFailed } from '../../core/tmdb/meta.js';
import { beschrijving } from '../../core/tmdb/map.js';
import { t, lang } from '../../core/i18n/index.js';
import { topS } from '../../core/sheets.js';
import { store } from '../../core/store/index.js';
import { filmOf, docOf, docFor, werkkopie, recompute, saveDoc, removeDoc, favs, milestones } from '../../core/films.js';
import { eigenReviews } from './reviewbronnen.js';
import { keuzeVan, keuzeVelden } from '../reviews/logic.js';

/** Beschrijving van de film in de app-taal (Engels als terugval). */
export const overOf = m => beschrijving(m, lang());

/**
 * Nieuwe staat voor een filmscherm. d is een kopie van het record: pas bij bewaren verandert het echte.
 * pick: false | 'suggest' (aanrader) | 'watch' (gekozen uit kijklijst) — zie registerPickHeader.
 * invoer: null (dicht) | 'nieuw' (een nieuwe kijkbeurt, bewaart pas bij 'Opslaan') | 'aanpas' (kijkbeurt c.log, bewaart zichzelf).
 */
export function filmState(id, pick = false) {
  const f = filmOf(id), d = werkkopie(f), c = { f, d, pick, confirm: null, net: false };
  if (!f.custom) want(id, true, true, true);   // de film die je opent: meteen, niet achter de rij aan
  sluitInvoer(c); if (f.custom && !d.logs.length) openInvoer(c);
  return c;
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
  Object.assign(c, log ? invoerVan(log) : { rt: c.d.rating || 70, date: today(), rev: '', openbaar: undefined },
    { invoer: log ? 'aanpas' : 'nieuw', log, net: false, confirm: null });
}
export function sluitInvoer(c) { Object.assign(c, { invoer: null, log: null, rt: null, date: '', rev: '', openbaar: undefined, confirm: null }) }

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
    if (log) { const nu = invoerVan(log); for (const k of over) c[k] = nu[k] }
    else if (over.length === velden.length) sluitInvoer(c);
    else d.logs.push(log = oud);
  }
  Object.assign(c, { d, log: log || null, open: null, confirm: null });   // open en confirm wijzen een plek in de rij aan: die kan verschoven zijn
}

/** De staat van het open filmscherm, of null als er geen filmscherm bovenaan staat. */
export function cur() { const d = topS(); return d && d.k === 'film' ? d.cur : null }

const releaseSources = [];
/** Een feature die bioscoopdatums kent (Start: 'Binnenkort', Zoeken: filter 'Binnenkort') meldt zich hier. */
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

/**
 * Kijkbeurt opslaan: een nieuwe, of de kijkbeurt die je aanpast (automatisch, zie `automatisch`).
 * Geeft null als opslaan mislukte, anders {soort, mijlpaal?} voor de melding:
 * soort = 'bijgewerkt' | 'mijlpaal' | 'vanKijklijst' | 'opgeslagen'.
 */
export async function bewaar(c) {
  const { d } = c, updating = automatisch(c);
  const entry = { d: c.date || today(), r: toStep(c.rt) || (updating ? null : 70), rev: c.rev.trim(), at: Date.now(), ...keuzeVelden(c) };   // keuzeVelden: openbaar (S4)
  const wasWatch = d.watch, before = milestones().length;
  if (updating) Object.assign(c.log, { r: entry.r, rev: entry.rev, d: c.date || c.log.d }, keuzeVelden(c));   // datum leeggemaakt: de oude blijft staan
  else { d.logs.push(entry); d.watch = false }
  recompute(d);
  if (!await saveDoc(d)) { if (!updating) { d.logs.splice(d.logs.indexOf(entry), 1); d.watch = wasWatch; recompute(d) } return null }   // mislukt: niet twee keer bij opnieuw proberen
  const ms = milestones();
  if (updating) return { soort: 'bijgewerkt' };
  if (ms.length > before) return { soort: 'mijlpaal', mijlpaal: ms.find(x => x.d === entry.d) || ms[0] };
  return { soort: wasWatch ? 'vanKijklijst' : 'opgeslagen' };
}

/** Kijklijst aan/uit voor record d. Geeft true als het bewaard is. */
export function toggleWatch(d) { d.watch = !d.watch; d.watchAt = d.watch ? Date.now() : undefined; return saveDoc(d) }

/** Kijklijst aan/uit voor een film-id (knoppen op kaarten). Geeft het record, of null als het mislukte. */
export async function toggleWatchId(id) { const d = docFor(filmOf(id)); return await toggleWatch(d) ? d : null }

/** Favoriet aan/uit (max. 4). Geeft 'vol', 'aan', 'uit' of null (mislukt). */
export async function toggleFav(d) {
  if (!d.fav && favs().filter(x => x.id !== d.id).length >= 4) return 'vol';
  d.fav = d.fav ? undefined : Date.now();
  return await saveDoc(d) ? (d.fav ? 'aan' : 'uit') : null;
}

/** Kijkbeurt i verwijderen. Geeft true als het bewaard is. */
export function deleteLog(c, i) { const [weg] = c.d.logs.splice(i, 1); recompute(c.d); c.confirm = null; if (weg === c.log) sluitInvoer(c); return saveDoc(c.d) }

const vriendenBronnen = [];
/** Een feature die weet wat je vrienden van een film vonden, meldt zich hier. fn(id) → [{id, naam, r, rev, attr}] (attr = wat een tik doet). */
export const registerVriendenVanFilm = fn => { vriendenBronnen.push(fn) };
export const vriendenVanFilm = id => vriendenBronnen.flatMap(fn => fn(id) || []);

/** Jouw reviews bij record d (voor de sheet 'reviews'), nieuwste eerst. */
export { eigenReviews };
/** Kan de knop 'Reviews' aan: TMDB-reviews zijn mogelijk (tmdbAan) of je schreef zelf een review. */
export const reviewsMogelijk = (d, tmdbAan) => tmdbAan || eigenReviews(d).length > 0;

/** Een eigen film met al zijn kijkbeurten verwijderen. */
export const deleteFilm = d => removeDoc(d);
