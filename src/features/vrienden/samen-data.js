// Jouw films naast die van een vriend, klaar om te tekenen (rekenen: samen-logic.js).
import { store } from '../../core/store/index.js';
import { bron } from './bron.js';
import { samenVan } from './samen-logic.js';

/** → de stand van bron().samen(id), met `som` (samenVan) zodra zijn films er zijn. */
export function samenStand(id) {
  const s = bron().samen(id); if (s.stand !== 'ok') return s;
  const docs = store.films.all(), mijn = docs.filter(d => d.logs.length).map(d => ({ id: d.id, r: d.rating }));
  const lijst = docs.filter(d => d.watch && !d.custom).sort((a, b) => (b.watchAt || 0) - (a.watchAt || 0)).map(d => d.id);
  return { ...s, som: samenVan(mijn, s.ander, { mijn: lijst, ander: s.kijklijst }) };
}
