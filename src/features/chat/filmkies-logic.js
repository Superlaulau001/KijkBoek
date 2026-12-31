// Welke films je kunt kiezen om te sturen. Zelf toegevoegde films niet: die bestaan alleen bij jou.
import { store } from '../../core/store/index.js';
import { vgl } from '../../core/format.js';
import { search } from '../../core/eigenzoeken.js';
import { lastDate, titelVan } from '../../core/films.js';

const AANTAL = 12, HOOGUIT = 24;
const echte = () => store.films.all().filter(d => !d.custom);
const kort = d => ({ id: d.id, t: titelVan(d) });
export const laatstGezien = () => echte().filter(d => d.logs.length).map(d => [lastDate(d), d]).sort((a, b) => vgl(b[0], a[0])).slice(0, AANTAL).map(([, d]) => kort(d));
export const opKijklijst = () => echte().filter(d => d.watch).sort((a, b) => (b.watchAt || 0) - (a.watchAt || 0)).slice(0, AANTAL).map(kort);
/** Eerst wat TMDB vond, daarna eigen films met dit woord in de titel (die werken ook zonder internet). */
export function eigenTreffers(q, gevonden) {
  const al = new Set(gevonden.map(f => f.id));
  return [...gevonden, ...search(q).filter(f => !f.custom && !al.has(f.id)).map(({ id, t }) => ({ id, t }))].slice(0, HOOGUIT);
}
