// De filmlijst (films.json): ~120.000 bekende films (TMDB-id + titel, ±3,9 MB) om offline op titel te zoeken.
// Niet bij elke start meteen: ensureCatalog() laadt hem één keer, op een rustig moment na het eerste scherm
// (main.js) of meteen als Zoeken of de import hem nodig heeft. De service worker bewaart hem, dus ook offline.
// Het bestand is {datum, bron, films: [[id, titel]]} en wordt elke maand vanzelf ververst (tools/filmlijst.mjs,
// GitHub Actions). 6-maandenregel: is het ouder dan 180 dagen (of zonder datum), dan gebruikt de app het
// niet, haalt het uit de offline-opslag, en zoeken gaat alleen nog online via TMDB.
import { flags } from '../flags.js';
import { norm } from './format.js';
import { store } from './store/index.js';
import { catalogusVerlopen } from './tmdb/bewaar.js';
import { adem } from './rust.js';

/** state: 'laden' (nog niet klaar, ook als het laden nog niet begon) | 'ok' | 'fout' | 'verlopen' | 'uit' (flags.filmlijst uit: alleen je eigen films) */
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

const BROK = 15000;   // titels per keer voorbewerken; daartussen mag de browser tikken en tekenen

/** Filmlijst ophalen en voorbewerken. Gebruik in de app ensureCatalog (één keer per start); dit is voor tests. */
export async function loadCatalog(nu = Date.now()) {
  if (!flags.filmlijst) { catalog.state = 'uit'; listeners.forEach(f => f(catalog.state)); return }   // zoeken via de server (deel C)
  if (flags.tmdbUit) { catalog.state = 'verlopen'; listeners.forEach(f => f(catalog.state)); return }   // noodknop
  try {
    const r = await fetch('films.json'); if (!r.ok) throw 0;
    const j = await r.json();
    if (catalogusVerlopen(j && j.datum, nu)) { catalog.state = 'verlopen'; ruimCatalogusOp(); listeners.forEach(f => f(catalog.state)); return }
    const rij = Array.isArray(j.films) ? j.films : [], films = [], N = [], C = [], byId = new Map();
    for (let i = 0; i < rij.length; i += BROK) {
      if (i) await adem();
      for (const x of rij.slice(i, i + BROK)) { const f = { id: x[0], t: x[1] }, n = norm(f.t); films.push(f); N.push(n); C.push(n.replace(/ /g, '')); byId.set(f.id, f) }
    }
    // pas als alles klaar is in één keer zichtbaar maken, zodat zoeken nooit een halve lijst ziet
    Object.assign(catalog, { films, N, C, byId, state: 'ok' });
  } catch (e) { catalog.state = 'fout' }
  listeners.forEach(f => f(catalog.state));
}

/** Noodknop tmdbUit (core/tmdb/noodknop.js): de filmlijst uit het geheugen en uit de offline-opslag. */
export async function wisCatalogus() {
  Object.assign(catalog, { films: [], N: [], C: [], byId: new Map(), state: 'verlopen' });
  await ruimCatalogusOp();
  listeners.forEach(f => f(catalog.state));
}

let laden = null;
/** Filmlijst laden als dat nog niet gebeurde (één keer per start). Geeft een belofte die klaar is als hij er is. */
export function ensureCatalog(nu = Date.now()) { return laden || (laden = loadCatalog(nu)) }

/** Wacht tot de filmlijst klaar is met laden (en begin met laden als dat nog niet gebeurde). */
export function catalogReady() {
  if (catalog.state !== 'laden') return Promise.resolve(catalog.state);
  // eerst luisteren, dan laden: zonder filmlijst (of met de noodknop) is laden meteen klaar, nog in deze aanroep
  return new Promise(res => { const stop = onCatalogLoaded(s => { stop(); res(s) }); ensureCatalog() });
}

/** Film-id op exacte (genormaliseerde) titel, of null. */
export function idByTitle(name) { const i = catalog.N.indexOf(norm(name)); return i >= 0 ? catalog.films[i].id : null; }

/** Zoeken op titel: eerst je eigen films, dan de filmlijst. Beste treffers eerst. */
export function search(q) {
  const nq = norm(q); if (!nq) return [];
  const words = nq.split(' '), cq = nq.replace(/ /g, '');
  const hits = [];
  const tier = (n, c) => n === nq || c === cq ? 0 : n.startsWith(nq) || c.startsWith(cq) ? 1 : (' ' + n).includes(' ' + words[0]) ? 2 : 3;
  // je eigen films (onder hun eigen naam) tellen gewoon mee, zonder voorrang: ze staan op hun plek in de filmlijst (populair
  // eerst); een eigen film die niet in de filmlijst staat, komt achteraan bij even goede treffers
  const mine = new Map();
  for (const d of store.films.all()) {
    const n = norm(d.t), c = n.replace(/ /g, '');
    if (words.every(w => n.includes(w)) || c.includes(cq)) { const h = { f: { id: d.id, t: d.t, custom: !!d.custom }, k: tier(n, c), i: Infinity }; mine.set(d.id, h); hits.push(h) }
  }
  const { N, C, films } = catalog;
  for (let i = 0; i < N.length; i++) {
    const n = N[i], eigen = mine.get(films[i].id);
    if (eigen) { eigen.i = i; continue }
    if ((words.every(w => n.includes(w)) || (cq.length > 3 && C[i].includes(cq)))) { hits.push({ f: films[i], k: tier(n, C[i]), i }); if (hits.length >= 3000) break }
  }
  hits.sort((a, b) => a.k - b.k || a.i - b.i);
  return hits.map(h => h.f);
}
