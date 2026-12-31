// Wat core/store per account in localStorage bewaart, naast de records zelf: de sync-cursors (kb-sync-<id>).
// De kopie van vóór het overzetten staat in kopie.js. Apart gezet zodat store/index.js klein blijft.
import { isReserve } from './local.js';
import { cacheSet } from '../cache.js';

// De reserve-opslag (IndexedDB doet het even niet) heeft een eigen cursor: hij begint leeg en haalt dus alles op, en wat daar
// binnenkwam, staat niet in IndexedDB. Met één cursor miste IndexedDB dat later.
const RESERVE = '-reserve', cursorSleutel = id => 'kb-sync-' + id + (isReserve() ? RESERVE : '');

/** Sync-cursors (servertijd per tabel, en 'gewist') voor één account. */
export function syncCursors(id) {
  const k = cursorSleutel(id), lees = () => { try { return JSON.parse(localStorage.getItem(k)) || {} } catch (e) { return {} } };
  return { get: t => lees()[t] || null, set: (t, v) => { cacheSet(k, { ...lees(), [t]: v }) } };   // opslag vol: cacheSet gooit eerst oude TMDB-gegevens weg
}

/** Wanneer koos je voor het laatst 'Alles wissen', hier of ergens anders? Servertijd, of '' (nooit, of dit toestel weet het nog niet). */
const laatstGewist = id => (id && (syncCursors(id).get('gewist') || {}).at) || '';
/** Voor wie een tijd bezig is (de import): onthoud aan het begin hoe het nu is, en vraag later of er sindsdien ergens alles gewist is. Wat dit toestel aan het
 *  begin al wist, telt nooit mee: dat moment is servertijd, en de klok hier kan achterlopen. */
export const wisMerk = id => ({ op: Date.now(), gewist: laatstGewist(id) });
export const gewistNa = (id, merk) => { const nu = laatstGewist(id); return nu !== merk.gewist && Date.parse(nu) > merk.op };

/** Tot waar er is opgehaald, klopt niet meer. Wanneer er voor het laatst gewist is, blijft staan. */
function alleenGewist(k) {
  const { gewist } = JSON.parse(localStorage.getItem(k)) || {};
  if (gewist) localStorage.setItem(k, JSON.stringify({ gewist })); else localStorage.removeItem(k);
}

/** Cursors van een account weg. Met gewist (servertijd van 'Alles wissen'): alleen dat moment blijft staan, zodat dit toestel zijn eigen wissen niet nog eens
 *  uitvoert (sync.js, wasGewist). De andere opslag (reserve, of juist IndexedDB) is niet leeggemaakt: die onthoudt welk wissen hij het laatst kende, en wist
 *  zelf zodra hij weer in gebruik is. Anders leek hij een nieuw toestel, en kwam terug wat daar nog niet verstuurd was. helemaal: het account bestaat niet meer. */
export function wisCursors(id, { gewist, helemaal = false } = {}) {
  const hier = cursorSleutel(id), daar = 'kb-sync-' + id + (isReserve() ? '' : RESERVE);
  try {
    if (gewist) return localStorage.setItem(hier, JSON.stringify({ gewist: { at: gewist }, binnen: true }));   // binnen: er is niets meer om op te halen
    localStorage.removeItem(hier); if (helemaal) localStorage.removeItem(daar); else alleenGewist(daar);
  } catch (e) {}
}

const alleCursors = () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter(k => k.startsWith('kb-sync-'));
/** De database is nieuw, dus leeg: van geen enkel account klopt nog tot waar er is opgehaald. Wanneer er gewist is, blijft staan. */
export function vergeetCursors() {
  try {
    for (const k of alleCursors()) if (!k.endsWith(RESERVE)) alleenGewist(k);
  } catch (e) {}
}
/** Had de reserve-opslag een eigen cursor? Tot en met versie 13.18 deelde hij die met IndexedDB. */
export const heeftReserveCursors = () => { try { return alleCursors().some(k => k.endsWith(RESERVE)) } catch (e) { return false } };
/** De reserve-opslag is leeggemaakt (naopenen.js): zijn cursors ook. */
export function wisReserveCursors() { try { alleCursors().filter(k => k.endsWith(RESERVE)).forEach(k => localStorage.removeItem(k)) } catch (e) {} }

/** Alle records van één account echt weghalen (local = store/local.js). Aanroepen binnen de schrijfrij van de store. */
export async function verwijderVan(local, id) {
  const per = {};
  for (const s of ['films_v3', 'logs', 'lists', 'prefs']) per[s] = (await local.recordsVan(s, id)).map(r => r.id);
  await local.verwijder(per);
}
