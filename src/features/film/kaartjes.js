// Kaartjesknop (flags.kaartjes): op het filmscherm, alleen als de film nu in de bioscoop draait in jouw regio.
// 'Nu in de bioscoop' = TMDB's lijst now_playing voor je regio: hooguit één keer per dag opgehaald (alleen de nummers,
// met ophaaldatum: valt onder de 6-maandenregel, kb-t-…). De knop linkt naar Filmladder (speeltijden in heel NL, ook
// veel filmhuizen); geen verdienlink. Andere regio's: nog geen knop (eerst een site kiezen).
// Let op (proef 11 december): Filmladder maakt zijn adressen niet altijd uit de Engelse titel + jaar (bijv. 'Ramayana',
// 'Disney's Hexed (NL)', en 'scene-2026' is daar een andere film). De linkvorm staat op één plek (SITES).
import { flags } from '../../flags.js';
import { tmdb, tmdbRegion, T } from '../../core/tmdb/client.js';
import { tmdbCacheGet } from '../../core/tmdb/bewaar.js';
import { cacheSet } from '../../core/cache.js';
import { appDay } from '../../core/tijd.js';

const KEY = 'kb-t-bioscoop';     // {at, dag, r, ids}
const PAGINAS = 5;               // NL: meestal 3–6 pagina's van 20 films
const SITES = { NL: (t, y) => `https://www.filmladder.nl/film/${slug(t)}-${y}` };

/** Titel → adresdeel zoals Filmladder het maakt: 'Dune: Part Three' → 'dune-part-three'. */
export const slug = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Link naar de speeltijden, of null. lijst = de opgehaalde stand ({r, ids}); film = {id, t, y} (Engelse titel, jaar). */
export function kaartjesVoor(film, lijst, regio) {
  const site = SITES[regio];
  if (!site || !film || !film.t || !/^\d{4}$/.test(String(film.y)) || !lijst || lijst.r !== regio) return null;
  return lijst.ids.includes(film.id) ? site(film.t, film.y) : null;
}

/** Voor het filmscherm: de link of null (zonder vlag, offline zonder lijst of niet in de bioscoop: null). */
export const kaartjesLink = film => flags.kaartjes ? kaartjesVoor(film, tmdbCacheGet(KEY), tmdbRegion()) : null;

let bezig = null;
/** De lijst ophalen als hij nog niet van vandaag (en deze regio) is. Stil: lukt het niet, dan geen knop. */
export function laadBioscoop() {
  if (!flags.kaartjes || !T.key || bezig || !SITES[tmdbRegion()]) return bezig;
  const r = tmdbRegion(), oud = tmdbCacheGet(KEY);
  if (oud && oud.dag === appDay() && oud.r === r) return null;
  bezig = (async () => {
    const een = await tmdb('/movie/now_playing', { region: r, page: 1 });
    const n = Math.min(PAGINAS, een.total_pages || 1);
    const rest = await Promise.all(Array.from({ length: n - 1 }, (_, i) => tmdb('/movie/now_playing', { region: r, page: i + 2 }).catch(() => ({ results: [] }))));
    const ids = [...new Set([een, ...rest].flatMap(j => (j.results || []).map(x => x.id)))];
    cacheSet(KEY, { at: Date.now(), dag: appDay(), r, ids });
  })().catch(() => {}).finally(() => { bezig = null });
  return bezig;
}
