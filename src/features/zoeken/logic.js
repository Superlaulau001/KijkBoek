// Zoeken op titel (TMDB via de server + je eigen films), bladeren op filters, zoeken binnen een filter, en 'Raad een film aan'.
import { S } from '../../core/shell.js';
import { T, tmdb, tmdbRegion, kanTmdb } from '../../core/tmdb/client.js';
import { META, keyBad, want, remember } from '../../core/tmdb/meta.js';
import { metaOf } from '../../core/tmdb/map.js';
import { DUUR } from '../../core/tmdb/geheugen.js';
import { VOORAAN, search } from '../../core/eigenzoeken.js';
import { zoekTitel, zorgVoor, opnieuw, meer, titelStand } from './titels.js';
import { rangschik } from './rangorde.js';
import { cacheRaw, cacheSetRaw } from '../../core/cache.js';
import { SERV } from '../../core/diensten.js';
import { keyOf, docOf, filmOf } from '../../core/films.js';
import { norm } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { activeChips, brQuery, kprofs } from './filters.js';
import { posters, zetPosters } from './tegels.js';
import { BR, laadFilms, wisFilms, magVanzelf } from './bladeren.js';

export const EERST = 8, STAP = 20;   // zoveel films eerst, en zoveel erbij met 'Meer resultaten'
Object.assign(S, { q: '', limit: EERST });
export const tmdbOn = () => !!T.key;

/* --- zoeken op titel --- */
// Eerst TMDB (via de server; bekende films eerst, tenzij je precies een titel typt: rangorde.js), dan je eigen films die
// TMDB niet gaf (core/eigenzoeken.js). Een film die je al zag krijgt geen voorrang. Het zoeken zelf: titels.js.
const metRegie = done => () => { straksRegie(); done() };
/** Na het typen: zoeken na een korte pauze. done() als er nieuwe resultaten zijn. */
export const onlineSearch = done => { S.limit = EERST; straksRegie(); zoekTitel(S.q, metRegie(done)) };
/** Na opnieuw tekenen (terug naar Zoeken, terug online): zoeken als dat nog moet. */
export const zorgVoorZoeken = done => zorgVoor(S.q, metRegie(done));
export const zoekOpnieuw = done => opnieuw(S.q, metRegie(done));
/** 'Meer resultaten': meer laten zien, en de volgende pagina van TMDB halen als die nodig is. Mislukte dat de vorige keer, dan is er al plek. */
export function meerZoeken(done) {
  if (titelStand(S.q).meerBezig) return;
  if (results().rows.length >= S.limit) S.limit += STAP;
  if (titelStand(S.q).films.length < S.limit) meer(S.q, metRegie(done)); else straksRegie();
}
export function resetQuery() { S.q = ''; S.limit = EERST }

// De regisseur onder een titel zit niet in het zoekantwoord. Pas als je even niet typt halen we hem op voor de films die je
// ziet (in één bundel); tot dan staat er alleen het jaar. Zo kost doortypen niets extra.
const RUST = 700; let regieT = 0;
function straksRegie() {
  clearTimeout(regieT);
  regieT = setTimeout(() => { if (S.q.trim() && !titelStand(S.q).oud) titelStand(S.q).films.slice(0, S.limit).forEach(f => { const m = META.get(f.id); if (!m || !m.full) want(f.id, true) }) }, RUST);
}
/**
 * Resultaten voor S.q: {rows:[{f, sub}], makers, oud, meer, meerBezig, meerMis, zoekt, offline, uit, fout}.
 * zoekt = het antwoord komt nog (rows zijn dan de voorlopige treffers; oud = de vorige lijst, gedimd); offline/uit/fout = alleen je eigen films doorzocht.
 */
export function results() {
  const st = titelStand(S.q), ids = new Set(st.films.map(f => f.id)), eigen = search(S.q);
  // vorige lijst (gedimd) alleen als er niets anders is: passen je eigen films, dan die (scherp)
  const oud = !!st.oud && !eigen.length;
  // een film die je zelf toevoegde kan TMDB nooit geven: die staat vooraan. Je andere films pas onder de laatste pagina, anders verspringen ze bij 'Meer resultaten'
  const zelf = eigen.filter(f => f.custom).slice(0, VOORAAN), rest = st.meer ? [] : eigen.filter(f => !ids.has(f.id) && !zelf.includes(f));
  const all = st.oud ? (oud ? st.films : eigen) : [...zelf, ...st.films, ...rest];
  const shown = all.slice(0, S.limit), seen = new Map();
  shown.forEach(f => { const n = norm(f.t); seen.set(n, (seen.get(n) || 0) + 1) });
  // dezelfde titel twee keer zonder jaartal: toon het TMDB-nummer om ze uit elkaar te houden
  const rows = shown.map(f => ({ f, sub: seen.get(norm(f.t)) > 1 && !f.custom && !S.docs.get(keyOf(f.id)) && !(META.get(f.id) || {}).y ? t('zoeken.tmdbNummer', { id: f.id }) : undefined }));
  return { rows, makers: oud ? [] : st.makers || [], oud, meer: !oud && (all.length > S.limit || !!st.meer), meerBezig: !!st.meerBezig, meerMis: !!st.meerMis, zoekt: !st.klaar, offline: !!st.offline, uit: !!st.uit, fout: !!st.fout };
}

/* --- bladeren op filters (het ophalen zelf: bladeren.js) --- */
const fkey = () => JSON.stringify(S.flt) + (S.flt.serv ? [...SERV].sort().join() : '');   // andere diensten gekozen: andere films
export const brFresh = () => BR.key === fkey();
export function brMaybeLoad(done) {
  if (!activeChips().length) wisFilms();   // geen filter: oude resultaten vergeten
  else if (!brFresh()) laadFilms(fkey(), brQuery, false, done);
  else if (BR.err === 'zoeken.internetNodig' && navigator.onLine !== false) brErbij(done);   // weer internet: vanzelf verder
}
/** Er films bij: vanzelf als je bijna onderaan bent, of met de knop Opnieuw na een fout. */
export function brErbij(done, vanzelf = false) { if (brFresh() && (!vanzelf || magVanzelf())) laadFilms(fkey(), brQuery, true, done) }
/** Welke vakken er deze week staan, als sleutel voor hun posters. */
const tegelSleutel = lijst => JSON.stringify(lijst.map(p => p.f));
export const tegelPosters = lijst => posters(tegelSleutel(lijst));
/** Alle suggesties onder 'Waar heb je zin in?' alvast ophalen bij het openen van Zoeken (de eerste pagina van elk; daaruit
 *  komt ook de poster op elk vak, dan volgt klaar()): dezelfde vragen als bij een tik, dus elke lijst komt even snel uit het korte geheugen van core/tmdb
 *  (DUUR). Ze gaan samen in één bundel naar de server. Opnieuw als dat geheugen verlopen is (eerder doet niets) of als de suggesties wisselen. */
let voorgeladen = { sleutel: '', at: 0 };
export async function voorlaadSuggesties(klaar) {
  if (!kanTmdb() || !navigator.onLine) return;
  const lijst = kprofs(), sleutel = tegelSleutel(lijst);
  if (voorgeladen.sleutel === sleutel && Date.now() - voorgeladen.at < DUUR) return;
  const deze = voorgeladen = { sleutel, at: Date.now() }; let mis = false;
  const paden = await Promise.all(lijst.map(async p => {
    try { const q = await brQuery(p.f); if (q.mode === 'discover') return ((await tmdb('/discover/movie', { ...q.p, page: 1 })).results || []).map(r => r.poster_path) }
    catch (e) { mis = true }
  }));
  deze.at = mis ? 0 : Date.now();   // mislukt: de volgende keer opnieuw proberen
  if (zetPosters(sleutel, paden)) klaar?.();
}
/** Bioscoopdatum als je bladert met filter 'Binnenkort' (voor het filmscherm). */
export function soonDateOf(id) { if (S.flt.time !== 'soon') return ''; const x = BR.items.find(x => String(x.id) === String(id)); return x && x.d || '' }

/* --- zoeken binnen een filter (thema, studio, reeks, regisseur, acteur, lijkt op) --- */
/** Zet desc.res: een lijst, of 'offline' of 'fout'. */
export async function fSearch(desc) {
  const q = desc.q.trim(), k = desc.cat; if (!q) { desc.res = null; return }
  try {
    let r = [];
    if (k === 'like') {   // alleen films die TMDB kent: bij een zelf toegevoegde film zijn er geen aanraders
      const loc = search(q).filter(f => !f.custom).slice(0, 6).map(f => { const m = META.get(f.id) || {}; return { id: f.id, t: filmOf(f.id).t, y: m.y || '', p: m.p || '' } });
      let on = [], mis = null;
      try { on = rangschik(((await tmdb('/search/movie', { query: q, include_adult: 'false' })).results || []).map((x, pos) => ({ ...remember(x), pop: x.popularity || 0, pos })), q).slice(0, 10) } catch (e) { mis = e }
      const seen = new Set(); r = [...on, ...loc].filter(x => !seen.has(x.id) && seen.add(x.id)).slice(0, 12);
      if (mis && !r.length) throw mis;
    } else {
      const type = { theme: 'keyword', studio: 'company', coll: 'collection', crew: 'person', cast: 'person' }[k];
      const j = await tmdb('/search/' + type, { query: q, include_adult: 'false' }); r = (j.results || []).slice(0, 15);
      if (k === 'crew') r.sort((a, b) => (b.known_for_department === 'Directing') - (a.known_for_department === 'Directing'));
      if (k === 'cast') r.sort((a, b) => (b.known_for_department === 'Acting') - (a.known_for_department === 'Acting'));
    }
    if (desc.q.trim() === q) desc.res = r;
  } catch (e) { if (desc.q.trim() === q) desc.res = navigator.onLine === false ? 'offline' : 'fout'; if (e.auth) keyBad() }   // typte je intussen door, dan telt dit niet meer
}

/* --- 'Raad een film aan': een willekeurige goede film die je nog niet zag --- */
S.sugMine = cacheRaw('kb-sugmine') === '1';
export function toggleSugMine() { S.sugMine = !S.sugMine; cacheSetRaw('kb-sugmine', S.sugMine ? '1' : '0') }
export const hasServices = () => SERV.size > 0;
let lastSug = null, enige = false; const sugTotal = {}, buiten = new Set();   // enige: er past er precies één, en die had je net al
/** Kwam deze aanrader niet van je diensten, terwijl je dat wel vroeg? (Daar was niets te vinden.) Per film: vroeg je intussen nog een aanrader die je niet te zien kreeg,
 *  dan klopt de uitleg bij deze nog. */
export const vanBuiten = id => buiten.has(id);
/** Een aanrader zoeken. mine = alleen op je diensten. → het id, of null als er niets is */
async function zoekAanrader(mine) {
  const base = { include_adult: 'false', include_video: 'false', 'vote_average.gte': '6', 'vote_average.lte': '10', 'vote_count.gte': '300', sort_by: 'popularity.desc' };
  if (mine) Object.assign(base, { watch_region: tmdbRegion(), with_watch_providers: [...SERV].join('|'), with_watch_monetization_types: 'flatrate|free|ads' });
  const k = mine ? 'mijn:' + [...SERV].sort().join(',') : 'alle';
  const seen = id => { const d = docOf(id); return d && d.logs.length }; enige = false;
  for (let tries = 0; tries < 4; tries++) {
    if (!sugTotal[k]) { const j = await tmdb('/discover/movie', { ...base, page: 1 }); sugTotal[k] = Math.max(1, Math.min(j.total_pages || 1, 300)) }
    const page = 1 + Math.floor(Math.random() * sugTotal[k]);
    const j = await tmdb('/discover/movie', { ...base, page });
    const past = (j.results || []).filter(r => (r.vote_average || 0) >= 6 && !seen(r.id)), cand = past.filter(r => r.id !== lastSug); enige ||= past.length > cand.length;
    if (cand.length) {
      const r = cand[Math.floor(Math.random() * cand.length)], m = metaOf(r);
      const old = META.get(r.id); META.set(r.id, old ? { ...old, va: m.va, vc: m.vc } : m); lastSug = r.id;
      return r.id;
    }
  }
  return null;
}
/** → {id} of {fout: 'sleutel'|'offline'|'niets'|'enige'|'mislukt'}. Is er niets op je diensten, dan een andere film, en boven die film staat waarom (open.js). Anders zat je
 *  vast: de knop om dat filter uit te zetten staat alleen bij een aanrader. */
export async function suggestFilm() {
  if (!T.key || T.bad) return { fout: 'sleutel' };
  if (!navigator.onLine) return { fout: 'offline' };
  try {
    const mine = S.sugMine && SERV.size > 0, eerst = await zoekAanrader(mine), id = eerst ?? (mine && !enige ? await zoekAanrader(false) : null);
    if (id === null) return { fout: enige ? 'enige' : 'niets' }; if (eerst === null) buiten.add(id); else buiten.delete(id); return { id };
  } catch (e) { if (e.auth) { keyBad(); return { fout: 'stil' } } return { fout: 'mislukt' } }
}
