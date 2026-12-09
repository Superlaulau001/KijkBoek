// TMDB-gegevens per film in het geheugen (META) + een wachtrij die ze op de achtergrond ophaalt.
// Schermen vragen met want(id) om gegevens; als er iets binnenkomt, krijgen luisteraars van
// onMetaChange() een seintje (gebundeld, hooguit eens per 180 ms) en tekenen zich opnieuw.
// De gegevens gaan ook naar store.tmdbCache, zodat ze offline beschikbaar zijn.
import { T, isTmdb, tmdb, tmdbRegion } from './client.js';
import { metaOf, fullOf, isGenoeg } from './map.js';
import { store } from '../store/index.js';
import { toast } from '../toast.js';
import { t, lang } from '../i18n/index.js';

/** tmdb-id → {id,t,ot,y,p, full?, at, rt, g, ov, ovt: {en, nl}, dir, cast, wp, tr, rec, b, c} */
export const META = new Map();

const Q = [], qmode = new Map(), failed = new Set();
let inflight = 0, dirtyT = 0, pend = [];
const listeners = new Set();

/** Luister naar binnengekomen TMDB-gegevens. */
export const onMetaChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };

/** Is het ophalen van deze film eerder mislukt? */
export const hasFailed = id => failed.has(id);
export const clearFailed = () => failed.clear();

/** Vraag gegevens van een film op. full = ook cast, streaming, aanraders; urgent = vooraan in de rij. */
export function want(id, full, urgent) {
  if (!T.key || T.bad || !isTmdb(id) || failed.has(id)) return;
  if (isGenoeg(META.get(id), { full, urgent, taal: lang(), regio: tmdbRegion() })) return;
  if (qmode.has(id)) { if (full) qmode.set(id, true); if (urgent) { Q.splice(Q.indexOf(id), 1); Q.unshift(id) } return }
  qmode.set(id, !!full); urgent ? Q.unshift(id) : Q.push(id); setTimeout(pump, 0);
}

function pump() {
  while (inflight < 5 && Q.length) {
    const id = Q.shift(), full = qmode.get(id); qmode.delete(id); inflight++;
    (full ? tmdb('/movie/' + id, { append_to_response: 'credits,watch/providers,videos,recommendations,translations' }).then(j => {
      const { m, recs } = fullOf(j); META.set(id, m); pend.push(m);
      recs.forEach(r => { if (!META.has(r.id)) { META.set(r.id, r); pend.push(r) } });
    }) : tmdb('/movie/' + id, {}).then(j => { if ((META.get(id) || {}).full) return; const m = metaOf(j); META.set(id, m); pend.push(m) }))
      .then(dirty)
      .catch(e => { failed.add(id); if (e.auth) keyBad() })
      .finally(() => { inflight--; pump() });
  }
}

function dirty() {
  clearTimeout(dirtyT); dirtyT = setTimeout(() => {
    if (pend.length) { store.tmdbCache.putMany(pend); pend = [] }
    listeners.forEach(f => { try { f() } catch (e) { console.error(e) } });
  }, 180);
}

/** Bewaar gewijzigde metagegevens (bijv. de posterkleur) in de offline cache. */
export const saveMeta = list => store.tmdbCache.putMany(list);

/** TMDB weigert de sleutel: één keer melden. */
export function keyBad() { if (T.bad) return; T.bad = true; toast(t('ui.tmdbFout')); }

/** Volledige gegevens van al je eigen films ophalen (bij start en na een import). */
export function wantAllDocs() { for (const d of store.films.all()) if (!d.custom) want(d.id, true); }

/** Streaming-info van je kijklijst verversen als die ouder is dan een week. */
export function refreshWatchlist() {
  if (!navigator.onLine) return;
  for (const d of store.films.all()) {
    if (!d.watch || d.custom) continue;
    const m = META.get(d.id); if (m && m.full && (Date.now() - (m.at || 0) > 7 * 864e5 || (m.wpr || 'NL') !== tmdbRegion())) want(d.id, true, true);
  }
}

/** Bij opstart: de offline cache in META laden. */
export async function loadMetaCache() {
  try { for (const m of await store.tmdbCache.all()) if (m && m.id) META.set(m.id, m) } catch (e) {}
}

/** Zet een los TMDB-resultaat in META als de film er nog niet in staat. Geeft de meta terug. */
export function remember(r) { const m = metaOf(r); if (!META.has(m.id)) META.set(m.id, m); return m; }
