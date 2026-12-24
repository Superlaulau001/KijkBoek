// De films die nu in Nederland in de bioscoop draaien, en de kaartjesknop op het filmscherm (flags.kaartjes).
// 'Nu in de bioscoop' = TMDB's lijst now_playing, altijd voor Nederland: hooguit één keer per dag opgehaald (met ophaaldatum: valt onder de
// 6-maandenregel, kb-t-…). De lijst staat los van de knop: wie de filmquiz wint, kiest er een film uit (features/quizprijs), ook zonder die vlag en ook
// met een andere regio in de instellingen.
// De knop is er alleen als de film nu draait in jouw regio, en linkt naar Filmladder (speeltijden in heel NL, ook veel filmhuizen); geen verdienlink.
// Andere regio's: nog geen knop (eerst een site kiezen).
// Let op (proef 11 december): Filmladder maakt zijn adressen niet altijd uit de Engelse titel + jaar (bijv. 'Ramayana',
// 'Disney's Hexed (NL)', en 'scene-2026' is daar een andere film). De linkvorm staat op één plek (SITES).
import { flags } from '../../flags.js';
import { tmdb, tmdbRegion, kanTmdb } from '../../core/tmdb/client.js';
import { tmdbCacheGet } from '../../core/tmdb/bewaar.js';
import { META } from '../../core/tmdb/meta.js';
import { cacheSet } from '../../core/cache.js';
import { appDay } from '../../core/tijd.js';

const KEY = 'kb-t-bioscoop', LAND = 'NL';   // {at, dag, r, ids, films: [{id, t, y, p}]}
const PAGINAS = 5;               // meestal 3–6 pagina's van 20 films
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

/** Wat er nu draait: [{id, t, y, p}], de bekendste eerst, of null als het er nog niet staat. Ook een lijst van gisteren telt: beter dan een leeg scherm. */
export function inBioscoop() {
  const l = tmdbCacheGet(KEY); if (!l?.films) return null;
  for (const f of l.films) if (!META.has(f.id)) META.set(f.id, { ...f, at: l.at });   // dan heeft elke film meteen een titel en een affiche
  return l.films;
}

let bezig = null;
const pagina = page => tmdb('/movie/now_playing', { region: LAND, page });
async function haal() {
  const een = await pagina(1), n = Math.min(PAGINAS, een.total_pages || 1);
  const rest = await Promise.all(Array.from({ length: n - 1 }, (_, i) => pagina(i + 2).catch(() => null)));
  const uniek = new Map([een, ...rest].flatMap(j => j?.results || []).filter(x => x.id && !x.adult).map(x => [x.id, { id: x.id, t: x.title || x.original_title || '', y: (x.release_date || '').slice(0, 4), p: x.poster_path || '' }]));
  // mist er een pagina, dan telt de lijst niet als die van vandaag: de volgende keer opnieuw
  return cacheSet(KEY, { at: Date.now(), dag: rest.every(Boolean) ? appDay() : '', r: LAND, ids: [...uniek.keys()], films: [...uniek.values()] });
}
/** De lijst van vandaag ophalen als die er nog niet is. → true als er een lijst staat, false als het niet lukte. Loopt het al, dan wacht je daarop. */
export function haalBioscoop() {
  const oud = tmdbCacheGet(KEY); if (oud?.films && oud.dag === appDay()) return Promise.resolve(true);
  if (!bezig && !kanTmdb()) return Promise.resolve(false);
  return (bezig ??= haal().catch(() => false).finally(() => { bezig = null }));
}
/** Voor de knop op het filmscherm: stil. Lukt het niet, dan is er geen knop. */
export const laadBioscoop = () => (flags.kaartjes && SITES[tmdbRegion()] ? haalBioscoop() : null);
