// De filmlijst (films.json): ~80.000 bekende films (TMDB-id + titel) om offline op titel te zoeken.
// Wordt bij opstart één keer geladen; daarna werkt zoeken zonder internet.
// Het bestand is {datum, bron, films: [[id, titel]]} en wordt elke maand vanzelf ververst (tools/filmlijst.mjs,
// GitHub Actions). 6-maandenregel: is het ouder dan 180 dagen (of zonder datum), dan gebruikt de app het
// niet, haalt het uit de offline-opslag, en zoeken gaat alleen nog online via TMDB.
import { norm } from './format.js';
import { store } from './store/index.js';
import { catalogusVerlopen } from './tmdb/bewaar.js';

/** state: 'laden' | 'ok' | 'fout' | 'verlopen' */
export const catalog = { films: [], N: [], C: [], byId: new Map(), state: 'laden' };
const listeners = new Set();

/** Seintje als de filmlijst klaar is (of niet kon laden). */
export const onCatalogLoaded = fn => { listeners.add(fn); return () => listeners.delete(fn); };

/** films.json uit de caches van de service worker halen (als hij verlopen is). */
async function ruimCatalogusOp() {
  try {
    if (!globalThis.caches) return;
    const url = new URL('films.json', location.href).href;
    for (const k of await caches.keys()) if (k.startsWith('kijkboek-')) await (await caches.open(k)).delete(url, { ignoreSearch: true });
  } catch (e) {}
}

export async function loadCatalog(nu = Date.now()) {
  try {
    const r = await fetch('films.json'); if (!r.ok) throw 0;
    const j = await r.json();
    if (catalogusVerlopen(j && j.datum, nu)) { catalog.state = 'verlopen'; ruimCatalogusOp(); listeners.forEach(f => f(catalog.state)); return }
    catalog.films = (Array.isArray(j.films) ? j.films : []).map(x => ({ id: x[0], t: x[1] }));
    catalog.N = catalog.films.map(f => norm(f.t)); catalog.C = catalog.N.map(n => n.replace(/ /g, ''));
    catalog.films.forEach(f => catalog.byId.set(f.id, f));
    catalog.state = 'ok';
  } catch (e) { catalog.state = 'fout' }
  listeners.forEach(f => f(catalog.state));
}

/** Wacht tot de filmlijst klaar is met laden. */
export function catalogReady() {
  if (catalog.state !== 'laden') return Promise.resolve(catalog.state);
  return new Promise(res => { const stop = onCatalogLoaded(s => { stop(); res(s) }) });
}

/** Film-id op exacte (genormaliseerde) titel, of null. */
export function idByTitle(name) { const i = catalog.N.indexOf(norm(name)); return i >= 0 ? catalog.films[i].id : null; }

/** Zoeken op titel: eerst je eigen films, dan de filmlijst. Beste treffers eerst. */
export function search(q) {
  const nq = norm(q); if (!nq) return [];
  const words = nq.split(' '), cq = nq.replace(/ /g, '');
  const hits = [];
  const tier = (n, c) => n === nq || c === cq ? 0 : n.startsWith(nq) || c.startsWith(cq) ? 1 : (' ' + n).includes(' ' + words[0]) ? 2 : 3;
  const mine = new Set();
  for (const d of store.films.all()) {
    const n = norm(d.t), c = n.replace(/ /g, '');   // je eigen films, onder hun eigen naam
    if (words.every(w => n.includes(w)) || c.includes(cq)) { mine.add(d.id); hits.push({ f: { id: d.id, t: d.t, custom: !!d.custom }, k: tier(n, c) - 4, i: -1 }) }
  }
  const { N, C, films } = catalog;
  for (let i = 0; i < N.length; i++) {
    const n = N[i];
    if ((words.every(w => n.includes(w)) || (cq.length > 3 && C[i].includes(cq))) && !mine.has(films[i].id)) { hits.push({ f: films[i], k: tier(n, C[i]), i }); if (hits.length >= 3000) break }
  }
  hits.sort((a, b) => a.k - b.k || a.i - b.i);
  return hits.map(h => h.f);
}
