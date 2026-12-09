// Naam → TMDB-id (trefwoord, bedrijf, collectie, persoon), onthouden op dit toestel.
import { tmdb } from './client.js';
import { cacheGet, cacheSet } from '../cache.js';

const RES = cacheGet('kb-resolve', {}) || {};
/** resolveId('keyword', 'christmas') → id of null. */
export async function resolveId(type, q) {
  const k = type + ':' + q.toLowerCase(); if (RES[k]) return RES[k];
  const j = await tmdb('/search/' + type, { query: q }); const r = j.results || [];
  const hit = r.find(x => (x.name || '').toLowerCase() === q.toLowerCase()) || r[0];
  if (!hit) return null; RES[k] = hit.id; cacheSet('kb-resolve', RES); return hit.id;
}
