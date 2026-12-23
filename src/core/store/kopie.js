// De kopie van vóór het overzetten naar een account (adopt.js): het vangnet als er bij het overzetten iets misgaat.
// Hij staat in een eigen, kleine IndexedDB-database. In localStorage (±5 MB, samen met de TMDB-caches) past hij bij
// een grote bibliotheek niet: ±600 tekens per film, dus 5.000 films is al ±3 MB tekst. Een eigen database in plaats
// van een extra store in 'kijkboek': dan hoeft de hoofddatabase van niemand te upgraden.
// Werkt IndexedDB niet (reserve-opslag, zie local.js), dan localStorage zoals vroeger. Een oude kopie in localStorage
// (van vóór deze module) wordt ook nog gelezen.
import { isReserve } from './local.js';

const DB = 'kijkboek-kopie', STORE = 'kopie', SLEUTEL = 'adopt';
export const KOPIE_LS = 'kb-adopt-kopie';

const zonderIdb = () => typeof indexedDB === 'undefined' || isReserve();
let dbBelofte = null;
function openDb() {
  if (!dbBelofte) {
    dbBelofte = new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => { const d = r.result; d.onclose = () => { dbBelofte = null }; d.onversionchange = () => { d.close(); dbBelofte = null }; res(d) }; r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('kopie-database geblokkeerd'));
    });
    dbBelofte.catch(() => { dbBelofte = null });
  }
  return dbBelofte;
}
/** Mislukt het, dan één keer opnieuw openen: iOS kan de verbinding verbreken terwijl de app open blijft (zie local.js). */
async function metStore(modus, fn, nogEens = true) {
  const db = await openDb();
  try {
    return await new Promise((res, rej) => {
      const t = db.transaction(STORE, modus), req = fn(t.objectStore(STORE));
      t.oncomplete = () => res(req && req.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abort'));
    });
  } catch (e) {
    if (!nogEens) throw e;
    dbBelofte = null; try { db.close() } catch (x) {}
    return metStore(modus, fn, false);
  }
}
const lsLees = () => { try { return JSON.parse(localStorage.getItem(KOPIE_LS)) } catch (e) { return null } };
const lsWeg = () => { try { localStorage.removeItem(KOPIE_LS) } catch (e) {} };

/** Kopie bewaren. Gooit als het niet lukt (bijv. opslag vol): dan wordt er niet overgezet. */
export async function bewaarKopie(o) {
  if (zonderIdb()) { localStorage.setItem(KOPIE_LS, JSON.stringify(o)); return }
  await metStore('readwrite', st => st.put(o, SLEUTEL));
  lsWeg();   // een oude kopie in localStorage is nu overbodig
}

/** De kopie, of null. */
export async function leesKopie() {
  if (!zonderIdb()) { try { const k = await metStore('readonly', st => st.get(SLEUTEL)); if (k) return k } catch (e) {} }
  return lsLees();
}

/** De kopie weg (beide plekken). */
export async function wisKopie() {
  lsWeg();
  if (!zonderIdb()) { try { await metStore('readwrite', st => st.delete(SLEUTEL)) } catch (e) {} }
}

/** De kopie weg als hij van dit account is (account verwijderd of alles gewist: dan hoort ook die weg). */
export async function wisKopieVan(id) { const k = await leesKopie(); if (k && k.account === id) await wisKopie() }
