// De ENIGE ingang voor de eigen gegevens van de gebruiker (films/cijfers/kijkbeurten, lijsten, voorkeuren).
// Offline-first: alles staat in een lokale cache; schrijven gaat eerst lokaal, later synchroniseert
// sync.js op de achtergrond met Supabase. Schermen merken wijzigingen via subscribe().
//
// Afspraken:
// - Schrijven is async (geeft een Promise): straks kan er sync/netwerk achter zitten.
// - Lezen uit de lokale cache is direct (synchroon): de gegevens staan altijd lokaal klaar.
// - Gedeelde live gegevens (chat, groepen, vriendschappen) horen hier NIET: zie core/gedeeld.
//
// Bewaard worden records (id, user_id, created_at, updated_at, deleted_at, dirty; zie records.js).
// Schermen krijgen filmdocumenten zoals altijd ({key, id, t, rating, logs: [...]}); de store zet om.
// Weghalen is zacht (deleted_at), behalve 'Alles wissen'. Schrijven gaat op volgorde (één rij),
// zodat elke wijziging wordt vergeleken met wat echt op het toestel staat.
import * as local from './local.js';
import { getUser } from '../auth/index.js';
import { startSync, naWijziging, syncNow, binnenTijd } from './sync.js';
import { adopteer, tel } from './adopt.js';
import { syncCursors, wisCursors, verwijderVan } from './accountopslag.js';
import { bewaarKopie, wisKopie, wisKopieVan } from './kopie.js';
import { ruimAndereAccountsOp, ruimKopieOp, gooiGeweigerdWeg } from './onderhoud.js';
import { maakTmdbCache } from './tmdbcache.js';
import { LOKAAL } from '../auth/local.js';
import { exportVan } from './export.js';
import {
  nu, isUuid, nieuwId, docVan, filmWijzigingen, zachtWeg, zelfdeInhoud,
  lijstRecord, lijstVan, opAangemaakt, aangemaaktLijst, voorkeurRecord
} from './records.js';

const films = new Map();      // key ('m'+filmId) → filmdocument (niet verwijderd), voor de ingelogde gebruiker
const filmRecs = new Map();   // key → film-record (ook zacht verwijderde)
const logRecs = new Map();    // film_key → Map(id → kijkbeurt-record)
const lijsten = new Map();    // id → lijst (niet verwijderd)
const lijstRecs = new Map();  // id → lijst-record
const prefs = new Map();      // naam → waarde
const prefRecs = new Map();   // naam → voorkeur-record
const listeners = new Set();
let user = null, toestand = 'dicht';   // 'toestel' | 'reserve' | 'niet-klaar'
let laatsteSync = null, stopSync = () => {}, geweigerd = [];   // geweigerd: wat de server in de laatste ronde weigerde
export const STOP_WACHT = { ms: 5000 };   // stoppen wacht hooguit zo lang op een lopende ronde (die schrijft daarna niets meer)

const PREFS = ['mensen', 'diensten', 'swipeNee', 'mascotte'];   // mascotte: gekozen maatje (features/mascotte)
const checkPref = name => { if (!PREFS.includes(name)) throw new Error('Onbekende voorkeur: ' + name); };
function emit(e) { for (const f of listeners) { try { f(e) } catch (err) { console.error(err) } } }
const alleFilms = () => [...films.values()];
const logsVan = key => { let m = logRecs.get(key); if (!m) logRecs.set(key, m = new Map()); return m; };
function klaar() { if (toestand === 'niet-klaar') throw new Error('De opslag is niet klaar: omzetten naar v3 is mislukt.'); }

// Eén rij voor alle schrijfacties: de volgende begint pas als de vorige klaar is.
let rij = Promise.resolve();
function inRij(fn) { const p = rij.then(fn); rij = p.catch(() => {}); return p; }

function legen() { [films, filmRecs, logRecs, lijsten, lijstRecs, prefs, prefRecs].forEach(m => m.clear()); }

/** Records van het toestel in de cache laden. Eerst alles lezen, dan in één keer wisselen: nooit even een lege cache. */
async function laden() {
  const mijn = x => x && x.user_id === user.id;
  const [fr, lr, li, pr] = await Promise.all(['films_v3', 'logs', 'lists', 'prefs'].map(s => local.alleRecords(s)));
  legen();
  for (const l of lr.filter(mijn)) logsVan(l.film_key).set(l.id, l);
  // op key-volgorde, zoals de oude opslag: bij gelijke sorteerwaarde blijven schermen dezelfde volgorde tonen
  fr.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  for (const f of fr.filter(mijn)) { filmRecs.set(f.key, f); if (!f.deleted_at) films.set(f.key, docVan(f, [...logsVan(f.key).values()])); }
  for (const L of li.filter(mijn)) { lijstRecs.set(L.id, L); if (!L.deleted_at) lijsten.set(L.id, lijstVan(L)); }
  for (const p of pr.filter(mijn)) { prefRecs.set(p.name, p); if (!p.deleted_at) prefs.set(p.name, p.value); }
}

/** Filmdocumenten bewaren (binnen de rij): vergelijken, schrijven, en pas daarna de records bijwerken.
 *  → true als er iets is dat naar de server moet (anders is een sync-ronde niet nodig). */
async function bewaarFilms(docs) {
  const ts = nu(), ws = docs.map(d => filmWijzigingen(d, { film: filmRecs.get(d.key), logs: logsVan(d.key) }, user.id, ts));
  await local.schrijf({ films_v3: ws.map(w => w.film).filter(Boolean), logs: ws.flatMap(w => w.logs) });
  for (const w of ws) { if (w.film) filmRecs.set(w.film.key, w.film); for (const l of w.logs) logsVan(l.film_key).set(l.id, l); }
  return ws.some(w => (w.film && w.film.dirty) || w.logs.length);
}
async function bewaarLijsten(Ls) {
  const ts = nu(), recs = Ls.map(L => lijstRecord(L, lijstRecs.get(L.id), user.id, ts)).filter(r => !lijstRecs.get(r.id) || !zelfdeInhoud(lijstRecs.get(r.id), r));
  await local.schrijf({ lists: recs });
  recs.forEach(r => lijstRecs.set(r.id, r));
}
const lijstAangemaakt = L => (lijstRecs.get(L.id) || {}).created_at || aangemaaktLijst(L, nu());

export const store = {
  /** Opent de opslag (zet zo nodig v2 om) en laadt de gegevens van de ingelogde gebruiker in de cache. */
  async init({ onBlocked } = {}) {
    user = await getUser();
    const r = await local.open({ user_id: user.id, onBlocked });
    local.askPersist();
    legen();
    if (r === 'migratie-mislukt') { toestand = 'niet-klaar'; emit({ type: 'init' }); return { filmsOk: false, reden: 'migratie' }; }
    toestand = r === 'reserve' ? 'reserve' : 'toestel';
    let filmsOk = true;
    try { await laden(); } catch (e) { filmsOk = false; }
    // v2-archief: 30 dagen na het omzetten opruimen (alleen als alles goed geladen is; op de achtergrond)
    if (filmsOk) local.onderhoudArchief().catch(e => console.warn('Archief-onderhoud mislukt:', e));
    if (filmsOk) ruimKopieOp(user.id, telNu()).catch(e => console.warn('Kopie opruimen mislukt:', e));
    emit({ type: 'init' });   // de sync start pas na het inloggen (core/sessie.js → koppelSync)
    return { filmsOk };
  },

  films: {
    /** De cache zelf (alleen lezen). Ook gebruikt als S.docs. */
    cache: films,
    get: key => films.get(key),
    has: key => films.has(key),
    all: alleFilms,
    /** Eén film bewaren: eerst in de cache, dan op het toestel. Kijkbeurten zonder id krijgen er een. */
    async put(d) {
      klaar(); films.set(d.key, d);
      await inRij(() => bewaarFilms([d])); films.set(d.key, d);   // opnieuw: een sync kan intussen herladen hebben
    emit({ type: 'films', keys: [d.key] }); naWijziging();
    },
    /** Eén film weghalen (zacht: hij en zijn kijkbeurten krijgen deleted_at). */
    async remove(key) {
      klaar(); films.delete(key);
      await inRij(async () => {
        const f = filmRecs.get(key); if (!f || f.deleted_at) return;
        const ts = nu(), weg = { films_v3: [zachtWeg(f, ts)], logs: [...logsVan(key).values()].filter(l => !l.deleted_at).map(l => zachtWeg(l, ts)) };
        await local.schrijf(weg);
        filmRecs.set(key, weg.films_v3[0]); weg.logs.forEach(l => logsVan(key).set(l.id, l));
      });
      films.delete(key); emit({ type: 'films', keys: [key] }); naWijziging();
    },
    /** Veel films tegelijk (import, herstel): eerst op het toestel, pas daarna in de cache. */
    async putMany(list) {
      klaar();
      const uniek = [...new Map(list.map(d => [d.key, d])).values()];   // zelfde film twee keer: de laatste telt
      const versturen = await inRij(() => bewaarFilms(uniek));
      uniek.forEach(d => films.set(d.key, d));
      emit({ type: 'films', keys: uniek.map(d => d.key) }); if (versturen) naWijziging();   // alleen nieuwe titels van TMDB: geen sync nodig
    }
  },

  lists: {
    /** Je lijsten, nieuwste eerst (op created_at). */
    all: () => [...lijsten.values()].sort((a, b) => opAangemaakt({ created_at: lijstAangemaakt(a) }, { created_at: lijstAangemaakt(b) })),
    get: id => lijsten.get(id),
    /** Lijst bewaren. Een lijst zonder geldige uuid (oude id) krijgt er een. */
    async put(L) { return store.lists.putMany([L]); },
    async putMany(Ls) {
      klaar();
      for (const L of Ls) { if (!isUuid(L.id)) L.id = nieuwId(); lijsten.set(L.id, L); }
      emit({ type: 'lists' });
      await inRij(() => bewaarLijsten(Ls)); Ls.forEach(L => lijsten.set(L.id, L)); naWijziging();
    },
    /** Lijst weghalen (zacht). */
    async remove(id) {
      klaar(); lijsten.delete(id); emit({ type: 'lists' });
      await inRij(async () => {
        const r = lijstRecs.get(id); if (!r || r.deleted_at) return;
        const weg = zachtWeg(r, nu()); await local.schrijf({ lists: [weg] }); lijstRecs.set(id, weg);
      });
      lijsten.delete(id); naWijziging();
    }
  },

  /** TMDB-gegevens (titels, posters, details). Geen eigen gegevens: wordt nooit gesynchroniseerd (tmdbcache.js). */
  tmdbCache: maakTmdbCache(key => films.has(key)),

  prefs: {
    /** Voorkeur uit de cache (direct). Namen: mensen, diensten, swipeNee, mascotte. */
    get(name, def) { checkPref(name); const v = prefs.get(name); return v ?? def; },
    /** Voorkeur bewaren: de cache meteen, het toestel daarna. Mislukt het, dan wordt de Promise afgewezen. */
    async set(name, value) {
      checkPref(name); klaar();
      prefs.set(name, value); emit({ type: 'prefs', name });
      await inRij(async () => {
        const r = voorkeurRecord(name, value, prefRecs.get(name), user.id, nu());
        await local.schrijf({ prefs: [r] }); prefRecs.set(name, r);
      });
      prefs.set(name, value); naWijziging();
    }
  },

  /**
   * Alles wissen, echt (niet zacht): films, kijkbeurten, lijsten, voorkeuren, het archief van v2
   * en de kb-*-sleutels (zie local.wisAlles). De cache wordt ook geleegd als het wissen op het toestel mislukt.
   */
  async wisAlles() {
    klaar();
    try { await inRij(() => local.wisAlles()); await wisKopie(); } finally { legen(); emit({ type: 'wis' }); }
  },

  /** Luister naar wijzigingen ({type:'init'|'films'|'lists'|'prefs'|'wis'|'sync', ...}). Geeft een stop-functie terug. */
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  /** Al je gegevens in één object (Mijn gegevens downloaden, backup): zie export.js. */
  exportAll: () => exportVan(store),

  /** Stand van zaken: waar staat het ('toestel' | 'reserve' | 'niet-klaar'), online, sync, wie. */
  status() {
    const vuil = [...filmRecs.values(), ...[...logRecs.values()].flatMap(m => [...m.values()]), ...lijstRecs.values(), ...prefRecs.values()].filter(r => r.dirty).length;
    return { opslag: toestand, online: navigator.onLine, sync: laatsteSync ? 'aan' : 'uit', gebruiker: user && user.id, nietVerstuurd: vuil, geweigerd: geweigerd.length, laatsteSync };
  },

  /**
   * Bij de eerste login (fase 1): de lokale gegevens overzetten naar `account` (eerst een kopie; met de server
   * samenvoegen als het account al gegevens heeft). Daarna is dit account de gebruiker van de cache.
   * → {overgezet, samengevoegd, fout?}; bij fout 'kopie' is er niets veranderd en blijft de app lokaal.
   */
  async zetOverNaar(account, server) {
    klaar();
    const vanLokaal = r => r && r.user_id === LOKAAL.id;
    const uit = await adopteer({
      lokaal: { alle: async s => (await local.alleRecords(s)).filter(vanLokaal), wissel: local.wissel, rij: inRij },
      server,
      kopie: { bewaar: bewaarKopie }
    }, account);
    if (uit.fout) return uit;
    user = { id: account, lokaal: false };
    await inRij(laden); emit({ type: 'sync', omlaag: uit.overgezet });
    return uit;
  },

  /** Account wordt de gebruiker van de cache, zonder over te zetten (de lokale gegevens blijven apart staan). */
  async wisselNaar(account) {
    user = { id: account, lokaal: false }; geweigerd = [];
    await inRij(laden); emit({ type: 'sync', omlaag: 1 });
  },

  /**
   * Uitloggen of account verwijderd: de sync stopt en alles van dit account gaat van het toestel (gedeelde telefoon).
   * Bij uitloggen blijft alles op de server. De kopie van vóór het overzetten gaat mee als alles verstuurd is en het
   * account genoeg heeft (onderhoud.js); met ookKopie (account verwijderd) altijd.
   */
  async wisAccount({ ookKopie = false } = {}) {
    klaar();
    await stopSync(); stopSync = () => {};   // eerst een lopende sync-ronde laten eindigen: die zou anders records terugschrijven
    const id = user.id; if (id === LOKAAL.id) return;
    if (!ookKopie) await ruimKopieOp(id, telNu(), { uitloggen: true, nietVerstuurd: store.status().nietVerstuurd }).catch(e => console.warn('Kopie opruimen mislukt:', e));
    await haalWeg(id); wisCursors(id); if (ookKopie) await wisKopieVan(id);
    user = LOKAAL; laatsteSync = null; geweigerd = []; legen(); emit({ type: 'wis' });
  },

  /**
   * 'Alles wissen' met een account, nadat de server alles gewist heeft (gewistOp = dat moment, servertijd): hier ook
   * alles van dit account weg, inclusief de kopie van vóór het overzetten. Je blijft ingelogd; daarna opnieuw koppelSync.
   */
  async leegAccount(gewistOp) {
    klaar();
    await stopSync(); stopSync = () => {};
    const id = user.id; if (id === LOKAAL.id) return;
    await haalWeg(id); wisCursors(id, { gewist: gewistOp }); await wisKopieVan(id);
    geweigerd = []; legen(); emit({ type: 'wis' });
  },

  /** Na inloggen: records van andere accounts op dit toestel weg, als alles van dat account verstuurd is (onderhoud.js). */
  ruimAndereAccountsOp: () => inRij(() => ruimAndereAccountsOp(local, user && user.id)),

  /** Wat de server blijvend weigert weggooien (Instellingen); de sync haalt daarna de versie van de server. → aantal */
  async gooiGeweigerdWeg() {
    klaar(); const f = geweigerd;
    if (!f.length || !user || user.id === LOKAAL.id) return 0;
    const n = await inRij(async () => { const n = await gooiGeweigerdWeg(local, f, syncCursors(user.id)); await laden(); return n });
    geweigerd = []; emit({ type: 'sync', omlaag: n }); syncNow();
    return n;
  },

  /**
   * Sync met de server starten (fase 1, na inloggen; core/sessie.js roept dit aan). server = adapter (zie sync.js),
   * luister = koppelt 'nu synchroniseren' aan online/app weer voor. Na een sync met wijzigingen: seintje {type:'sync'}.
   * Geeft een stop-functie terug (uitloggen).
   */
  koppelSync(server, { luister, onFout } = {}) {
    stopSync();
    if (!user || user.id === LOKAAL.id) throw new Error('Sync alleen met een account (eerst zetOverNaar of wisselNaar).');
    let veranderd = false, actief = true;   // actief: na stoppen schrijft een late ronde (traag netwerk) niets meer
    const mijn = r => r && r.user_id === user.id, cursors = syncCursors(user.id);
    const lokaal = {
      alle: async s => (await local.alleRecords(s)).filter(mijn),
      schrijf: async per => { if (Object.values(per).some(l => l.length)) { veranderd = true; await local.schrijf(per) } },
      verwijder: async per => { if (Object.values(per).some(l => l.length)) { veranderd = true; await local.verwijder(per) } },
      // elke stap van de sync in de schrijfrij, en daarna de cache gelijk aan het toestel
      rij: fn => inRij(async () => { if (!actief) throw new Error('sync gestopt'); veranderd = false; const r = await fn(); if (veranderd) await laden(); return r })
    };
    const intern = startSync({ lokaal, server, cursors: { get: cursors.get, set: (t, v) => actief && cursors.set(t, v) } }, {
      luister, onFout: e => { if (actief) (onFout || (x => console.warn('Sync mislukt:', x)))(e) },
      // seintje alleen bij wat van elders kwam: omhoog verandert niets zichtbaars (anders tekent het filmscherm opnieuw)
      onKlaar: uit => {
        if (!actief) return; geweigerd = uit.fouten || [];
        laatsteSync = new Date().toISOString(); if (uit.omlaag || uit.opgeruimd || uit.gewist) emit({ type: 'sync', ...uit });
        if (uit.fouten && uit.fouten.length) console.warn('Sync: niet verstuurd (ongeldig of geweigerd), blijft op dit toestel:', uit.fouten);
      }
    });
    let gestopt = null;   // twee keer stoppen (sessie en wisAccount): één keer wachten
    return stopSync = () => { actief = false; return gestopt || (gestopt = binnenTijd(intern(), STOP_WACHT.ms)) };
  },

  /** Nu synchroniseren (vóór uitloggen). Fouten komen niet terug: kijk daarna naar status().nietVerstuurd. */
  syncNu: syncNow,

  askPersist: local.askPersist
};

/** Levende films, kijkbeurten en lijsten van de gebruiker op dit toestel (voor de kopie-regels, adopt.js). */
const telNu = () => tel({ films_v3: [...filmRecs.values()], logs: [...logRecs.values()].flatMap(m => [...m.values()]), lists: [...lijstRecs.values()] });

/** Alle records van één account echt van het toestel (in de schrijfrij). */
const haalWeg = id => inRij(() => verwijderVan(local, id));
