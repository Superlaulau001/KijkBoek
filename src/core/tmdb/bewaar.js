// De 6-maandenregel van TMDB: TMDB-gegevens (cache, kleine caches, posters, films.json) nooit langer
// dan 180 dagen bewaren. De regels staan hier op één plek; core/tmdb/meta.js, core/catalog.js, de
// service worker (posterbakken) en tools/ passen ze toe. Elk bewaard TMDB-stuk heeft een ophaaldatum `at` (ms).
// Eigen records (films, lijsten, makers) blijven staan; hun TMDB-velden worden bijgewerkt als de meta ververst.
import { cacheKeys, cacheGet, cacheRaw, cacheDel } from '../cache.js';

export const DAG = 864e5;
export const MAX_DAGEN = 180;                       // daarna weg
export const VERVERS_VAN = 120, VERVERS_TOT = 150;  // per record ergens hiertussen opnieuw ophalen
export const WAARSCHUW_DAGEN = 150;                 // films.json: npm run regels waarschuwt

/** FNV-1a: vast getal per id, om het verversmoment te spreiden. */
function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) } return h >>> 0 }

/** Na hoeveel ms het TMDB-stuk met deze id ververst moet worden: vast per id, tussen 120 en 150 dagen. */
export const verversNa = id => (VERVERS_VAN + hash(id) % (VERVERS_TOT - VERVERS_VAN + 1)) * DAG;

const datum = x => (x && Number.isFinite(x.at) && x.at > 0 ? x.at : 0);
/** Te oud om te bewaren, of zonder ophaaldatum? */
export const verlopen = (x, nu = Date.now()) => !datum(x) || nu - datum(x) > MAX_DAGEN * DAG;
/** Tijd om opnieuw op te halen? (geen datum = ja) */
export const moetVerversen = (x, id, nu = Date.now()) => !datum(x) || nu - datum(x) > verversNa(id);

// Kleine TMDB-caches in localStorage beginnen met dit voorvoegsel en hebben de vorm {at, …}.
export const TMDB_PREFIX = 'kb-t-';
// Oude sleutels van vóór stap 8 (zonder datum): worden één keer verwijderd.
export const OUDE_SLEUTELS = ['kb-home-cinema', 'kb-home-new', 'kb-home-soon', 'kb-home-season', 'kb-provlist', 'kb-provlist-NL', 'kb-provlist-US', 'kb-resolve'];

/** TMDB-cache uit localStorage lezen: null als hij ontbreekt of verlopen is. */
export const tmdbCacheGet = (key, nu = Date.now()) => { const v = cacheGet(key, null); return verlopen(v, nu) ? null : v };

/** Verlopen kleine TMDB-caches en de oude sleutels weghalen. Raakt geen andere sleutels. Geeft de verwijderde sleutels. */
export function ruimSleutelsOp(nu = Date.now()) {
  const weg = [...OUDE_SLEUTELS.filter(k => cacheRaw(k) !== null), ...cacheKeys(TMDB_PREFIX).filter(k => verlopen(cacheGet(k, null), nu))];
  weg.forEach(cacheDel);
  return weg;
}

/** Leeftijd van films.json in dagen; datum ('YYYY-MM-DD') staat in het bestand zelf (tools/filmlijst.mjs). Zonder datum: Infinity. */
export const catalogusDagen = (datum, nu = Date.now()) => { const t = Date.parse(datum); return Number.isFinite(t) ? Math.floor((nu - t) / DAG) : Infinity };
/** Is films.json te oud (of zonder datum) om te gebruiken? */
export const catalogusVerlopen = (datum, nu = Date.now()) => catalogusDagen(datum, nu) >= MAX_DAGEN;
