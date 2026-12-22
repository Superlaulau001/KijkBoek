// Wat core/store per account in localStorage bewaart, naast de records zelf: de sync-cursors (kb-sync-<id>).
// De kopie van vóór het overzetten staat in kopie.js. Apart gezet zodat store/index.js klein blijft.
import { isReserve } from './local.js';

// De reserve-opslag (IndexedDB doet het even niet) heeft een eigen cursor: hij begint leeg en haalt dus alles op, en wat daar
// binnenkwam, staat niet in IndexedDB. Met één cursor miste IndexedDB dat later.
const RESERVE = '-reserve', cursorSleutel = id => 'kb-sync-' + id + (isReserve() ? RESERVE : '');

/** Sync-cursors (servertijd per tabel, en 'gewist') voor één account. */
export function syncCursors(id) {
  const k = cursorSleutel(id), lees = () => { try { return JSON.parse(localStorage.getItem(k)) || {} } catch (e) { return {} } };
  return { get: t => lees()[t] || null, set: (t, v) => { try { localStorage.setItem(k, JSON.stringify({ ...lees(), [t]: v })) } catch (e) {} } };
}

/** Cursors van een account weg. Met gewist (servertijd van 'Alles wissen'): alleen dat moment blijft staan, zodat
 *  dit toestel zijn eigen wissen niet nog eens uitvoert (sync.js, wasGewist). */
export function wisCursors(id, { gewist } = {}) {
  try {
    for (const k of ['kb-sync-' + id, 'kb-sync-' + id + RESERVE]) {
      if (gewist && k === cursorSleutel(id)) localStorage.setItem(k, JSON.stringify({ gewist: { at: gewist } })); else localStorage.removeItem(k);
    }
  } catch (e) {}
}

/** Alle records van één account echt weghalen (local = store/local.js). Aanroepen binnen de schrijfrij van de store. */
export async function verwijderVan(local, id) {
  const per = {};
  for (const s of ['films_v3', 'logs', 'lists', 'prefs']) per[s] = (await local.recordsVan(s, id)).map(r => r.id);
  await local.verwijder(per);
}
