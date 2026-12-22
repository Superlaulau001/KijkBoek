// Zoeken op titel (TMDB via de server + je eigen films), bladeren op filters, zoeken binnen een filter, en 'Raad een film aan'.
import { S } from '../../core/shell.js';
import { T, tmdb, tmdbRegion } from '../../core/tmdb/client.js';
import { META, keyBad, want } from '../../core/tmdb/meta.js';
import { metaOf } from '../../core/tmdb/map.js';
import { search } from '../../core/eigenzoeken.js';
import { zoekTitel, zorgVoor, opnieuw, meer, titelStand } from './titels.js';
import { cacheRaw, cacheSetRaw } from '../../core/cache.js';
import { SERV } from '../../core/diensten.js';
import { keyOf, docOf, filmOf } from '../../core/films.js';
import { norm } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { activeChips, brQuery, kprofs } from './filters.js';
import { posters, zetPosters } from './tegels.js';

export const EERST = 8, STAP = 20;   // zoveel films eerst, en zoveel erbij met 'Meer resultaten'
Object.assign(S, { q: '', limit: EERST });
export const tmdbOn = () => !!T.key;

/* --- zoeken op titel --- */
// Eerst TMDB (via de server; bekende films eerst, tenzij je precies een titel typt: rangorde.js), dan je eigen films die
// TMDB niet gaf (core/eigenzoeken.js). Een film die je al zag krijgt geen voorrang. Het zoeken zelf: titels.js.
/** Na het typen: zoeken na een korte pauze. done() als er nieuwe resultaten zijn. */
export const onlineSearch = done => { S.limit = EERST; straksRegie(); zoekTitel(S.q, () => { straksRegie(); done() }) };
/** Na opnieuw tekenen (terug naar Zoeken, terug online): zoeken als dat nog moet. */
export const zorgVoorZoeken = done => zorgVoor(S.q, done);
export const zoekOpnieuw = done => opnieuw(S.q, done);
/** 'Meer resultaten': meer laten zien, en de volgende pagina van TMDB halen als die nodig is. */
export function meerZoeken(done) { S.limit += STAP; if (titelStand(S.q).films.length < S.limit) meer(S.q, done) }
export function resetQuery() { S.q = ''; S.limit = EERST }

// De regisseur onder een titel zit niet in het zoekantwoord. Pas als je even niet typt halen we hem op voor de films die je
// ziet (in één bundel); tot dan staat er alleen het jaar. Zo kost doortypen niets extra.
const RUST = 700; let regieT = 0;
function straksRegie() {
  clearTimeout(regieT);
  regieT = setTimeout(() => { if (S.q.trim() && !titelStand(S.q).oud) titelStand(S.q).films.slice(0, EERST).forEach(f => { const m = META.get(f.id); if (!m || !m.full) want(f.id, true) }) }, RUST);
}
/**
 * Resultaten voor S.q: {rows:[{f, sub}], makers, oud, meer, meerBezig, zoekt, offline, fout}.
 * zoekt = het antwoord komt nog (rows zijn dan de voorlopige treffers; oud = de vorige lijst, gedimd); offline/fout = alleen je eigen films doorzocht.
 */
export function results() {
  const st = titelStand(S.q), ids = new Set(st.films.map(f => f.id)), eigen = search(S.q);
  // vorige lijst (gedimd) alleen als er niets anders is: passen je eigen films, dan die (scherp)
  const oud = !!st.oud && !eigen.length;
  const all = st.oud ? (oud ? st.films : eigen) : [...st.films, ...eigen.filter(f => !ids.has(f.id))];
  const shown = all.slice(0, S.limit), seen = new Map();
  shown.forEach(f => { const n = norm(f.t); seen.set(n, (seen.get(n) || 0) + 1) });
  // dezelfde titel twee keer zonder jaartal: toon het TMDB-nummer om ze uit elkaar te houden
  const rows = shown.map(f => ({ f, sub: seen.get(norm(f.t)) > 1 && !f.custom && !S.docs.get(keyOf(f.id)) && !(META.get(f.id) || {}).y ? t('zoeken.tmdbNummer', { id: f.id }) : undefined }));
  return { rows, makers: oud ? [] : st.makers || [], oud, meer: !oud && (all.length > S.limit || !!st.meer), meerBezig: !!st.meerBezig, zoekt: !st.klaar, offline: !!st.offline, fout: !!st.fout };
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
/** Welke vakken er deze week staan, als sleutel voor hun posters. */
const tegelSleutel = lijst => JSON.stringify(lijst.map(p => p.f));
export const tegelPosters = lijst => posters(tegelSleutel(lijst));
/** Alle suggesties onder 'Waar heb je zin in?' alvast ophalen bij het openen van Zoeken (de eerste pagina van elk; daaruit
 *  komt ook de poster op elk vak, dan volgt klaar()): dezelfde vragen als bij een tik, dus elke lijst komt even snel uit het korte geheugen van core/tmdb
 *  (15 minuten). Ze gaan samen in één bundel naar de server. Opnieuw na VOORLAAD_OPNIEUW of als de suggesties wisselen. */
export const VOORLAAD_OPNIEUW = 12 * 60e3;
let voorgeladen = { sleutel: '', at: 0 };
export async function voorlaadSuggesties(klaar) {
  if (!T.key || T.bad || !navigator.onLine) return;
  const lijst = kprofs(), sleutel = tegelSleutel(lijst);
  if (voorgeladen.sleutel === sleutel && Date.now() - voorgeladen.at < VOORLAAD_OPNIEUW) return;
  voorgeladen = { sleutel, at: Date.now() };
  const paden = await Promise.all(lijst.map(async p => {
    try { const q = await brQuery(p.f); if (q.mode === 'discover') return ((await tmdb('/discover/movie', { ...q.p, page: 1 })).results || []).map(r => r.poster_path) }
    catch (e) { voorgeladen.at = 0 }   // mislukt: de volgende keer opnieuw proberen
  }));
  if (zetPosters(sleutel, paden)) klaar?.();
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
