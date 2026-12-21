// Start (tab 'zoek') en de planken op Ontdek (planken.js): films van TMDB, één keer per week ververst.
import { S, built, buildTab } from '../../core/shell.js';
import { T, tmdb, tmdbRegion } from '../../core/tmdb/client.js';
import { META, want, keyBad, hasFailed } from '../../core/tmdb/meta.js';
import { metaOf } from '../../core/tmdb/map.js';
import { resolveId } from '../../core/tmdb/resolve.js';
import { cacheSet } from '../../core/cache.js';
import { tmdbCacheGet } from '../../core/tmdb/bewaar.js';
import { SERV } from '../../core/diensten.js';
import { docOf, lastDate } from '../../core/films.js';
import { today, iso } from '../../core/format.js';
import { appDay, appWeek, dayRng, shuffle } from '../../core/tijd.js';
import { seasonNow, seasonQuery } from '../../core/seizoenen.js';
import { kiesPopulair } from './kies.js';

// TMDB-lijsten van de week: kb-t-* met ophaaldatum `at` (6-maandenregel, core/tmdb/bewaar.js)
const HKEY = { populair: 'kb-t-home-populair', cinema: 'kb-t-home-cinema', fresh: 'kb-t-home-new', soon: 'kb-t-home-soon', season: 'kb-t-home-season' };
const HOME = { busy: {} }; for (const k in HKEY) HOME[k] = tmdbCacheGet(HKEY[k]);
const opgehaald = () => { for (const id of ['zoek', 'ontdek']) if (S.tab === id) buildTab(id); else built[id] = -1 };
const kaart = r => { const m = metaOf(r); return { id: m.id, t: m.t, y: m.y, p: m.p } };
const seen = id => { const d = docOf(id); return !!(d && d.logs.length) };

export const tmdbOn = () => !!T.key;
export const hasServices = () => SERV.size > 0;

/** Plank ophalen: 'populair' (deze week, zonder cijfers van anderen), 'cinema' (nu in de bioscoop), 'soon' (binnenkort), 'fresh' (nieuw op je diensten). */
export async function homeFetch(kind) {
  if (!T.key || T.bad || !navigator.onLine || HOME.busy[kind]) return;
  const sk = [...SERV].sort().join(','), c = HOME[kind];
  if (kind === 'fresh' && !SERV.size) return;
  if (c && appWeek(c.at) === appWeek(Date.now()) && (kind !== 'fresh' || c.k === sk) && (c.r || 'NL') === tmdbRegion()) return;   // andere regio: opnieuw   // één keer per week: vernieuwen vanaf maandag 00:00 (NL)
  HOME.busy[kind] = true;
  try {
    let j;
    if (kind === 'populair') j = await tmdb('/trending/movie/week');
    else if (kind === 'cinema') j = await tmdb('/movie/now_playing', { region: tmdbRegion(), page: 1 });
    else if (kind === 'soon') {
      // beide pagina's tegelijk (via de server in één aanroep); pagina 2 mag mislukken
      const [a, b] = await Promise.all([tmdb('/movie/upcoming', { region: tmdbRegion(), page: 1 }), tmdb('/movie/upcoming', { region: tmdbRegion(), page: 2 }).catch(() => ({ results: [] }))]);
      const td = today(), ids = new Set();
      j = { results: [...(a.results || []), ...(b.results || [])].filter(r => r.release_date > td && !ids.has(r.id) && ids.add(r.id)).sort((x, y) => x.release_date.localeCompare(y.release_date)) };
    } else j = await tmdb('/discover/movie', { include_adult: 'false', watch_region: tmdbRegion(), with_watch_providers: [...SERV].join('|'), with_watch_monetization_types: 'flatrate|free|ads', sort_by: 'popularity.desc', 'primary_release_date.gte': iso(new Date(Date.now() - 365 * 864e5)), 'vote_count.gte': '30' });
    const items = (j.results || []).filter(r => r.poster_path).slice(0, 20).map(r => ({ ...kaart(r), d: kind === 'soon' ? r.release_date : undefined }));
    HOME[kind] = { at: Date.now(), k: sk, r: tmdbRegion(), items }; cacheSet(HKEY[kind], HOME[kind]); opgehaald();
  } catch (e) { if (e.auth) keyBad() }
  finally { HOME.busy[kind] = false }
}
/** Films voor het seizoen (kerst, halloween…), één keer per week. */
export async function seasonFetch() {
  const sn = seasonNow(); if (!sn || !T.key || T.bad || !navigator.onLine || HOME.busy.season) return;
  const c = HOME.season; if (c && c.k === sn.k && appWeek(c.at) === appWeek(Date.now())) return;
  HOME.busy.season = true;
  try {
    const x = seasonQuery(sn.k), p = { include_adult: 'false', sort_by: 'popularity.desc', 'vote_count.gte': '150' };
    if (x.kw) { const id = await resolveId('keyword', x.kw); if (id) p.with_keywords = id }
    if (x.genres) p.with_genres = x.genres.join(',');
    const j = await tmdb('/discover/movie', p);
    HOME.season = { at: Date.now(), k: sn.k, items: (j.results || []).filter(r => r.poster_path).slice(0, 20).map(kaart) }; cacheSet(HKEY.season, HOME.season); opgehaald();
  } catch (e) { if (e.auth) keyBad() }
  finally { HOME.busy.season = false }
}
/** Wat Start nodig heeft, en wat de planken op Ontdek nodig hebben. */
export function fetchStart() { homeFetch('populair'); homeFetch('soon') }
export function fetchPlanken() { homeFetch('fresh'); homeFetch('cinema'); homeFetch('soon'); seasonFetch() }

/** De films op Start: 8 populaire, je laatste 3 en 3 die nog komen. Geen film twee keer. */
export function startFilms() {
  const laatst = recentFilms(3), straks = shelfItems('soon').slice(0, 3);
  return { laatst, straks, populair: kiesPopulair(T.key && HOME.populair?.items || [], [...laatst, ...straks]) };
}

/** Films op een plank die je nog niet hebt gezien (en bij 'soon' nog niet uit zijn). */
export function shelfItems(kind) {
  const c = HOME[kind]; if (!T.key || !c || !c.items || !c.items.length) return [];
  const td = today(), items = c.items.filter(x => !seen(x.id) && !(kind === 'soon' && x.d && x.d <= td)).slice(0, 15);
  items.forEach(x => { if (!META.has(x.id)) META.set(x.id, { id: x.id, t: x.t, ot: '', y: x.y, p: x.p }) });
  return items;
}
/** Seizoensfilms van deze week: {k, items} of null. */
export const seasonItems = () => HOME.season;
/** Bioscoopdatum uit 'Binnenkort in de bioscoop' (voor het filmscherm). */
export function soonDateOf(id) { const c = HOME.soon, x = c && c.items && c.items.find(x => String(x.id) === String(id)); return x && x.d || '' }

/** 'Omdat je ... hoog gaf': elke dag een andere film met 4,5 ster of hoger, met aanraders die je nog niet zag. → {d, m, recs} of null. */
export function because() {
  if (!T.key) return null;
  const cand = shuffle([...S.docs.values()].filter(d => !d.custom && (d.rating || 0) >= 85 && d.logs.length).sort((a, b) => String(a.id).localeCompare(String(b.id))), dayRng('omdat-' + appDay()));
  for (const d of cand) {
    const m = META.get(d.id);
    if (!m || !m.full || !m.rec) { if (hasFailed(d.id) || !navigator.onLine) continue; want(d.id, true, true); return null }   // gegevens van de film van vandaag nog laden
    const recs = m.rec.map(id => META.get(id)).filter(r => r && !seen(r.id)).slice(0, 12);
    if (recs.length < 3) continue;   // te weinig aanraders: volgende film van vandaag
    return { d, m, recs };
  }
  return null;
}

/** Laatst gezien, nieuwste eerst. */
export const recentFilms = n => [...S.docs.values()].filter(d => d.logs.length).sort((a, b) => lastDate(b).localeCompare(lastDate(a)) || (b.upd || 0) - (a.upd || 0)).slice(0, n);
