// Het geheugen van core/store: de records van de ingelogde gebruiker, en wat de schermen daarvan zien (filmdocumenten,
// lijsten, voorkeuren). Het is altijd gelijk aan wat er op het toestel staat: vul() laadt alles, en wie op het toestel
// schrijft, past het hier ook aan (de store zelf, en de sync via pasAan). Zo hoeft de sync niet elke ronde alles opnieuw
// van het toestel te lezen. Records worden nooit ter plekke veranderd: wie iets wijzigt, maakt een nieuw record.
// Een ander tabblad kan op hetzelfde toestel schrijven: dan loopt het geheugen even achter, tot index.js het bijwerkt (tabbladen.js).
// Alleen core/store gebruikt dit bestand.
import { levendDoc, lijstVan, kopie } from './records.js';
import { wachtOpServer } from './servervorm.js';

export const films = new Map();      // key ('m'+filmId) → filmdocument (niet verwijderd)
export const filmRecs = new Map();   // key → film-record (ook zacht verwijderde)
export const logRecs = new Map();    // film_key → Map(id → kijkbeurt-record)
export const lijsten = new Map();    // id → lijst (niet verwijderd)
export const lijstRecs = new Map();  // id → lijst-record
export const prefs = new Map();      // naam → waarde
export const prefRecs = new Map();   // naam → voorkeur-record
export const prefWas = new Map();    // naam → kopie van de waarde zoals hij het laatst geladen of bewaard is (schermen passen een rij soms ter plekke aan)

/** Van welke stand komt een filmdocument of lijst af? Films: {film, logs} (records), lijsten: {lijst} (record), of {doc} (een kopie). Zo ziet
 *  bewaren.js wat jij veranderde, ook als er intussen iets anders op het toestel is komen te staan. */
export const basis = new WeakMap();

export const logsVan = key => { let m = logRecs.get(key); if (!m) logRecs.set(key, m = new Map()); return m; };
export function legen() { [films, filmRecs, logRecs, lijsten, lijstRecs, prefs, prefRecs, prefWas].forEach(m => m.clear()); }

/** Het filmdocument van `key` opnieuw opbouwen uit de records (of weghalen als de film weg is). */
export function filmOpnieuw(key) {
  const film = filmRecs.get(key), logs = [...logsVan(key).values()], d = levendDoc(film, logs); if (!d) { films.delete(key); return }
  basis.set(d, { film, logs }); films.set(key, d);
}
export function lijstZet(r) {
  lijstRecs.set(r.id, r); if (r.deleted_at) { lijsten.delete(r.id); return }
  const L = lijstVan(r); basis.set(L, { lijst: r }); lijsten.set(r.id, L);
}
export function voorkeurZet(r) {
  prefRecs.set(r.name, r); if (r.deleted_at) { prefs.delete(r.name); prefWas.delete(r.name); return }
  prefs.set(r.name, kopie(r.value)); prefWas.set(r.name, kopie(r.value));
}

/** Hoeveel wijzigingen de server nog niet heeft. alleenHier: die kent hij nog niet, dus ze blijven op dit toestel (servervorm.wachtOpServer). */
export function nogHier() {
  const vuil = m => [...m.values()].filter(r => r.dirty), pr = vuil(prefRecs), alleenHier = pr.filter(r => wachtOpServer('prefs', r)).length;
  return { nietVerstuurd: [filmRecs, ...logRecs.values(), lijstRecs].reduce((n, m) => n + vuil(m).length, pr.length - alleenHier), alleenHier };
}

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
  if (pi.size) for (const [n, r] of prefRecs) if (pi.has(r.id)) { prefRecs.delete(n); prefs.delete(n); prefWas.delete(n) }
  van('prefs').forEach(voorkeurZet);
}
