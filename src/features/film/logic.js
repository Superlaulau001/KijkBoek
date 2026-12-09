// Filmscherm: staat van het open filmscherm (cur) en wat je ermee doet (beoordelen, kijklijst,
// favoriet, kijkbeurten bewerken). Het scherm zelf staat in screen.js.
import { today, norm, fmtRun, toStep } from '../../core/format.js';
import { META, want } from '../../core/tmdb/meta.js';
import { beschrijving } from '../../core/tmdb/map.js';
import { lang } from '../../core/i18n/index.js';
import { topS } from '../../core/sheets.js';
import { filmOf, docFor, latest, recompute, saveDoc, removeDoc, favs, milestones } from '../../core/films.js';

/** Beschrijving van de film in de app-taal (Engels als terugval). */
export const overOf = m => beschrijving(m, lang());

/**
 * Nieuwe staat voor een filmscherm. d is een kopie van het record: pas bij 'Opslaan' wordt het bewaard.
 * pick: false | 'suggest' (aanrader) | 'watch' (gekozen uit kijklijst) — zie registerPickHeader.
 */
export function filmState(id, pick = false) {
  const f = filmOf(id), d = JSON.parse(JSON.stringify(docFor(f))), L = latest(d);
  if (!f.custom) want(id, true, true);
  return { f, d, rt: d.rating || 70, date: L ? L.d : today(), rev: L ? L.rev || '' : '', rewatch: false, edit: null, confirm: null, pick, seen: !!f.custom, roll: !!d.rating };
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

/** '1999 · 2 u 19 min · Drama, Thriller' */
export function yearLine(id) {
  const m = META.get(id); if (!m) return '';
  return [m.y, fmtRun(m.rt), (m.g || []).slice(0, 2).join(', ')].filter(Boolean).join(' · ');
}
/** Originele titel als die anders is dan de getoonde titel, anders ''. */
export function origTitle(f) { const m = META.get(f.id); return m && m.ot && norm(m.ot) !== norm(f.t) ? m.ot : '' }

/** Cijfer begrenzen op 0,5–5 ster in stappen van 0,1 ster (10–100, stap 2). */
export const clampRating = v => Math.min(100, Math.max(10, Math.round(v / 2) * 2));

/**
 * Kijkbeurt opslaan (nieuw, cijfer bijwerken, of een oude kijkbeurt bewerken).
 * Geeft null als opslaan mislukte, anders {soort, mijlpaal?} voor de melding:
 * soort = 'bijgewerkt' | 'mijlpaal' | 'gewijzigd' | 'vanKijklijst' | 'opgeslagen'.
 */
export async function bewaar(c) {
  const { d } = c;
  c.rt = toStep(c.rt) || 70;
  const entry = { d: c.date || today(), r: c.rt, rev: c.rev.trim(), at: Date.now() };
  const wasWatch = d.watch, editing = c.edit !== null;
  const updating = !editing && d.logs.length > 0 && !c.rewatch;
  const before = milestones().length;
  if (editing) { const o = d.logs[c.edit]; d.logs[c.edit] = { ...entry, id: o.id, d: c.date || (o.d === '' ? '' : entry.d), at: o.at || entry.at } }
  else if (updating) { const L = latest(d); L.r = entry.r; L.rev = entry.rev; L.d = c.date || (L.d === '' ? '' : entry.d) }
  else { d.logs.push(entry); d.watch = false }
  recompute(d);
  if (!await saveDoc(d)) return null;
  const ms = milestones();
  if (updating) return { soort: 'bijgewerkt' };
  if (!editing && ms.length > before) return { soort: 'mijlpaal', mijlpaal: ms.find(x => x.d === entry.d) || ms[0] };
  return { soort: editing ? 'gewijzigd' : wasWatch ? 'vanKijklijst' : 'opgeslagen' };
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

/** Een oude kijkbeurt bewerken: zet de invoervelden op die kijkbeurt. */
export function startEdit(c, i) { const l = c.d.logs[i]; c.edit = i; c.rt = l.r || 70; c.date = l.d; c.rev = l.rev || ''; c.confirm = null }

/** Bewerken stoppen: terug naar de laatste kijkbeurt. */
export function cancelEdit(c) { const L = latest(c.d); c.edit = null; c.rt = c.d.rating || 70; c.rewatch = false; c.date = L ? L.d : today(); c.rev = L ? L.rev || '' : '' }

/** Schakelaar 'Opnieuw gekeken'. */
export function setRewatch(c, on) {
  c.rewatch = on; const L = latest(c.d);
  if (on) { c.date = today(); c.rev = '' } else if (L) { c.date = L.d; c.rev = L.rev || '' }
}

/** Kijkbeurt i verwijderen. Geeft true als het bewaard is. */
export function deleteLog(c, i) { c.d.logs.splice(i, 1); recompute(c.d); c.confirm = null; c.edit = null; return saveDoc(c.d) }

/** Een eigen film met al zijn kijkbeurten verwijderen. */
export const deleteFilm = d => removeDoc(d);
