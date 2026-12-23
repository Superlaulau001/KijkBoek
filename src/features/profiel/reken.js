// Profiel: het rekenwerk, puur (geen scherm, geen opslag). Krijgt een lijst filmrecords ({id, t, rating, watch, logs})
// mee: je eigen films (logic.js) of die van een ander (fase 2, S3: features/vrienden/profielvan-logic.js). Zo betekenen
// de getallen op elk profiel precies hetzelfde.
import { lastDate, byDate } from '../../core/films.js';
import { mean } from '../../core/format.js';

/** Alle kijkbeurten van deze films, op datum. */
export const logsVan = docs => { const a = []; docs.forEach(d => d.logs.forEach(l => a.push(l))); return a.sort(byDate) };

/** Tegels: aantal gezien (films met een kijkbeurt), gemiddeld cijfer, kijkbeurten dit jaar, kijklijst. Een gemiddelde wordt hier niet
 *  afgerond: dat doet fmtR bij het tonen. Twee keer afronden gaf bij één op de vier mensen 0,1 ster te veel. */
export function statsVan(docs, nu = new Date()) {
  const seen = docs.filter(d => d.logs.length), rated = seen.filter(d => d.rating);
  const y = String(nu.getFullYear());
  return {
    seen: seen.length, avg: mean(rated.map(d => d.rating)),
    year: y, inYear: logsVan(docs).filter(l => (l.d || '').startsWith(y)).length, watch: docs.filter(d => d.watch).length
  };
}

// Eén Collator voor alle vergelijkingen: veel sneller dan localeCompare(…, 'nl') per vergelijking (duizenden films).
const opTitel = new Intl.Collator('nl').compare;
const sorters = {
  cijfer: (a, b) => (b.rating || 0) - (a.rating || 0) || opTitel(a.t || '', b.t || ''),
  titel: (a, b) => opTitel(a.t || '', b.t || '')
};
/** Gekeken films in een sortering: cijfer | datum | titel. Op datum: de laatste kijkdatum één keer per film uitrekenen. */
export function gesorteerd(docs, sort) {
  const l = docs.filter(d => d.logs.length);
  if (sort !== 'datum') return l.sort(sorters[sort] || sorters.cijfer);
  const ld = new Map(l.map(d => [d, lastDate(d)]));
  return l.sort((a, b) => { const x = ld.get(a), y = ld.get(b); return (x < y ? 1 : x > y ? -1 : 0) || (b.rating || 0) - (a.rating || 0) });
}

/** Jaren met kijkbeurten, nieuwste eerst: [{y, n}] */
export function jarenVan(docs) {
  const L = logsVan(docs), ys = [...new Set(L.map(l => (l.d || '').slice(0, 4)).filter(Boolean))].sort().reverse();
  return ys.map(y => ({ y, n: L.filter(l => (l.d || '').startsWith(y)).length }));
}

/** Hoe iemand sterren geeft. Elk cijfer afgerond op een halve ster (1 tot 10): {n, aantal: [10 getallen], top: [index van de twee
 *  hoogste], avg}. top staat op volgorde van laag naar hoog en slaat lege staafjes over. */
export function verdeling(docs) {
  const rs = docs.filter(d => d.logs.length && d.rating).map(d => d.rating), aantal = Array(10).fill(0);
  for (const r of rs) aantal[Math.min(10, Math.max(1, Math.round(r / 10))) - 1]++;
  const top = aantal.map((n, i) => ({ n, i })).filter(x => x.n).sort((a, b) => b.n - a.n || b.i - a.i).slice(0, 2).map(x => x.i).sort((a, b) => a - b);
  return { n: rs.length, aantal, top, avg: mean(rs) };
}
