// Filmrecords van de gebruiker: één record per film ('m'+id) met cijfer, kijklijst, favoriet
// en kijkbeurten (logs). Hulpjes bovenop core/store die door bijna elke feature worden gebruikt.
// Kijkbeurten hebben een eigen id; core/store bewaart ze als losse records (zie core/store/records.js).
import { store } from './store/index.js';
import { byDate, latest, cijferVan } from './store/records.js';
import { META, hasFailed } from './tmdb/meta.js';
import { iso, vgl } from './format.js';
import { toast } from './toast.js';
import { t } from './i18n/index.js';
import { feedback } from './feedback/index.js';

export const keyOf = id => 'm' + id;

/** Het record van een film, of null. */
export const docOf = id => store.films.get(keyOf(id));

/** Het record van film f, of een nieuw leeg record (nog niet bewaard). 'Onbekende film' is geen titel: die komt van TMDB zodra hij er is. */
export function docFor(f) {
  const naam = !f.custom && f.t === t('ui.onbekendeFilm') ? '' : f.t;
  return store.films.get(keyOf(f.id)) || { key: keyOf(f.id), id: f.id, t: naam, custom: !!f.custom, rating: null, watch: false, logs: [] };
}

/** Een eigen kopie van het record van film f, om in een scherm aan te werken. Verandert de film intussen ergens anders (ander tabblad, ander
 *  toestel), dan gaat bij het bewaren alleen mee wat jij in de kopie veranderde. */
export const werkkopie = f => store.films.kopie(docFor(f));

/** Bewaar een filmrecord. Een leeg record (geen cijfer, kijklijst, favoriet of kijkbeurt) wordt weggehaald. Geeft true als het bewaard is;
 *  anders volgt een melding, en zet wie bewaarde zijn eigen kopie terug (de store laat dan weer zien wat er echt staat). */
export async function saveDoc(d) {
  d.upd = Date.now();
  try { await store.films.put(d, { leegWeg: true }); store.askPersist(); return true }
  catch (e) { console.warn('Bewaren mislukt:', e); feedback('fout'); toast(t('ui.opslaanMislukt')); return false }
}

/** Een film weghalen. Geeft true als het gelukt is (anders volgt een melding). */
export async function removeDoc(d) {
  try { await store.films.remove(d.key); return true }
  catch (e) { console.warn('Weghalen mislukt:', e); feedback('fout'); toast(t('ui.verwijderenMislukt')); return false }
}

const wegL = [];
/** Luister naar een eigen film die helemaal verwijderd is (lijsten: hem er ook uit halen). fn(id) */
export const onFilmWeg = fn => { wegL.push(fn) };
/** Een eigen film met al zijn kijkbeurten verwijderen. Geeft true als het gelukt is. */
export async function verwijderFilm(d) { if (!await removeDoc(d)) return false; wegL.forEach(fn => fn(d.id)); return true }

export { byDate, latest };
/** Datum van de laatste kijkbeurt (of van de laatste wijziging). '' als die kijkbeurt geen datum heeft. */
export const lastDate = d => { const l = latest(d); return l ? l.d || '' : (d.upd ? iso(new Date(d.upd)) : '') };
/** Het cijfer van een film is het cijfer van de laatste kijkbeurt. */
export function recompute(d) { d.rating = cijferVan(d.logs) }

/** Titel van een eigen film om te tonen. Staat hij (nog) niet in je record, dan uit de TMDB-gegevens; '' zolang die laden. */
export const titelVan = d => d.t || META.get(d.id)?.t || (hasFailed(d.id) ? t('ui.onbekendeFilm') : '');

/** {id, t, custom} voor een film-id: uit je eigen records of TMDB. */
export function filmOf(id) {
  const d = store.films.get(keyOf(id)), m = META.get(id);
  return d ? { id, t: d.t || (m && m.t) || t('ui.onbekendeFilm'), custom: !!d.custom } : m && m.t ? { id, t: m.t } : { id, t: t('ui.onbekendeFilm') };
}

/** Zoveel favorieten mag je hebben. */
export const MAX_FAVS = 4;
/** Je favorieten, in volgorde van toevoegen. */
export const favs = () => store.films.all().filter(d => d.fav).sort((a, b) => a.fav - b.fav || vgl(a.key, b.key));

/** Alle kijkbeurten, op datum. */
export const allLogs = () => { const a = []; store.films.all().forEach(d => d.logs.forEach(l => a.push(l))); return a.sort(byDate) };

const MT = [1, 10, 25, 50, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 2500, 3000, 4000, 5000], MY = [10, 25, 50, 75, 100, 150, 200];
/** Mijlpalen (1e film, 10 films, 25 in een jaar...), nieuwste eerst. Van elke film telt alleen de eerste kijkbeurt, en per jaar de eerste van dat jaar: opnieuw
 *  kijken geeft geen nieuwe film. */
export function milestones() {
  const out = [], per = new Map([['', []]]);   // '' = alles bij elkaar, en dan per jaar
  for (const d of store.films.all()) {
    const had = new Set();
    for (const l of [...d.logs].sort(byDate)) for (const y of ['', (l.d || '').slice(0, 4)]) if (!had.has(y)) { had.add(y); if (!per.has(y)) per.set(y, []); per.get(y).push(l) }
  }
  for (const [y, a] of per) {
    a.sort(byDate);
    (y ? MY : MT).forEach(n => { if (a.length >= n) out.push({ n, lbl: y ? t('ui.mijlpaalJaar', { n, y }) : n === 1 ? t('ui.mijlpaalEerste') : t('ui.mijlpaalTotaal', { n }), d: a[n - 1].d, y: y || undefined }) });
  }
  return out.sort((x, y) => vgl(y.d || '', x.d || '') || y.n - x.n);
}
