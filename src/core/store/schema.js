// Vorm van de lokale database 'kijkboek' (versie 3). Eén plek, zodat opslag en tests hetzelfde gebruiken.
//
// Elk eigen record heeft: id (uuid), user_id, created_at, updated_at, deleted_at (null of ISO-tijd)
// en dirty (1 = nog niet gesynchroniseerd, 0 = wel). dirty is 0/1 en geen true/false, omdat
// IndexedDB booleans niet kan indexeren.
//
// De oude store 'films' (versie 2, sleutel 'key') is het archief: er wordt niet meer naar geschreven.
// 30 dagen na het omzetten wordt hij geleegd (zie archief.js); 'Alles wissen' maakt hem meteen leeg.
// De store zelf blijft bestaan: het omzetten leest hem nog op toestellen die later van v2 komen.

export const DB_NAAM = 'kijkboek';
/** Verhogen mag alleen om iets toe te voegen (een store, een index). Een nieuwe vorm krijgt een nieuwe store, de oude blijft staan: een oudere versie
 *  van de app moet er ook mee verder kunnen (openen.js), want de website kan teruggezet worden en een oud tabblad blijft soms dagen open. */
export const DB_VERSIE = 3;
export const OUDE_FILMS = 'films';

/** Stores met hun sleutel en indexen: [naam, sleutelpad, {unique}]. */
export const STORES = {
  films_v3: { keyPath: 'id', indexes: [['user_key', ['user_id', 'key'], { unique: true }], ['user_id', 'user_id'], ['dirty', 'dirty']] },
  logs: { keyPath: 'id', indexes: [['film_key', 'film_key'], ['user_id', 'user_id'], ['dirty', 'dirty']] },
  lists: { keyPath: 'id', indexes: [['user_id', 'user_id'], ['dirty', 'dirty']] },
  prefs: { keyPath: 'id', indexes: [['user_name', ['user_id', 'name'], { unique: true }], ['dirty', 'dirty']] },
  meta: { keyPath: 'id', indexes: [] }   // TMDB-cache: geen eigen gegevens, nooit gesynchroniseerd
};
/** De stores met eigen gegevens (gaan met de sync naar je account). */
export const EIGEN = ['films_v3', 'logs', 'lists', 'prefs'];

/** Maakt ontbrekende stores en indexen aan (alleen binnen een upgrade-transactie). */
export function maakStores(db, tx) {
  for (const [naam, def] of Object.entries(STORES)) {
    const st = db.objectStoreNames.contains(naam) ? tx.objectStore(naam) : db.createObjectStore(naam, { keyPath: def.keyPath });
    for (const [idx, pad, opt] of def.indexes) if (!st.indexNames.contains(idx)) st.createIndex(idx, pad, opt || {});
  }
}

// ---------- localStorage ----------
/** Voorkeuren zoals de oude app (v2) ze in localStorage bewaarde. */
export const V2_PREFS = { lijsten: 'kb-lijsten', mensen: 'kb-mensen', diensten: 'kb-services', swipeNee: 'kb-swipe-nee' };
/** Reserve-opslag (als IndexedDB niet werkt): per store één sleutel. */
export const RESERVE = { films_v3: 'kb3-films', logs: 'kb3-logs', lists: 'kb3-lists', prefs: 'kb3-prefs' };
export const RESERVE_V2 = 'kb-docs';
/** Kopie van alle v2-gegevens, gemaakt vlak vóór het omzetten. */
export const SNAPSHOT = 'kb-voor-v3';
/** Wanneer is er omgezet, en hoeveel records leverde dat op: {at, films, logs, lists}. */
export const V3_SINDS = 'kb-v3-sinds';
/** Het archief in localStorage (van de oude app); weg 30 dagen na het omzetten. */
export const ARCHIEF_SLEUTELS = ['kb-docs', 'kb-lijsten', 'kb-mensen', 'kb-services', 'kb-swipe-nee', 'kb-lists', 'kb-tmdb'];
export const ARCHIEF_PREFIXEN = ['kb-voor-', 'kb-fix-'];
export const ARCHIEF_DAGEN = 30;
/** Blijft staan bij 'Alles wissen': de TMDB-cache van de reserve-opslag (geen eigen gegevens). */
export const BLIJFT_BIJ_WISSEN = ['kb-meta', 'kb-account'];   // kb-account: wie er is ingelogd (core/auth); wissen is niet uitloggen
