// Start (tab 'zoek') en 'Voor jou vandaag' op Ontdek (planken.js): films van TMDB, één keer per week ververst.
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
import { kiesPopulair, hoeveel, voegToe, opDatum, RIJ } from './kies.js';

// TMDB-lijsten van de week: kb-t-* met ophaaldatum `at` (6-maandenregel, core/tmdb/bewaar.js)
const HKEY = { populair: 'kb-t-home-populair', cinema: 'kb-t-home-cinema', fresh: 'kb-t-home-new', soon: 'kb-t-home-soon', season: 'kb-t-home-season' };
const HOME = { busy: {} }; for (const k in HKEY) HOME[k] = tmdbCacheGet(HKEY[k]);
const opgehaald = () => { for (const id of ['zoek', 'ontdek']) if (S.tab === id) buildTab(id); else built[id] = -1 };
const kaart = r => { const m = metaOf(r); return { id: m.id, t: m.t, y: m.y, p: m.p } };
const seen = id => { const d = docOf(id); return !!(d && d.logs.length) };

export const tmdbOn = () => !!T.key;
export const hasServices = () => SERV.size > 0;

// 'upcoming' kijkt maar een paar weken vooruit; na die pagina's gaat 'binnenkort' verder met alles wat later in de bioscoop komt
const SOON = 2;
/** Tot welke pagina een plank door kan, na antwoord j. */
const laatstePagina = (kind, j) => (kind === 'soon' ? SOON : 0) + (j.total_pages || 1);
/** Eén pagina van TMDB voor een plank. */
function vraag(kind, page) {
  if (kind === 'populair') return tmdb('/trending/movie/week');
  if (kind === 'cinema') return tmdb('/movie/now_playing', { region: tmdbRegion(), page });
  if (kind === 'soon') return page <= SOON ? tmdb('/movie/upcoming', { region: tmdbRegion(), page })
    : tmdb('/discover/movie', { include_adult: 'false', region: tmdbRegion(), 'release_date.gte': today(), with_release_type: '2|3', sort_by: 'popularity.desc', page: page - SOON });
  return tmdb('/discover/movie', { include_adult: 'false', watch_region: tmdbRegion(), with_watch_providers: [...SERV].join('|'), with_watch_monetization_types: 'flatrate|free|ads', sort_by: 'popularity.desc', 'primary_release_date.gte': iso(new Date(Date.now() - 365 * 864e5)), 'vote_count.gte': '30', ...(page > 1 ? { page } : {}) });
}
/** De films uit die pagina's: alleen met affiche, en bij 'soon' alleen wat nog moet uitkomen, op datum. */
function films(kind, js) {
  let r = js.flatMap(j => j.results || []).filter(x => x.poster_path);
  if (kind === 'soon') { const td = today(); r = r.filter(x => x.release_date > td).sort((x, y) => x.release_date.localeCompare(y.release_date)) }
  return voegToe([], r.map(x => ({ ...kaart(x), d: kind === 'soon' ? x.release_date : undefined })));
}

/** Plank ophalen: 'populair' (deze week, zonder cijfers van anderen), 'cinema' (nu in de bioscoop), 'soon' (binnenkort), 'fresh' (nieuw op je diensten). */
export async function homeFetch(kind) {
  if (!T.key || T.bad || !navigator.onLine || HOME.busy[kind]) return;
  const sk = [...SERV].sort().join(','), c = HOME[kind];
  if (kind === 'fresh' && !SERV.size) return;
  if (c && appWeek(c.at) === appWeek(Date.now()) && (kind !== 'fresh' || c.k === sk) && (c.r || 'NL') === tmdbRegion()) return;   // andere regio: opnieuw   // één keer per week: vernieuwen vanaf maandag 00:00 (NL)
  HOME.busy[kind] = true;
  try {
    // binnenkort: twee pagina's tegelijk (via de server in één aanroep), want er valt veel af; pagina 2 mag mislukken
    const js = await Promise.all(kind === 'soon' ? [vraag(kind, 1), vraag(kind, 2).catch(() => ({}))] : [vraag(kind, 1)]);
    HOME[kind] = { at: Date.now(), k: sk, r: tmdbRegion(), pag: js.length, pags: kind === 'soon' ? SOON + 1 : laatstePagina(kind, js[0]), items: films(kind, js) }; cacheSet(HKEY[kind], HOME[kind]); opgehaald();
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
/** Wat Start nodig heeft (seasonFetch is voor 'Voor jou vandaag' op Ontdek). */
export function fetchStart() { homeFetch('populair'); homeFetch('fresh'); homeFetch('cinema'); homeFetch('soon') }

/** De films op Start: 11 populaire en wat je laatst zag (zonder TMDB 6). Wat vooraan bij 'Laatst gezien' staat, staat niet ook bovenaan. */
export function startFilms() {
  const laatst = recentFilms(T.key ? toon('laatst') : 6);
  return { laatst, populair: kiesPopulair(T.key && HOME.populair?.items || [], laatst.slice(0, RIJ.eerst.laatst)) };
}

/* Aan het einde van een rij verder vegen: er komt een portie films bij, hooguit RIJ.keer keer. Daarna is de rij op, tot Start
   opnieuw begint (app opnieuw geopend, of langer dan 2 minuten op een andere tab). */
let keer = {}, bezigMeer = {}, omdat = null;   // omdat: {id, pag, pags, items}, extra aanraders bij de film van vandaag
const toon = soort => hoeveel(soort, keer[soort]);
export const beginOpnieuw = () => { keer = {} };
/** Alles wat er nu voor een rij klaarstaat, ook wat nog niet te zien is. */
const klaar = soort => soort === 'laatst' ? recentFilms(Infinity) : soort === 'omdat' ? because(Infinity)?.recs || [] : plankFilms(soort);
/** Eén pagina erbij halen. → false als er niets meer is. */
async function haalMeer(soort) {
  if (soort === 'laatst' || !T.key || T.bad || !navigator.onLine) return false;
  if (soort === 'omdat') {
    const b = because(); if (!b) return false;
    const o = omdat?.id === b.d.id ? omdat : { id: b.d.id, pag: 0, pags: 1, items: [] };
    if (o.pag >= o.pags) return false;
    const j = await tmdb(`/movie/${o.id}/recommendations`, { page: o.pag + 1 });
    omdat = { id: o.id, pag: o.pag + 1, pags: j.total_pages || 1, items: voegToe(o.items, (j.results || []).filter(r => r.poster_path && !r.adult).map(kaart)) };
    return true;
  }
  const c = HOME[soort], pag = c?.pag || (soort === 'soon' ? SOON : 1); if (!c || pag >= (c.pags ?? pag + 1)) return false;   // pags ontbreekt: bewaard vóór versie 11.7
  const j = await vraag(soort, pag + 1); if (HOME[soort] !== c) return false;               // intussen ververst
  let items = voegToe(c.items, films(soort, [j])); if (soort === 'soon') items = opDatum(items, shelfItems('soon').at(-1)?.id);
  HOME[soort] = { ...c, pag: pag + 1, pags: laatstePagina(soort, j), items }; cacheSet(HKEY[soort], HOME[soort]);
  return true;
}
/** Je bent aan het einde van een rij: laat de volgende films zien. */
export async function meerFilms(soort) {
  if (!RIJ.eerst[soort] || bezigMeer[soort] || (keer[soort] || 0) >= RIJ.keer) return;
  bezigMeer[soort] = true; let rust = 0;
  try {
    const nodig = hoeveel(soort, (keer[soort] || 0) + 1);
    for (let i = 0; i < 2 && klaar(soort).length < nodig; i++) if (!await haalMeer(soort)) break;   // al gezien telt niet mee, dus soms twee pagina's
  } catch (e) { rust = 3000; if (e.auth) keyBad() }
  if (klaar(soort).length > toon(soort)) { keer[soort] = (keer[soort] || 0) + 1; if (S.tab === 'zoek') buildTab('zoek'); else built.zoek = -1 }
  setTimeout(() => { bezigMeer[soort] = false }, rust);   // mislukt: even wachten voor de volgende poging
}

/** Films op een plank die je nog niet hebt gezien (en bij 'soon' nog niet uit zijn). */
export const shelfItems = kind => plankFilms(kind).slice(0, toon(kind)).map(bekend);
function plankFilms(kind) {
  const c = HOME[kind]; if (!T.key || !c || !c.items) return [];
  const td = today(); return c.items.filter(x => !seen(x.id) && !(kind === 'soon' && x.d && x.d <= td));
}
/** Titel en affiche alvast onthouden, zodat het filmscherm meteen iets laat zien. */
function bekend(x) { if (!META.has(x.id)) META.set(x.id, { id: x.id, t: x.t, ot: '', y: x.y, p: x.p }); return x }
/** Seizoensfilms van deze week: {k, items} of null. */
export const seasonItems = () => HOME.season;
/** Bioscoopdatum uit 'Binnenkort in de bioscoop' (voor het filmscherm). */
export function soonDateOf(id) { const c = HOME.soon, x = c && c.items && c.items.find(x => String(x.id) === String(id)); return x && x.d || '' }

/** 'Omdat je ... hoog gaf': elke dag een andere film met 4,5 ster of hoger, met aanraders die je nog niet zag. → {d, m, recs} of null. */
export function because(max = toon('omdat')) {
  if (!T.key) return null;
  const cand = shuffle([...S.docs.values()].filter(d => !d.custom && (d.rating || 0) >= 85 && d.logs.length).sort((a, b) => String(a.id).localeCompare(String(b.id))), dayRng('omdat-' + appDay()));
  for (const d of cand) {
    const m = META.get(d.id);
    if (!m || !m.full || !m.rec) { if (hasFailed(d.id) || !navigator.onLine) continue; want(d.id, true, true); return null }   // gegevens van de film van vandaag nog laden
    const recs = m.rec.map(id => META.get(id)).filter(r => r && !seen(r.id));
    if (recs.length < 3) continue;   // te weinig aanraders: volgende film van vandaag
    const extra = omdat?.id === d.id ? omdat.items.filter(x => !seen(x.id)).map(bekend) : [];
    return { d, m, recs: voegToe(recs, extra).slice(0, max) };
  }
  return null;
}

/** Laatst gezien, nieuwste eerst. */
export const recentFilms = n => [...S.docs.values()].filter(d => d.logs.length).sort((a, b) => lastDate(b).localeCompare(lastDate(a)) || (b.upd || 0) - (a.upd || 0)).slice(0, n);
