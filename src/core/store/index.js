// De ENIGE ingang voor de eigen gegevens van de gebruiker (films/cijfers/kijkbeurten, lijsten, voorkeuren).
// Offline-first: alles staat in een lokale cache; schrijven gaat eerst lokaal, later synchroniseert
// sync.js op de achtergrond met Supabase. Schermen merken wijzigingen via subscribe().
//
// Afspraken:
// - Schrijven is async (geeft een Promise): straks kan er sync/netwerk achter zitten.
// - Lezen uit de lokale cache is direct (synchroon): de gegevens staan altijd lokaal klaar.
// - Gedeelde live gegevens (chat, groepen, vriendschappen) horen hier NIET: zie core/realtime.
//
// Nu nog bovenop de huidige opslag (zie local.js). In stap 6 krijgen records id, user_id,
// updated_at, deleted_at en dirty, en worden kijkbeurten en lijsten eigen records.
import * as local from './local.js';
import { getUser } from '../auth/index.js';
import { startSync } from './sync.js';

const films = new Map();            // key ('m'+filmId) → film-document, voor de ingelogde gebruiker
const metaReserve = new Map();      // alleen in reserve-modus: TMDB-cache in het geheugen
const prefCache = new Map();
const listeners = new Set();
let user = null;

// voorkeuren die bij de gebruiker horen (worden later ook gesynchroniseerd)
const PREFS = { lijsten: 'kb-lijsten', mensen: 'kb-mensen', diensten: 'kb-services', swipeNee: 'kb-swipe-nee' };
const prefKey = name => { const k = PREFS[name]; if (!k) throw new Error('Onbekende voorkeur: ' + name); return k; };

function emit(e) { for (const f of listeners) { try { f(e) } catch (err) { console.error(err) } } }
const alleFilms = () => [...films.values()];

export const store = {
  /** Opent de opslag en laadt de gegevens van de ingelogde gebruiker in de cache. */
  async init() {
    user = await getUser();
    await local.open();
    films.clear();
    let filmsOk = true;
    try { for (const d of await local.allFilms()) if (d && d.key) films.set(d.key, d); } catch (e) { filmsOk = false; }
    startSync();
    emit({ type: 'init' });
    return { filmsOk };
  },

  films: {
    /** De cache zelf (alleen lezen). Tijdelijk ook gebruikt als S.docs door de oude code. */
    cache: films,
    get: key => films.get(key),
    has: key => films.has(key),
    all: alleFilms,
    /** Eén film bewaren: eerst in de cache, dan op het toestel. */
    async put(d) { films.set(d.key, d); await local.putFilm(d, alleFilms); emit({ type: 'films', keys: [d.key] }); },
    /** Eén film weghalen. (Vanaf stap 6: zacht verwijderen met deleted_at.) */
    async remove(key) { films.delete(key); await local.delFilm(key, alleFilms); emit({ type: 'films', keys: [key] }); },
    /** Veel films tegelijk (import, herstel): eerst op het toestel, pas daarna in de cache. */
    async putMany(list) {
      await local.putFilms(list, () => { const m = new Map(films); list.forEach(d => m.set(d.key, d)); return [...m.values()]; });
      list.forEach(d => films.set(d.key, d));
      emit({ type: 'films', keys: list.map(d => d.key) });
    },
    /** Alles wissen. De cache wordt ook geleegd als het wissen op het toestel mislukt. */
    async clear() { try { await local.clearFilms(() => []); } finally { films.clear(); emit({ type: 'films', keys: null }); } }
  },

  /** TMDB-gegevens (titels, posters, details). Geen eigen gegevens: wordt nooit gesynchroniseerd. */
  tmdbCache: {
    async all() { const l = await local.allMeta(); if (local.isReserve()) l.forEach(m => metaReserve.set(m.id, m)); return l; },
    putMany(list) {
      if (local.isReserve()) list.forEach(m => metaReserve.set(m.id, m));
      return local.putMeta(list, () => [...metaReserve.values()].filter(m => films.has('m' + m.id)));
    }
  },

  prefs: {
    /** Voorkeur uit de cache (direct). Namen: lijsten, mensen, diensten, swipeNee. */
    get(name, def) {
      if (!prefCache.has(name)) prefCache.set(name, local.readPref(prefKey(name), def));
      return prefCache.get(name) ?? def;
    },
    /** Voorkeur bewaren. */
    async set(name, value) { store.prefs.setSync(name, value); },
    /** Alleen voor de oude code die direct wil weten of het lukte (verdwijnt in stap 5). Gooit bij een fout. */
    setSync(name, value) { local.writePref(prefKey(name), value); prefCache.set(name, value); emit({ type: 'prefs', name }); }
  },

  /** Luister naar wijzigingen ({type:'init'|'films'|'prefs', ...}). Geeft een stop-functie terug. */
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  /** Al je gegevens in één object ('Mijn gegevens downloaden', AVG). Zelfde vorm als de backup (versie 2). */
  exportAll() {
    return {
      app: 'KijkBoek', versie: 2, gemaakt: new Date().toISOString(),
      films: alleFilms(), lijsten: store.prefs.get('lijsten', []),
      diensten: store.prefs.get('diensten', []), mensen: store.prefs.get('mensen', [])
    };
  },

  /** Stand van zaken: waar staat het, online, sync, wie. */
  status() {
    return { opslag: local.isReserve() ? 'reserve' : 'toestel', online: navigator.onLine, sync: 'uit', gebruiker: user && user.id };
  },

  askPersist: local.askPersist
};
