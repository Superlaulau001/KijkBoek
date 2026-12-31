// Zoeken op titel in je eigen films (gekeken, kijklijst, eigen films): meteen en ook zonder internet.
// Films van TMDB zoekt features/zoeken/titels.js via de server; de resultaten vullen we aan met je eigen films die
// TMDB niet gaf (bijv. een eigen film, of als je offline bent). Tot deel C3 (11 december) zocht dit ook in films.json.
import { norm } from './format.js';
import { store } from './store/index.js';
import { META } from './tmdb/meta.js';

/** Zoveel films die je zelf toevoegde staan hooguit boven wat TMDB vond: die kan TMDB nooit geven. */
export const VOORAAN = 3;
/** Een titel met een jaartal erachter: 'dune 2021', 'dune (2021)'. → [alles, titel, jaar] */
export const METJAAR = /^(.+?)[\s,]+\(?((?:19|20)\d\d)\)?$/;

// Elke titel klaargemaakt om in te zoeken ([met spaties, zonder]): dat is het meeste werk, en bij elke letter die je typt is het
// voor alle films hetzelfde. Op titel, dus een nieuwe titel is vanzelf een nieuwe.
const klaar = new Map();
function zoektitel(t) {
  let k = klaar.get(t);
  if (!k) { if (klaar.size >= 20000) klaar.clear(); const n = norm(t); klaar.set(t, k = [n, n.replace(/ /g, '')]) }
  return k;
}

/** Je eigen films die bij q passen ({id, t, custom}): precies de titel eerst, dan 'begint met', dan woord, dan de rest. Past er niets en staat er een
 *  jaartal achter, dan de titel in dat jaar. Een film waarvan we het jaar niet weten doet dan ook mee. docs = in welke films, titel = hoe ze op je scherm heten. */
export function search(q, docs = store.films.all(), titel = d => d.t || META.get(d.id)?.t) {
  const r = zoek(q, docs, titel), m = r.length ? null : METJAAR.exec(String(q || '').trim()); if (!m) return r;
  return zoek(m[1], docs, titel).filter(f => { const y = f.custom ? '' : META.get(f.id)?.y; return !y || String(y) === m[2] });
}
function zoek(q, docs, titel) {
  const nq = norm(q); if (!nq) return [];
  const words = nq.split(' '), cq = nq.replace(/ /g, '');
  const tier = (n, c) => n === nq || c === cq ? 0 : n.startsWith(nq) || c.startsWith(cq) ? 1 : (' ' + n).includes(' ' + words[0]) ? 2 : 3;
  const hits = [];
  for (const d of docs) {
    const t = titel(d) || '', [n, c] = zoektitel(t);
    if (words.every(w => n.includes(w)) || c.includes(cq)) hits.push({ f: { id: d.id, t, custom: !!d.custom }, k: tier(n, c) });
  }
  return hits.sort((a, b) => a.k - b.k).map(h => h.f);   // sort is stabiel: bij gelijke stand de volgorde van je films
}
