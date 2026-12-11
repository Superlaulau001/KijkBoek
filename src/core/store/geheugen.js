// Het geheugen van core/store: de records van de ingelogde gebruiker, en wat de schermen daarvan zien (filmdocumenten,
// lijsten, voorkeuren). Het is altijd gelijk aan wat er op het toestel staat: vul() laadt alles, en wie op het toestel
// schrijft, past het hier ook aan (de store zelf, en de sync via pasAan). Zo hoeft de sync niet elke ronde alles opnieuw
// van het toestel te lezen. Records worden nooit ter plekke veranderd: wie iets wijzigt, maakt een nieuw record.
// Alleen core/store gebruikt dit bestand.
import { docVan, lijstVan, kopie } from './records.js';

export const films = new Map();      // key ('m'+filmId) → filmdocument (niet verwijderd)
export const filmRecs = new Map();   // key → film-record (ook zacht verwijderde)
export const logRecs = new Map();    // film_key → Map(id → kijkbeurt-record)
export const lijsten = new Map();    // id → lijst (niet verwijderd)
export const lijstRecs = new Map();  // id → lijst-record
export const prefs = new Map();      // naam → waarde
export const prefRecs = new Map();   // naam → voorkeur-record

export const logsVan = key => { let m = logRecs.get(key); if (!m) logRecs.set(key, m = new Map()); return m; };
export function legen() { [films, filmRecs, logRecs, lijsten, lijstRecs, prefs, prefRecs].forEach(m => m.clear()); }

/** Het filmdocument van `key` opnieuw opbouwen uit de records (of weghalen als de film weg is). */
function filmOpnieuw(key) {
  const f = filmRecs.get(key);
  if (f && !f.deleted_at) films.set(key, docVan(f, [...logsVan(key).values()])); else films.delete(key);
}
function lijstZet(r) { lijstRecs.set(r.id, r); if (r.deleted_at) lijsten.delete(r.id); else lijsten.set(r.id, lijstVan(r)); }
function voorkeurZet(r) { prefRecs.set(r.name, r); if (r.deleted_at) prefs.delete(r.name); else prefs.set(r.name, kopie(r.value)); }

/** Alles opnieuw vullen met de records van het toestel (per store, alleen die van de gebruiker). */
export function vul({ films_v3 = [], logs = [], lists = [], prefs: pr = [] }) {
  legen();
  for (const l of logs) logsVan(l.film_key).set(l.id, l);
  // op key-volgorde, zoals de oude opslag: bij gelijke sorteerwaarde blijven schermen dezelfde volgorde tonen
  for (const f of [...films_v3].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))) { filmRecs.set(f.key, f); filmOpnieuw(f.key) }
  lists.forEach(lijstZet);
  pr.forEach(voorkeurZet);
}

/** Wat er nu in het geheugen staat voor één store (de sync leest dit; niet aanpassen). */
export function recordsVan(store) {
  if (store === 'films_v3') return [...filmRecs.values()];
  if (store === 'logs') return [...logRecs.values()].flatMap(m => [...m.values()]);
  if (store === 'lists') return [...lijstRecs.values()];
  if (store === 'prefs') return [...prefRecs.values()];
  throw new Error('Onbekende store: ' + store);
}

/**
 * Na een wijziging op het toestel (local.wissel): eerst weg = {store: [ids]}, dan schrijf = {store: [records]}, net als
 * daar. Alleen de films, lijsten en voorkeuren die het raakt, worden opnieuw opgebouwd. Records van een ander dan
 * `user_id` komen niet in het geheugen (net als bij vul).
 */
export function pasAan({ schrijf = {}, weg = {} }, user_id) {
  const van = s => (schrijf[s] || []).filter(r => r && r.user_id === user_id);
  const ids = s => new Set([...(weg[s] || []), ...(schrijf[s] || []).map(r => r.id)]);
  const geraakt = new Set();   // film-keys waarvan het document opnieuw moet

  const fi = ids('films_v3');
  if (fi.size) for (const [k, r] of filmRecs) if (fi.has(r.id)) { filmRecs.delete(k); geraakt.add(k) }
  for (const r of van('films_v3')) { filmRecs.set(r.key, r); geraakt.add(r.key) }

  const li = ids('logs');
  if (li.size) for (const [k, m] of logRecs) for (const id of m.keys()) if (li.has(id)) { m.delete(id); geraakt.add(k) }
  for (const r of van('logs')) { logsVan(r.film_key).set(r.id, r); geraakt.add(r.film_key) }
  geraakt.forEach(filmOpnieuw);

  for (const id of ids('lists')) { lijstRecs.delete(id); lijsten.delete(id) }
  van('lists').forEach(lijstZet);

  const pi = ids('prefs');
  if (pi.size) for (const [n, r] of prefRecs) if (pi.has(r.id)) { prefRecs.delete(n); prefs.delete(n) }
  van('prefs').forEach(voorkeurZet);
}
