// Zoeken op titel (eigen catalogus + TMDB), bladeren op filters, zoeken binnen een filter, en 'Raad een film aan'.
import { S } from '../../core/shell.js';
import { T, tmdb, tmdbRegion } from '../../core/tmdb/client.js';
import { META, keyBad } from '../../core/tmdb/meta.js';
import { metaOf } from '../../core/tmdb/map.js';
import { catalog, search } from '../../core/catalog.js';
import { cacheRaw, cacheSetRaw } from '../../core/cache.js';
import { SERV } from '../../core/diensten.js';
import { keyOf, docOf, filmOf } from '../../core/films.js';
import { norm } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { activeChips, brQuery } from './filters.js';
import { seasonNow } from '../../core/seizoenen.js';

Object.assign(S, { q: '', limit: 50 });
export const tmdbOn = () => !!T.key;

/* --- zoeken op titel --- */
let onl = { q: '', res: [] }, onlT = 0;
/** Na het typen (350 ms): ook bij TMDB zoeken. done() als er nieuwe resultaten zijn. */
export function onlineSearch(done) {
  clearTimeout(onlT); const q = S.q.trim();
  if (!T.key || T.bad || q.length < 2 || !navigator.onLine) { onl = { q: '', res: [] }; return }
  onlT = setTimeout(async () => {
    try {
      const j = await tmdb('/search/movie', { query: q, include_adult: 'false' });
      const ms = (j.results || []).slice(0, 12).map(metaOf); ms.filter(m => !META.has(m.id)).forEach(m => META.set(m.id, m));
      if (S.q.trim() === q) { onl = { q, res: ms.map(m => m.id) }; done() }
    } catch (e) { if (e.auth) keyBad() }
  }, 350);
}
export function resetQuery() { S.q = ''; onl = { q: '', res: [] }; S.limit = 50 }
/** Status van de catalogus: 'ok' | 'laden' | 'fout' | 'verlopen' (films.json te oud: alleen online zoeken), en het aantal films. */
export const catalogInfo = () => ({ state: catalog.state, n: catalog.films.length });
/** Resultaten voor S.q: {wacht:'laden'|'fout'|'online'|'offline'} of {rows:[{f, sub}], meer}. Eerst je eigen films, dan TMDB, dan de rest. */
export function results() {
  if (catalog.state === 'verlopen') {   // geen filmlijst: eigen films + TMDB-zoeken
    const q = S.q.trim(), eigen = search(S.q).length;
    if (!navigator.onLine || !T.key) { if (!eigen) return { wacht: 'offline' } }
    else if (q.length >= 2 && onl.q !== q && !eigen) return { wacht: 'online' };
  } else if (catalog.state !== 'ok' && !catalog.films.length && !onl.res.length) return { wacht: catalog.state === 'laden' ? 'laden' : 'fout' };
  const local = search(S.q); let all = local;
  if (onl.q === S.q.trim() && onl.res.length) {
    const mine = local.filter(f => S.docs.has(keyOf(f.id))), ids = new Set(mine.map(f => f.id));
    const on = onl.res.filter(id => !ids.has(id)).map(id => { ids.add(id); return filmOf(id) });
    all = [...mine, ...on, ...local.filter(f => !ids.has(f.id))];
  }
  const shown = all.slice(0, S.limit), seen = new Map();
  shown.forEach(f => { const n = norm(f.t); seen.set(n, (seen.get(n) || 0) + 1) });
  // dezelfde titel twee keer zonder jaartal: toon het TMDB-nummer om ze uit elkaar te houden
  const rows = shown.map(f => ({ f, sub: seen.get(norm(f.t)) > 1 && !f.custom && !S.docs.get(keyOf(f.id)) && !(META.get(f.id) || {}).y ? t('zoeken.tmdbNummer', { id: f.id }) : undefined }));
  return { rows, meer: all.length > S.limit };
}

/* --- bladeren op filters --- */
export const BR = { key: '', items: [], page: 0, total: 1, busy: false, err: '', oud: false };   // oud: items horen nog bij het vorige filter
const fkey = () => JSON.stringify(S.flt);
export const brFresh = () => BR.key === fkey();
export function brMaybeLoad(done) {
  if (!activeChips().length) { Object.assign(BR, { key: '', items: [], oud: false }); return }   // geen filter: oude resultaten vergeten
  if (!brFresh()) brLoad(false, done);
}
export function brReset() { BR.key = '' }
/** Volgende pagina films bij het filter (more=false: opnieuw beginnen). done() na elke wijziging. */
export async function brLoad(more, done) {
  const key = fkey();
  // nieuw filter: de oude films blijven (gedimd) staan tot de nieuwe binnen zijn, dan geen leeg scherm
  if (!more) Object.assign(BR, { key, page: 0, total: 1, err: '', busy: false, oud: BR.items.length > 0 });
  if (BR.busy || BR.page >= BR.total || !T.key) return;
  if (!navigator.onLine) { Object.assign(BR, { items: more ? BR.items : [], oud: false, err: t('zoeken.internetNodig') }); done(); return }
  BR.busy = true; done();   // meteen tekenen: plaatshouders of de gedimde vorige films
  try {
    const q = await brQuery(); let res = [], total = 1;
    if (q.mode === 'coll') { const j = await tmdb('/collection/' + q.id, {}); res = (j.parts || []).slice().sort((a, b) => (a.release_date || '9999').localeCompare(b.release_date || '9999')) }
    else if (q.mode === 'like') { const j = await tmdb('/movie/' + q.id + '/recommendations', { page: BR.page + 1 }); res = (j.results || []).filter(r => !r.adult); total = Math.min(j.total_pages || 1, 5) }
    else { const j = await tmdb('/discover/movie', { ...q.p, page: BR.page + 1 }); res = j.results || []; total = Math.min(j.total_pages || 1, 40) }
    if (BR.key !== key) return;
    res.forEach(r => { if (!META.has(r.id)) META.set(r.id, metaOf(r)) });
    if (BR.page === 0) Object.assign(BR, { items: [], oud: false });
    const have = new Set(BR.items.map(x => x.id));
    BR.items.push(...res.filter(r => !have.has(r.id)).map(r => ({ id: r.id, t: r.title || r.original_title || '', y: (r.release_date || '').slice(0, 4), d: r.release_date || '', p: r.poster_path || '', va: r.vote_average || 0 })));
    BR.page++; BR.total = total;
  } catch (e) { if (BR.key === key) { BR.err = t(e.auth ? 'zoeken.sleutelWerktNiet' : 'zoeken.ladenMislukt'); if (BR.page === 0) Object.assign(BR, { items: [], oud: false }) } if (e.auth) keyBad() }
  finally { if (BR.key === key) { BR.busy = false; done(true) } }
}
/** Seizoensfilter van nu (bv. Kerst) alvast ophalen bij het openen van Zoeken: dezelfde vraag als de snelkeuze,
 *  dus de eerste tik komt meteen uit het korte geheugen van core/tmdb. Eén keer per sessie. */
let voorgeladen = '';
export async function voorlaadSeizoen() {
  const sn = seasonNow(); if (!sn || !T.key || T.bad || !navigator.onLine || voorgeladen === sn.k) return;
  voorgeladen = sn.k;
  try { const q = await brQuery({ season: sn.k }); await tmdb('/discover/movie', { ...q.p, page: 1 }) } catch (e) { voorgeladen = '' }
}
/** Bioscoopdatum als je bladert met filter 'Binnenkort' (voor het filmscherm). */
export function soonDateOf(id) { if (S.flt.time !== 'soon') return ''; const x = BR.items.find(x => String(x.id) === String(id)); return x && x.d || '' }

/* --- zoeken binnen een filter (thema, studio, reeks, regisseur, acteur, lijkt op) --- */
export async function fSearch(desc) {
  const q = desc.q.trim(), k = desc.cat; if (!q) { desc.res = null; return }
  try {
    let r = [];
    if (k === 'like') {
      const loc = search(q).slice(0, 6).map(f => { const m = META.get(f.id) || {}; return { id: f.id, t: filmOf(f.id).t, y: m.y || '', p: m.p || '' } });
      let on = []; try { const j = await tmdb('/search/movie', { query: q, include_adult: 'false' }); on = (j.results || []).slice(0, 10).map(x => { const m = metaOf(x); if (!META.has(m.id)) META.set(m.id, m); return { id: m.id, t: m.t, y: m.y, p: m.p } }) } catch (e) {}
      const seen = new Set(); r = [...on, ...loc].filter(x => !seen.has(x.id) && seen.add(x.id)).slice(0, 12);
    } else {
      const type = { theme: 'keyword', studio: 'company', coll: 'collection', crew: 'person', cast: 'person' }[k];
      const j = await tmdb('/search/' + type, { query: q, include_adult: 'false' }); r = (j.results || []).slice(0, 15);
      if (k === 'crew') r.sort((a, b) => (b.known_for_department === 'Directing') - (a.known_for_department === 'Directing'));
      if (k === 'cast') r.sort((a, b) => (b.known_for_department === 'Acting') - (a.known_for_department === 'Acting'));
    }
    if (desc.q.trim() === q) desc.res = r;
  } catch (e) { desc.res = []; if (e.auth) keyBad() }
}

/* --- 'Raad een film aan': een willekeurige goede film die je nog niet zag --- */
S.sugMine = cacheRaw('kb-sugmine') === '1';
export function toggleSugMine() { S.sugMine = !S.sugMine; cacheSetRaw('kb-sugmine', S.sugMine ? '1' : '0') }
export const hasServices = () => SERV.size > 0;
let lastSug = null; const sugTotal = {};
/** → {id} of {fout: 'sleutel'|'offline'|'niets'|'nietsMijn'|'mislukt'} */
export async function suggestFilm() {
  if (!T.key || T.bad) return { fout: 'sleutel' };
  if (!navigator.onLine) return { fout: 'offline' };
  const mine = S.sugMine && SERV.size > 0;
  const base = { include_adult: 'false', include_video: 'false', 'vote_average.gte': '6', 'vote_average.lte': '10', 'vote_count.gte': '300', sort_by: 'popularity.desc' };
  if (mine) Object.assign(base, { watch_region: tmdbRegion(), with_watch_providers: [...SERV].join('|'), with_watch_monetization_types: 'flatrate|free|ads' });
  const k = mine ? 'mijn:' + [...SERV].sort().join(',') : 'alle';
  const seen = id => { const d = docOf(id); return d && d.logs.length };
  try {
    for (let tries = 0; tries < 4; tries++) {
      if (!sugTotal[k]) { const j = await tmdb('/discover/movie', { ...base, page: 1 }); sugTotal[k] = Math.max(1, Math.min(j.total_pages || 1, 300)) }
      const page = 1 + Math.floor(Math.random() * sugTotal[k]);
      const j = await tmdb('/discover/movie', { ...base, page });
      const cand = (j.results || []).filter(r => (r.vote_average || 0) >= 6 && !seen(r.id) && r.id !== lastSug);
      if (cand.length) {
        const r = cand[Math.floor(Math.random() * cand.length)], m = metaOf(r);
        const old = META.get(r.id); META.set(r.id, old ? { ...old, va: m.va, vc: m.vc } : m); lastSug = r.id;
        return { id: r.id };
      }
    }
    return { fout: mine ? 'nietsMijn' : 'niets' };
  } catch (e) { if (e.auth) { keyBad(); return { fout: 'stil' } } return { fout: 'mislukt' } }
}
