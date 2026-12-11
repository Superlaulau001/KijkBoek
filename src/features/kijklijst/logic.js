// Kijklijst: films die je nog wilt zien, eventueel alleen die op je eigen diensten.
import { S } from '../../core/shell.js';
import { META, want } from '../../core/tmdb/meta.js';
import { SERV, onMyServices } from '../../core/diensten.js';
import { iso } from '../../core/format.js';

/** Begin-stand van de pagina (ook na 2 minuten weg, zie core/tabstand.js). */
export function beginStand() { S.onMine = false }   // schakelaar 'Mijn diensten' (niet bewaard)
beginStand();

export const watchCount = () => [...S.docs.values()].filter(d => d.watch).length;
export const hasServices = () => SERV.size > 0;
/** Films op je kijklijst (met 'Mijn diensten' aan: alleen die op je diensten staan). */
export function watchPool() {
  const w = [...S.docs.values()].filter(d => d.watch);
  return S.onMine ? w.filter(d => onMyServices(META.get(d.id)).length) : w;
}
/** Kijklijst, laatst toegevoegd eerst. */
export const watchSorted = () => watchPool().sort((a, b) => (b.watchAt || b.upd || 0) - (a.watchAt || a.upd || 0));
export const addedOn = d => iso(new Date(d.watchAt || d.upd));
/** Streaminggegevens van alle films op de kijklijst ophalen (voor de logo's en 'Mijn diensten'). */
export function wantWatchMeta() { S.docs.forEach(d => { if (d.watch && !d.custom) want(d.id, true) }) }

let lastPick = null;
/** Willekeurige film van de kijklijst, niet twee keer dezelfde achter elkaar. → id of null. */
export function pickRandom() {
  const pool = watchPool(); if (!pool.length) return null;
  let p = pool[Math.floor(Math.random() * pool.length)];
  if (pool.length > 1) while (p.id === lastPick) p = pool[Math.floor(Math.random() * pool.length)];
  lastPick = p.id; return p.id;
}
