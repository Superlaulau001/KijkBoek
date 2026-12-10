// Noodknop tmdbUit (TMDB-voorwaarden §1.D): stopt TMDB onze toegang, dan moet alle TMDB-inhoud weg, zonder app-update.
// Aan te zetten in app_vlaggen (migratie 3; de server wist dan ook tmdb_cache). De app hoort het via core/opafstand.js
// of via een 503 'tmdb-uit' van de Edge Function (client.js), en wist dan op dit toestel:
// de kleine TMDB-caches (kb-t-…), store.tmdbCache, META, posters en films.json. Eigen films en cijfers blijven.
// Daarna doet de app niets meer met TMDB (T.key leeg, tmdb() weigert) tot de vlag weer uit staat (volgende start).
import { flags } from '../../flags.js';
import { store } from '../store/index.js';
import { cacheKeys, cacheRaw, cacheDel } from '../cache.js';
import { onthoudVlag } from '../opafstand.js';
import { wisCatalogus } from '../catalog.js';
import { TMDB_PREFIX, OUDE_SLEUTELS } from './bewaar.js';
import { META } from './meta.js';
import { T } from './client.js';

let bezig = null;
/** Alles van TMDB op dit toestel weghalen. Mag vaker: daarna is er gewoon niets meer. */
export function wisTmdbGegevens(g = globalThis) {
  flags.tmdbUit = true; T.key = '';
  onthoudVlag('tmdbUit', true);
  return bezig || (bezig = (async () => {
    [...OUDE_SLEUTELS.filter(k => cacheRaw(k) !== null), ...cacheKeys(TMDB_PREFIX)].forEach(cacheDel);
    META.clear();
    try { await store.tmdbCache.remove((await store.tmdbCache.all()).map(m => m.id)) } catch (e) { console.warn('TMDB-cache wissen mislukt:', e) }
    try { if (g.caches) for (const k of await g.caches.keys()) if (k.startsWith('kijkboek-posters')) await g.caches.delete(k) } catch (e) {}
    await wisCatalogus();
  })().finally(() => { bezig = null }));
}
