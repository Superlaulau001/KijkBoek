// Een film zoeken om hem in een lijst te zetten: onderin de pagina van een lijst (screen.js) en bij het maken van een lijst (maak-screen.js).
import { S } from '../../core/shell.js';
import { norm } from '../../core/format.js';
import { filmOf, titelVan } from '../../core/films.js';
import { META } from '../../core/tmdb/meta.js';
import { titelStand } from '../zoeken/titels.js';
import { alsFilm } from './logic.js';

/** Treffers bij q: wat TMDB vond, en dan je eigen films met die letters in de titel (ook zelf toegevoegde; dat werkt ook zonder internet). → [id] */
export function treffers(q, gevonden) {
  const w = norm(q), al = new Set(gevonden.map(f => String(f.id)));
  return [...gevonden.map(f => f.id), ...[...S.docs.values()].filter(d => !al.has(String(d.id)) && norm(titelVan(d)).includes(w)).map(d => d.id)].slice(0, 24);
}
/** Wat er bij q te kiezen is. erin = de ids (als tekst) die er al in staan: die staan er niet tussen. → {ids, oud: nog de vorige treffers, zin: als er niets is,
 *  de sleutel van de tekst die zegt waarom} */
export function vondsten(q, erin, max) {
  const s = titelStand(q), alle = treffers(q, s.films), ids = alle.filter(id => !erin.has(String(id))).slice(0, max); if (ids.length) return { ids, oud: !!s.oud, zin: '' };
  return { ids, oud: false, zin: alle.length ? 'lijsten.staatErAl' : !s.klaar ? 'zoeken.zoeken' : s.offline ? 'lijsten.zoekOffline' : s.fout ? 'lijsten.zoekMis' : 'lijsten.geenFilm' };
}
/** Een film voor een regel met tekst: {id, t, custom, onder: '2026, Ravi Adan'}. De maker staat er alleen bij als we hem al kennen; er wordt niets voor opgehaald. */
export function metMaker(id) { const f = alsFilm({ id, t: filmOf(id).t }), m = f.custom ? null : META.get(id); return { ...f, onder: [m?.y, m?.dir?.[0]?.[1]].filter(Boolean).join(', ') } }
/** De titel in drie stukken: [ervoor, wat je typte, erna]. Staat het er niet letterlijk in (een accent, een andere taal), dan is alles het middelste stuk. */
export function gemerkt(titel, q) {
  const z = q.trim().toLowerCase(), laag = titel.toLowerCase(); if (!z || laag.length !== titel.length) return ['', titel, ''];
  const i = laag.startsWith(z) ? 0 : laag.includes(' ' + z) ? laag.indexOf(' ' + z) + 1 : laag.indexOf(z); return i < 0 ? ['', titel, ''] : [titel.slice(0, i), titel.slice(i, i + z.length), titel.slice(i + z.length)];
}
