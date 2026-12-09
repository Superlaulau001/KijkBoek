// Naam → TMDB-id (trefwoord, bedrijf, collectie, persoon), onthouden op dit toestel.
import { tmdb } from './client.js';
import { cacheSet } from '../cache.js';
import { tmdbCacheGet, TMDB_PREFIX } from './bewaar.js';

// {at, ids}: at = ophaaldatum van de oudste id; na 180 dagen gaat alles weg (6-maandenregel)
const KEY = TMDB_PREFIX + 'resolve';
const RES = tmdbCacheGet(KEY) || { at: 0, ids: {} };
/** resolveId('keyword', 'christmas') → id of null. */
export async function resolveId(type, q) {
  const k = type + ':' + q.toLowerCase(); if (RES.ids[k]) return RES.ids[k];
  const j = await tmdb('/search/' + type, { query: q }); const r = j.results || [];
  const hit = r.find(x => (x.name || '').toLowerCase() === q.toLowerCase()) || r[0];
  if (!hit) return null; RES.ids[k] = hit.id; RES.at = RES.at || Date.now(); cacheSet(KEY, RES); return hit.id;
}
