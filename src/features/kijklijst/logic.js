// Kijklijst: films die je nog wilt zien, eventueel alleen die op je eigen diensten.
import { S } from '../../core/shell.js';
import { META, want, hasFailed } from '../../core/tmdb/meta.js';
import { T } from '../../core/tmdb/client.js';
import { SERV, onMyServices } from '../../core/diensten.js';
import { iso } from '../../core/format.js';
import { isOnline } from '../../core/levensloop.js';

S.onMine = false;   // schakelaar 'Op mijn diensten' (niet bewaard)

export const hasServices = () => SERV.size > 0;
/** Films op je kijklijst (met 'Mijn diensten' aan: alleen die op je diensten staan). */
export function watchPool() {
  const w = [...S.docs.values()].filter(d => d.watch);
  return S.onMine ? w.filter(d => onMyServices(META.get(d.id)).length) : w;
}
const nieuwsteEerst = (a, b) => (b.watchAt || b.upd || 0) - (a.watchAt || a.upd || 0);
/** De hele kijklijst, laatst toegevoegd eerst. */
export const heleKijklijst = () => [...S.docs.values()].filter(d => d.watch).sort(nieuwsteEerst);
/** Wat er nu op de pagina staat (met de schakelaar aan: alleen op je diensten). */
export const watchSorted = () => watchPool().sort(nieuwsteEerst);
export const addedOn = d => iso(new Date(d.watchAt || d.upd));
/** Streaminggegevens van alle films op de kijklijst ophalen (voor de logo's en 'Mijn diensten'). Op de achtergrond: de affiches in
 *  beeld gaan voor. Met 'Mijn diensten' aan zijn ze allemaal nodig om te weten wat er op de pagina hoort. */
export function haalOp() { if (S.tab !== 'profiel' || S.cv !== 'kijk') return; S.docs.forEach(d => { if (d.watch && !d.custom) want(d.id, true, false, false, !S.onMine) }) }
/** Met 'Mijn diensten' aan: zijn er nog films waarvan we niet weten waar ze staan? Dan is een lege pagina nog geen antwoord. → de sleutel van
 *  de tekst die er dan hoort, of '' */
export function dienstenOnbekend() {
  if (!S.onMine || !T.key || T.bad || !heleKijklijst().some(d => !d.custom && !META.get(d.id)?.full && !hasFailed(d.id))) return '';
  return isOnline() ? 'ui.laden' : 'kijklijst.dienstenOffline';
}

let lastPick = null;
/** Willekeurige film van de kijklijst, niet twee keer dezelfde achter elkaar. → id of null. */
export function pickRandom() {
  const pool = watchPool(); if (!pool.length) return null;
  let p = pool[Math.floor(Math.random() * pool.length)];
  if (pool.length > 1) while (p.id === lastPick) p = pool[Math.floor(Math.random() * pool.length)];
  lastPick = p.id; return p.id;
}
