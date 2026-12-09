// Vorm van de lokale database 'kijkboek' (versie 3). Eén plek, zodat opslag en tests hetzelfde gebruiken.
//
// Elk eigen record heeft: id (uuid), user_id, created_at, updated_at, deleted_at (null of ISO-tijd)
// en dirty (1 = nog niet gesynchroniseerd, 0 = wel). dirty is 0/1 en geen true/false, omdat
// IndexedDB booleans niet kan indexeren.
//
// De oude store 'films' (versie 2, sleutel 'key') blijft als archief staan tot stap 9;
// er wordt niet meer naar geschreven. 'Alles wissen' maakt hem wel leeg.

export const DB_NAAM = 'kijkboek';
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
/** De stores met eigen gegevens (worden later gesynchroniseerd). */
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
/** Blijven staan bij 'Alles wissen': anders draaien de herstelacties opnieuw op een backup-import. */
export const BLIJFT_BIJ_WISSEN = ['kb-fix-lb1', 'kb-fix-rw1', 'kb-fix-sterren1', 'kb-meta'];
