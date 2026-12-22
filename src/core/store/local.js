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

let db = null, reserve = false, bezigOpenen = null;
const mem = {};   // reserve-modus: records per store (id → record), gespiegeld naar localStorage
/** Lukt openen niet meteen, dan nog twee keer na een korte pauze: pas daarna de reserve (die is leeg, dus dat zie je). */
export const HEROPEN = { pogingen: 3, pauze: 250 };
const slaap = ms => new Promise(r => setTimeout(r, ms));

// ---------- de verbinding ----------
// iOS kan het opslagproces van WebKit beëindigen terwijl de app open blijft (weinig geheugen, app even op de achtergrond). De
// verbinding is dan weg en elke transactie mislukt: zonder dit bewaarde de app niets meer tot je hem helemaal afsloot.
function onthoudVerbinding(d) {
  db = d;
  const weg = () => { if (db === d) db = null };
  d.onclose = weg;
  d.onversionchange = () => { d.close(); weg() };   // een nieuwere versie wil openen: niet in de weg zitten
}
/** Opnieuw openen. Bestaat de opslag niet meer (of nog in de oude vorm), dan niets aanmaken: dat doet open() bij de volgende start. */
function heropen() {
  return bezigOpenen ||= new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAAM, DB_VERSIE);
    r.onupgradeneeded = () => r.transaction.abort();
    r.onsuccess = () => { onthoudVerbinding(r.result); res() };
    r.onerror = () => rej(r.error);
  }).finally(() => { bezigOpenen = null });
}
const isVerbroken = e => !!e && (e.name === 'InvalidStateError' || e.name === 'UnknownError');
/**
 * Eén transactie. doe(t) zet de verzoeken erin; geeft het een verzoek terug, dan is de uitkomst daarvan het antwoord. Was de
 * verbinding weg, dan opnieuw openen en overdoen (alles gaat op id, dus twee keer uitvoeren geeft hetzelfde als één keer).
 */
async function transactie(stores, modus, doe) {
  for (let poging = 1; ; poging++) {
    let met = null;
    try {
      if (!db) await heropen();
      met = db;
      return await new Promise((res, rej) => {
        const t = met.transaction(stores, modus); let vraag;
        t.oncomplete = () => res(vraag ? vraag.result : undefined);
        t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abort'));
        try { vraag = doe(t) } catch (e) { rej(e); t.abort() }   // iets dat niet te bewaren is: dan niets, nooit de helft
      });
    } catch (e) {
      if (poging > 1 || !isVerbroken(e)) throw e;
      if (met && db === met) { db = null; try { met.close() } catch (x) {} }
    }
  }
}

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
  for (let poging = 1; ; poging++) {
    const uit = await openEnZetOm(user_id, onBlocked);
    if (uit) return uit;
    if (typeof indexedDB === 'undefined' || poging >= HEROPEN.pogingen) break;
    await slaap(HEROPEN.pauze * poging);
  }
  reserve = true;
  return openReserve(user_id);
}

/** Eén poging. → 'ok' | 'migratie-mislukt' | '' (IndexedDB doet het nu niet). */
async function openEnZetOm(user_id, onBlocked) {
  let omzetten = false, aantal = null;
  try {
    onthoudVerbinding(await new Promise((res, rej) => {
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
    }));
    if (omzetten && aantal) zetSinds(aantal);
    return 'ok';
  } catch (e) {
    db = null;
    return omzetten ? 'migratie-mislukt' : '';   // bij omzetten nooit naar de reserve: dan zag je een lege app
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

const getAll = store => transactie(store, 'readonly', t => t.objectStore(store).getAll());

// ---------- eigen gegevens (records) ----------
/** Alle records van een store (van alle gebruikers op dit toestel). */
export async function alleRecords(store) { return reserve ? [...(mem[store] || new Map()).values()] : getAll(store); }

/** De records van één gebruiker, via de index: records van anderen (of van 'lokaal') worden dan niet eens gelezen. */
export async function recordsVan(store, user_id) {
  if (reserve) return [...(mem[store] || new Map()).values()].filter(r => r.user_id === user_id);
  return transactie(store, 'readonly', t => {
    const st = t.objectStore(store);
    // prefs heeft geen index op alleen user_id, wel op [user_id, name]: alle namen van deze gebruiker ([] komt na elke tekst)
    return st.indexNames.contains('user_id') ? st.index('user_id').getAll(user_id) : st.index('user_name').getAll(IDBKeyRange.bound([user_id], [user_id, []]));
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
  await transactie(stores, 'readwrite', t => { for (const s of stores) { const st = t.objectStore(s); per[s].forEach(x => st.put(x)) } });
}

/** Records echt weghalen (sync: zelfde film met een ander id, opgeruimde tombstones): {store: [ids]}. */
export async function verwijder(per) {
  const stores = Object.keys(per).filter(s => per[s] && per[s].length);
  if (!stores.length) return;
  if (reserve) {
    for (const s of stores) { const m = new Map(mem[s]); per[s].forEach(id => m.delete(id)); localStorage.setItem(RESERVE[s], JSON.stringify([...m.values()])); mem[s] = m; }
    return;
  }
  await transactie(stores, 'readwrite', t => { for (const s of stores) { const st = t.objectStore(s); per[s].forEach(id => st.delete(id)) } });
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
  await transactie(stores, 'readwrite', t => {
    for (const s of stores) { const st = t.objectStore(s); (weg[s] || []).forEach(id => st.delete(id)); (nieuw[s] || []).forEach(x => st.put(x)) }
  });
}

/**
 * Alles wissen, echt (niet zacht): alle eigen gegevens, het archief (oude store 'films', kb-voor-v3)
 * en alle kb-*-sleutels, behalve BLIJFT_BIJ_WISSEN. De TMDB-cache blijft staan.
 */
export async function wisAlles() {
  if (!reserve) {
    const namen = [...EIGEN, ...(await heeftOudeStore() ? [OUDE_FILMS] : [])];
    await transactie(namen, 'readwrite', t => namen.forEach(n => t.objectStore(n).clear()));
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
async function heeftOudeStore() { if (reserve) return false; if (!db) await heropen(); return db.objectStoreNames.contains(OUDE_FILMS) }
const oudeFilms = async () => (reserve ? lsLees(RESERVE_V2, []) : await heeftOudeStore() ? getAll(OUDE_FILMS) : []);
const tel = async s => (reserve ? (mem[s] || new Map()).size : transactie(s, 'readonly', t => t.objectStore(s).count()));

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
  if (await heeftOudeStore()) await transactie(OUDE_FILMS, 'readwrite', t => { t.objectStore(OUDE_FILMS).clear() });
  [...archiefSleutels(), V3_SINDS].forEach(k => localStorage.removeItem(k));
  return 'opruimen';
}

// ---------- TMDB-cache (geen eigen gegevens, wordt nooit gesynchroniseerd) ----------
export async function allMeta() { return reserve ? lsLees('kb-meta', []) : getAll('meta'); }
// Mislukt het bewaren of weghalen (opslag vol), dan is dat niet erg: de gegevens zijn opnieuw op te halen. Nooit een fout dus.
const bewaarMeta = alles => { try { localStorage.setItem('kb-meta', JSON.stringify(alles())) } catch (e) {} };
const metMeta = doe => transactie('meta', 'readwrite', t => { doe(t.objectStore('meta')) }).catch(() => {});
/** TMDB-cache: records weghalen (6-maandenregel). Raakt alleen de store 'meta'. */
export async function delMeta(ids, alles) { if (reserve) bewaarMeta(alles); else await metMeta(st => ids.forEach(id => st.delete(id))) }
export async function putMeta(list, alles) { if (reserve) bewaarMeta(alles); else await metMeta(st => list.forEach(m => st.put(m))) }

/** Vraag de browser de opslag niet zomaar op te ruimen. */
let persistGevraagd = false;
export async function askPersist() {
  if (persistGevraagd) return; persistGevraagd = true;
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}
}
