// Filmrecords van de gebruiker: één record per film ('m'+id) met cijfer, kijklijst, favoriet
// en kijkbeurten (logs). Hulpjes bovenop core/store die door bijna elke feature worden gebruikt.
// Kijkbeurten hebben een eigen id; core/store bewaart ze als losse records (zie core/store/records.js).
import { store } from './store/index.js';
import { META, hasFailed } from './tmdb/meta.js';
import { iso, vgl } from './format.js';
import { toast } from './toast.js';
import { t } from './i18n/index.js';
import { feedback } from './feedback/index.js';

export const keyOf = id => 'm' + id;

/** Het record van een film, of null. */
export const docOf = id => store.films.get(keyOf(id));

/** Het record van film f, of een nieuw leeg record (nog niet bewaard). */
export function docFor(f) {
  return store.films.get(keyOf(f.id)) || { key: keyOf(f.id), id: f.id, t: f.t, custom: !!f.custom, rating: null, watch: false, logs: [] };
}

/** Bewaar een filmrecord. Een leeg record (geen cijfer, kijklijst, favoriet of kijkbeurt) wordt weggehaald. */
export async function saveDoc(d) {
  d.upd = Date.now();
  const empty = !d.custom && !d.watch && !d.fav && !d.logs.length && !d.rating;
  const go = async () => { if (empty) await store.films.remove(d.key); else await store.films.put(d) };
  try { await go(); store.askPersist(); return true }
  catch (e) {
    // opslag vol? eerst de poster-cache opruimen: je cijfers gaan altijd voor
    try { if (window.caches) { for (const k of await caches.keys()) if (k.startsWith('kijkboek-posters')) await caches.delete(k) } await go(); store.askPersist(); return true }
    catch (e2) { feedback('fout'); toast(t('ui.opslaanMislukt')); return false }
  }
}

export async function removeDoc(d) {
  try { await store.films.remove(d.key) } catch (e) { toast(t('ui.verwijderenMislukt')) }
}

/** Sorteervolgorde van kijkbeurten: op datum, daarna op moment van invoeren. */
export const byDate = (a, b) => vgl(a.d || '', b.d || '') || (a.at || 0) - (b.at || 0);
/** De laatste kijkbeurt van een record, of null. */
export const latest = d => d.logs.length ? [...d.logs].sort(byDate)[d.logs.length - 1] : null;
/** Datum van de laatste kijkbeurt (of van de laatste wijziging). '' als die kijkbeurt geen datum heeft. */
export const lastDate = d => { const l = latest(d); return l ? l.d || '' : (d.upd ? iso(new Date(d.upd)) : '') };
/** Het cijfer van een film is het cijfer van de laatste kijkbeurt. */
export function recompute(d) { const l = latest(d); d.rating = l ? l.r || null : null }

/** Titel van een eigen film om te tonen. Staat hij (nog) niet in je record, dan uit de TMDB-gegevens; '' zolang die laden. */
export const titelVan = d => d.t || META.get(d.id)?.t || (hasFailed(d.id) ? t('ui.onbekendeFilm') : '');

/** {id, t, custom} voor een film-id: uit je eigen records of TMDB. */
export function filmOf(id) {
  const d = store.films.get(keyOf(id)), m = META.get(id);
  return d ? { id, t: d.t || (m && m.t) || t('ui.onbekendeFilm'), custom: !!d.custom } : m && m.t ? { id, t: m.t } : { id, t: t('ui.onbekendeFilm') };
}

/** Je favorieten (maximaal 4), in volgorde van toevoegen. */
export const favs = () => store.films.all().filter(d => d.fav).sort((a, b) => a.fav - b.fav);

/** Alle kijkbeurten, op datum. */
export const allLogs = () => { const a = []; store.films.all().forEach(d => d.logs.forEach(l => a.push(l))); return a.sort(byDate) };

const MT = [1, 10, 25, 50, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 2500, 3000, 4000, 5000], MY = [10, 25, 50, 75, 100, 150, 200];
/** Mijlpalen (1e film, 10 films, 25 in een jaar...), nieuwste eerst. */
export function milestones() {
  const a = allLogs(), out = [];
  MT.forEach(n => { if (a.length >= n) out.push({ n, lbl: n === 1 ? t('ui.mijlpaalEerste') : t('ui.mijlpaalTotaal', { n }), d: a[n - 1].d }) });
  const per = {}; a.forEach(l => { const y = (l.d || '').slice(0, 4); if (!y) return; (per[y] = per[y] || []).push(l) });
  for (const y in per) MY.forEach(n => { if (per[y].length >= n) out.push({ n, lbl: t('ui.mijlpaalJaar', { n, y }), d: per[y][n - 1].d, y }) });
  return out.sort((x, y) => vgl(y.d || '', x.d || '') || y.n - x.n);
}
