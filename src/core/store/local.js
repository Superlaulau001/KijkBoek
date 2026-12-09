// Lokale opslag op het toestel: IndexedDB 'kijkboek' (versie 2, stores 'films' en 'meta'),
// met localStorage als reserve als IndexedDB niet werkt. Alleen core/store/index.js gebruikt dit bestand.
// Let op: naam, versie en sleutels moeten gelijk blijven, anders zijn bestaande gegevens onvindbaar.

const DB_NAAM = 'kijkboek', DB_VERSIE = 2;
let db = null, reserve = false;

export async function open() {
  try {
    db = await new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAAM, DB_VERSIE);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('films')) d.createObjectStore('films', { keyPath: 'key' });
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
    });
  } catch (e) { reserve = true; }
}

/** true als IndexedDB niet werkt en localStorage als reserve wordt gebruikt. */
export const isReserve = () => reserve;

const lsLees = (k, def) => { try { return JSON.parse(localStorage.getItem(k) || def) } catch (e) { return JSON.parse(def) } };
const getAll = store => new Promise((res, rej) => {
  const r = db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});

// ---------- films (eigen gegevens) ----------
export async function allFilms() { return reserve ? lsLees('kb-docs', '[]') : getAll('films'); }

/** Schrijft in IndexedDB; in reserve-modus de hele lijst `alles()` naar localStorage. */
function writeFilms(fn, alles) {
  if (reserve) { localStorage.setItem('kb-docs', JSON.stringify(alles())); return Promise.resolve(); }
  return new Promise((res, rej) => {
    const t = db.transaction('films', 'readwrite'); fn(t.objectStore('films'));
    t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abort'));
  });
}
export const putFilm = (d, alles) => writeFilms(s => s.put(d), alles);
export const putFilms = (list, alles) => writeFilms(s => list.forEach(d => s.put(d)), alles);
export const delFilm = (key, alles) => writeFilms(s => s.delete(key), alles);
export const clearFilms = alles => writeFilms(s => s.clear(), alles);

// ---------- TMDB-cache (geen eigen gegevens, wordt nooit gesynchroniseerd) ----------
export async function allMeta() { return reserve ? lsLees('kb-meta', '[]') : getAll('meta'); }
export function putMeta(list, alles) {
  if (reserve) { try { localStorage.setItem('kb-meta', JSON.stringify(alles())) } catch (e) {} return Promise.resolve(); }
  return new Promise(res => {
    const t = db.transaction('meta', 'readwrite'); const st = t.objectStore('meta');
    list.forEach(m => st.put(m)); t.oncomplete = res; t.onerror = res; t.onabort = res;
  });
}

// ---------- voorkeuren (localStorage, kb-*-sleutels) ----------
export function readPref(key, def) { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? def } catch (e) { return def } }
/** Gooit een fout als het niet lukt (bijv. opslag vol). */
export function writePref(key, value) { localStorage.setItem(key, JSON.stringify(value)); }

/** Vraag de browser de opslag niet zomaar op te ruimen. */
let persistGevraagd = false;
export async function askPersist() {
  if (persistGevraagd) return; persistGevraagd = true;
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}
}
