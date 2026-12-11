// Lokale opslag op het toestel: IndexedDB 'kijkboek' versie 3 (vorm: schema.js), met localStorage als
// reserve als IndexedDB niet werkt. Alleen core/store/index.js gebruikt dit bestand.
//
// Omzetten v2 → v3 gebeurt in de upgrade-transactie van IndexedDB: die is alles-of-niets.
// Eerst wordt de snapshot 'kb-voor-v3' bewaard; lukt dat niet, dan wordt er niets omgezet.
// De oude store 'films' en de oude kb-*-sleutels blijven daarna nog 30 dagen staan als archief (onderhoudArchief).
import { DB_NAAM, DB_VERSIE, OUDE_FILMS, EIGEN, maakStores, V2_PREFS, RESERVE, RESERVE_V2, SNAPSHOT, BLIJFT_BIJ_WISSEN, V3_SINDS, ARCHIEF_SLEUTELS, ARCHIEF_PREFIXEN } from './schema.js';
import { migreerV2, leesV2Prefs, snapshotVan, heeftV2, aantallenVan } from './migrate.js';
import { archiefBesluit } from './archief.js';
import { nu } from './records.js';

let db = null, reserve = false;
const mem = {};   // reserve-modus: records per store (id → record), gespiegeld naar localStorage

const lsLees = (k, def) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? def } catch (e) { return def } };
const leesV2 = films => ({ films, ...leesV2Prefs(k => lsLees(k, null), V2_PREFS) });
/** Na het omzetten: wanneer en hoeveel records ({films, logs, lists}); nodig om het archief later veilig op te ruimen. */
const zetSinds = (aantal, at = Date.now()) => { try { localStorage.setItem(V3_SINDS, JSON.stringify({ at, ...aantal })) } catch (e) {} };

/**
 * Opent de opslag en zet zo nodig de oude gegevens (v2) om.
 * → 'ok' | 'reserve' (IndexedDB werkt niet, dus localStorage) | 'migratie-mislukt' (er is niets veranderd).
 * onBlocked(): een ander tabblad of venster houdt de oude versie open; het openen wacht tot dat dicht is.
 * Let op: binnen de upgrade-transactie niets awaiten, anders sluit IndexedDB hem.
 */
export async function open({ user_id, onBlocked = () => {} }) {
  if (db) { db.close(); db = null; }
  reserve = false;
  let omzetten = false, aantal = null;
  try {
    db = await new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAAM, DB_VERSIE);
      r.onupgradeneeded = e => {
        const d = r.result, tx = r.transaction;
        omzetten = e.oldVersion >= 1 && d.objectStoreNames.contains(OUDE_FILMS);
        maakStores(d, tx);
        if (!omzetten) return;
        const q = tx.objectStore(OUDE_FILMS).getAll();
        q.onsuccess = () => {
          try {
            const ts = nu(), v2 = leesV2(q.result);
            localStorage.setItem(SNAPSHOT, snapshotVan(v2, ts));   // gooit bij een volle opslag → niets omzetten
            const recs = migreerV2(v2, { user_id, ts });
            for (const s of EIGEN) { const st = tx.objectStore(s); recs[s].forEach(x => st.put(x)); }
            aantal = aantallenVan(recs);
          } catch (err) { console.error('Omzetten naar v3 mislukt:', err); tx.abort(); }
        };
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => onBlocked();   // niet opgeven: wacht tot het andere tabblad dicht is
    });
    db.onversionchange = () => db.close();   // een nieuwere versie wil openen: niet in de weg zitten
    if (omzetten && aantal) zetSinds(aantal);
    return 'ok';
  } catch (e) {
    db = null;
    if (omzetten) return 'migratie-mislukt';   // nooit naar de reserve: dan zag je een lege app
    reserve = true;
    return openReserve(user_id);
  }
}

/** Reserve-opslag: eenmalig omzetten uit kb-docs en de kb-*-voorkeuren, met dezelfde snapshotregel. */
function openReserve(user_id) {
  for (const s of EIGEN) mem[s] = new Map();
  try {
    if (localStorage.getItem(RESERVE.films_v3) === null) {
      const v2 = leesV2(lsLees(RESERVE_V2, [])), ts = nu();
      let recs = { films_v3: [], logs: [], lists: [], prefs: [] };
      try {
        if (heeftV2(v2)) { localStorage.setItem(SNAPSHOT, snapshotVan(v2, ts)); recs = migreerV2(v2, { user_id, ts }); }
        for (const s of ['logs', 'lists', 'prefs', 'films_v3']) localStorage.setItem(RESERVE[s], JSON.stringify(recs[s]));   // films_v3 als laatste = 'omgezet'
        if (heeftV2(v2)) zetSinds(aantallenVan(recs));
      } catch (e) { for (const s of EIGEN) localStorage.removeItem(RESERVE[s]); return 'migratie-mislukt'; }
    }
    for (const s of EIGEN) mem[s] = new Map(lsLees(RESERVE[s], []).map(x => [x.id, x]));
  } catch (e) { /* ook localStorage werkt niet: alles blijft leeg, opslaan meldt een fout */ }
  return 'reserve';
}

/** true als IndexedDB niet werkt en localStorage als reserve wordt gebruikt. */
export const isReserve = () => reserve;

const getAll = store => new Promise((res, rej) => {
  const r = db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});

// ---------- eigen gegevens (records) ----------
/** Alle records van een store (van alle gebruikers op dit toestel). */
export async function alleRecords(store) { return reserve ? [...(mem[store] || new Map()).values()] : getAll(store); }

/** De records van één gebruiker, via de index: records van anderen (of van 'lokaal') worden dan niet eens gelezen. */
export async function recordsVan(store, user_id) {
  if (reserve) return [...(mem[store] || new Map()).values()].filter(r => r.user_id === user_id);
  return new Promise((res, rej) => {
    const st = db.transaction(store).objectStore(store);
    // prefs heeft geen index op alleen user_id, wel op [user_id, name]: alle namen van deze gebruiker ([] komt na elke tekst)
    const r = st.indexNames.contains('user_id') ? st.index('user_id').getAll(user_id) : st.index('user_name').getAll(IDBKeyRange.bound([user_id], [user_id, []]));
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}

/** Records bewaren, alles in één transactie: {films_v3: [...], logs: [...], ...}. */
export async function schrijf(per) {
  const stores = Object.keys(per).filter(s => per[s] && per[s].length);
  if (!stores.length) return;
  if (reserve) {
    const nieuw = {};
    for (const s of stores) { const m = new Map(mem[s]); per[s].forEach(x => m.set(x.id, x)); nieuw[s] = m; }
    for (const s of stores) localStorage.setItem(RESERVE[s], JSON.stringify([...nieuw[s].values()]));
    Object.assign(mem, nieuw);
    return;
  }
  await new Promise((res, rej) => {
    const t = db.transaction(stores, 'readwrite');
    for (const s of stores) { const st = t.objectStore(s); per[s].forEach(x => st.put(x)); }
    t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abort'));
  });
}

/** Records echt weghalen (sync: zelfde film met een ander id, opgeruimde tombstones): {store: [ids]}. */
export async function verwijder(per) {
  const stores = Object.keys(per).filter(s => per[s] && per[s].length);
  if (!stores.length) return;
  if (reserve) {
    for (const s of stores) { const m = new Map(mem[s]); per[s].forEach(id => m.delete(id)); localStorage.setItem(RESERVE[s], JSON.stringify([...m.values()])); mem[s] = m; }
    return;
  }
  await new Promise((res, rej) => {
    const t = db.transaction(stores, 'readwrite');
    for (const s of stores) { const st = t.objectStore(s); per[s].forEach(id => st.delete(id)); }
    t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abort'));
  });
}

/** Schrijven en weghalen in één transactie (overzetten naar een account: nooit half). */
export async function wissel({ schrijf: nieuw = {}, weg = {} }) {
  const stores = [...new Set([...Object.keys(nieuw), ...Object.keys(weg)])].filter(s => (nieuw[s] || []).length || (weg[s] || []).length);
  if (!stores.length) return;
  if (reserve) {
    const m2 = {};
    for (const s of stores) { const m = new Map(mem[s]); (weg[s] || []).forEach(id => m.delete(id)); (nieuw[s] || []).forEach(x => m.set(x.id, x)); m2[s] = m; }
    for (const s of stores) localStorage.setItem(RESERVE[s], JSON.stringify([...m2[s].values()]));
    Object.assign(mem, m2);
    return;
  }
  await new Promise((res, rej) => {
    const t = db.transaction(stores, 'readwrite');
    for (const s of stores) { const st = t.objectStore(s); (weg[s] || []).forEach(id => st.delete(id)); (nieuw[s] || []).forEach(x => st.put(x)); }
    t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abort'));
  });
}

/**
 * Alles wissen, echt (niet zacht): alle eigen gegevens, het archief (oude store 'films', kb-voor-v3)
 * en alle kb-*-sleutels, behalve BLIJFT_BIJ_WISSEN. De TMDB-cache blijft staan.
 */
export async function wisAlles() {
  if (!reserve && db) {
    await new Promise((res, rej) => {
      const namen = [...EIGEN, ...(db.objectStoreNames.contains(OUDE_FILMS) ? [OUDE_FILMS] : [])];
      const t = db.transaction(namen, 'readwrite'); namen.forEach(n => t.objectStore(n).clear());
      t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abort'));
    });
  }
  for (const s of EIGEN) mem[s] = new Map();
  const weg = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^kb3?-/.test(k) && !BLIJFT_BIJ_WISSEN.includes(k)) weg.push(k); }
  weg.forEach(k => localStorage.removeItem(k));
}

// ---------- v2-archief ----------
const archiefSleutels = () => {
  const l = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && (ARCHIEF_SLEUTELS.includes(k) || ARCHIEF_PREFIXEN.some(p => k.startsWith(p)))) l.push(k); }
  return l;
};
const heeftOudeStore = () => !reserve && db && db.objectStoreNames.contains(OUDE_FILMS);
const oudeFilms = () => (heeftOudeStore() ? getAll(OUDE_FILMS) : Promise.resolve(reserve ? lsLees(RESERVE_V2, []) : []));
const tel = s => (reserve ? Promise.resolve((mem[s] || new Map()).size)
  : new Promise((res, rej) => { const r = db.transaction(s).objectStore(s).count(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));

/**
 * Bij elke start: 30 dagen na het omzetten het v2-archief opruimen (oude store leegmaken, archiefsleutels en
 * kb-v3-sinds weg), maar alleen als v3 minstens zoveel records heeft als het omzetten opleverde (zacht
 * verwijderde tellen mee). Anders niets doen en een waarschuwing in de console. Toestellen die al omgezet
 * waren zonder kb-v3-sinds krijgen die nu, met de aantallen van een proef-omzetting van het archief.
 * → 'geen' (geen archief) | 'wachten' | 'opruimen' | 'te-weinig' | 'onbekend'
 */
export async function onderhoudArchief(nu = Date.now()) {
  if (!db && !reserve) return 'geen';
  const sinds = lsLees(V3_SINDS, null);
  if (!sinds) {
    const oud = await oudeFilms();
    if (!oud.length && !archiefSleutels().length) return 'geen';
    zetSinds(aantallenVan(migreerV2(leesV2(oud), { user_id: 'tel', ts: new Date(nu).toISOString() })), nu);
    return 'wachten';
  }
  const v3 = { films: await tel('films_v3'), logs: await tel('logs'), lists: await tel('lists') };
  const besluit = archiefBesluit(sinds, v3, nu);
  if (besluit === 'te-weinig' || besluit === 'onbekend') console.warn('v2-archief niet opgeruimd (' + besluit + '): omgezet', sinds, 'nu in v3', v3);
  if (besluit !== 'opruimen') return besluit;
  if (heeftOudeStore()) await new Promise((res, rej) => {
    const t = db.transaction(OUDE_FILMS, 'readwrite'); t.objectStore(OUDE_FILMS).clear();
    t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abort'));
  });
  [...archiefSleutels(), V3_SINDS].forEach(k => localStorage.removeItem(k));
  return 'opruimen';
}

// ---------- TMDB-cache (geen eigen gegevens, wordt nooit gesynchroniseerd) ----------
export async function allMeta() { return reserve ? lsLees('kb-meta', []) : getAll('meta'); }
/** TMDB-cache: records weghalen (6-maandenregel). Raakt alleen de store 'meta'. */
export function delMeta(ids, alles) {
  if (reserve) { try { localStorage.setItem('kb-meta', JSON.stringify(alles())) } catch (e) {} return Promise.resolve(); }
  return new Promise(res => {
    const t = db.transaction('meta', 'readwrite'); const st = t.objectStore('meta');
    ids.forEach(id => st.delete(id)); t.oncomplete = res; t.onerror = res; t.onabort = res;
  });
}
export function putMeta(list, alles) {
  if (reserve) { try { localStorage.setItem('kb-meta', JSON.stringify(alles())) } catch (e) {} return Promise.resolve(); }
  return new Promise(res => {
    const t = db.transaction('meta', 'readwrite'); const st = t.objectStore('meta');
    list.forEach(m => st.put(m)); t.oncomplete = res; t.onerror = res; t.onabort = res;
  });
}

/** Vraag de browser de opslag niet zomaar op te ruimen. */
let persistGevraagd = false;
export async function askPersist() {
  if (persistGevraagd) return; persistGevraagd = true;
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}
}
