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
// Weghalen is zacht (deleted_at), behalve 'Alles wissen'. Schrijven gaat op volgorde (één rij), en elke wijziging wordt
// vergeleken met wat er echt op het toestel staat: een ander tabblad schrijft daar ook (bewaren.js, tabbladen.js).
import * as local from './local.js';
import { getUser } from '../auth/index.js';
import { opVoorgrond, opWakker } from '../levensloop.js';
import { startSync, naWijziging, syncNow, isVers } from './sync.js';
import { binnenTijd } from '../netwerk.js';
import { adopteer, telMetWeg } from './adopt.js';
import { syncCursors, wisCursors, verwijderVan, wisMerk, gewistNa } from './accountopslag.js';
import { nogOphalen, nieuwePoging, naRonde } from './binnen.js';
import { bewaarKopie, leesKopie, wisKopie } from './kopie.js';
import { ruimAndereAccountsOp, ruimKopieOp, wisOudeVan, gooiGeweigerdWeg } from './onderhoud.js';
import { naOpenen } from './naopenen.js';
import { maakTmdbCache } from './tmdbcache.js';
import { LOKAAL } from '../auth/local.js';
import { exportVan } from './export.js';
import { punt } from '../meting/index.js';
import { nu, isLeeg, opAangemaakt, aangemaaktLijst } from './records.js';
import { films, filmRecs, logRecs, lijsten, lijstRecs, prefs, prefRecs, legen, vul, nogHier } from './geheugen.js';   // van de ingelogde gebruiker: filmdocumenten, lijsten, voorkeuren en hun records
import { meldAan, meldAf, kopieVan, isAnders, bewaarFilms, verwijderFilm, bewaarLijsten, verwijderLijst, lijstId, voorkeurAlvast, bewaarVoorkeur, teHerstellen } from './bewaren.js';
import { volg, meld, gemist, standNu, bijgewerkt, omDeBeurt } from './tabbladen.js';
import { maakOvernemen } from './overnemen.js';

const listeners = new Set();
let user = null, toestand = 'dicht';   // 'toestel' | 'reserve' | 'niet-klaar'
let laatsteSync = null, stopSync = () => {}, geweigerd = [];   // geweigerd: wat de server in de laatste ronde weigerde
export const STOP_WACHT = { ms: 5000 };   // stoppen wacht hooguit zo lang op een lopende ronde (die schrijft daarna niets meer)
export { REVIEW_MAX } from './servervorm.js';   // langste review (import en backup houden die aan)

const PREFS = ['mensen', 'diensten', 'swipeNee', 'mascotte', 'import', 'profielfoto', 'profielnaam', 'profielzin', 'paskleur'];   // wat ze zijn: features/mascotte, features/import/goud.js, features/profiel/mij-logic.js en features/filmpas/logic.js
const checkPref = name => { if (!PREFS.includes(name)) throw new Error('Onbekende voorkeur: ' + name); };
function emit(e) { for (const f of listeners) { try { f(e) } catch (err) { console.error(err) } } }
const alleFilms = () => [...films.values()];
// Omzetten of lezen mislukt: het geheugen is leeg, maar je gegevens staan er nog. Dan niets bewaren en niets synchroniseren
// (dat zou ze overschrijven met een lege app); de volgende start probeert het opnieuw.
function klaar() { if (toestand === 'niet-klaar') throw new Error('De opslag is niet klaar: omzetten of lezen is mislukt.'); }

// Eén rij voor alle schrijfacties: de volgende begint pas als de vorige klaar is.
let rij = Promise.resolve();
function inRij(fn) { const p = rij.then(fn); rij = p.catch(() => {}); return p; }
let tijdperk = 0;   // telt door als alles van een account weg is, of als er een ander account komt
/** Iets van de gebruiker bewaren. Is zijn account weg tegen de tijd dat dit aan de beurt is, dan niet meer: het kwam terecht bij wie daarna inlogt. */
function schrijf(fn, docs = []) {
  const van = tijdperk;
  return inRij(() => { if (van === tijdperk) return fn(); docs.forEach(meldAf); throw new Error('Niet bewaard: intussen uitgelogd of alles gewist.') }).catch(mislukt);
}

/** Records van de gebruiker van het toestel in het geheugen laden. Eerst alles lezen, dan in één keer wisselen: nooit
 *  even een leeg geheugen. Daarna houdt elke schrijfactie het geheugen zelf gelijk aan het toestel. */
async function laden() {
  const stand = standNu(), [films_v3, logs, lists, pr] = await Promise.all(['films_v3', 'logs', 'lists', 'prefs'].map(s => local.recordsVan(s, user.id)));
  vul({ films_v3, logs, lists, prefs: pr }); bijgewerkt(stand);
}
/** Dit account wordt de gebruiker van de cache. Lukt lezen niet, dan blijft het wie het was (en hoort het geheugen dus nog bij hem). */
const wordt = id => inRij(async () => {
  const was = user; user = { id, lokaal: false };
  try { await laden() } catch (e) { user = was; throw e }
  if (!was || was.id !== id) tijdperk++;
});

/** Er kwam iets van buiten dit tabblad binnen: schermen tekenen opnieuw, net als na een sync. */
const elders = () => emit({ type: 'sync', tabblad: true });
/** Bewaren mislukte: het geheugen staat weer gelijk aan het toestel (bewaren.js). De schermen pas straks: wie bewaarde, zet eerst zijn eigen kopie terug. */
const mislukt = e => { setTimeout(elders); throw e };
const { bijNieuws, bijwerken, voorSync } = maakOvernemen({
  wie: () => (user && (toestand === 'toestel' || toestand === 'reserve') ? user.id : null), inRij, laden, elders, oudWeg: (id, op) => wisOudeVan(local, id, op),
  versturen: () => { if (store.status().nietVerstuurd) naWijziging() }
});

const lijstAangemaakt = L => (lijstRecs.get(L.id) || {}).created_at || aangemaaktLijst(L, nu());

export const store = {
  /** Opent de opslag (zet zo nodig v2 om) en laadt de gegevens van de ingelogde gebruiker in de cache. */
  async init({ onBlocked } = {}) {
    user = await getUser();
    const r = await local.open({ user_id: user.id, onBlocked });
    legen();
    if (r === 'migratie-mislukt') { toestand = 'niet-klaar'; emit({ type: 'init' }); return { filmsOk: false, reden: 'migratie' }; }
    toestand = r === 'reserve' ? 'reserve' : 'toestel';
    if (r === 'ok') await naOpenen(local).catch(e => console.warn('Overnemen uit de reserve mislukt, volgende start opnieuw:', e));
    volg(bijNieuws);
    let filmsOk = true;
    try { await laden(); } catch (e) { console.error('Gegevens lezen mislukt:', e); filmsOk = false; toestand = 'niet-klaar'; }
    if (filmRecs.size) local.askPersist();   // Firefox laat hier een vraag voor zien: dus niet bij een nieuwe bezoeker. Bij je eerste film komt hij alsnog (core/films.js).
    // v2-archief: 30 dagen na het omzetten opruimen (alleen als alles goed geladen is; op de achtergrond)
    if (filmsOk) local.onderhoudArchief().catch(e => console.warn('Archief-onderhoud mislukt:', e));
    if (filmsOk) ruimKopieOp(local, user.id, telNu()).catch(e => console.warn('Kopie opruimen mislukt:', e));
    emit({ type: 'init' });   // de sync start pas na het inloggen (core/sessie.js → koppelSync)
    return { filmsOk };
  },

  films: {
    /** De cache zelf (alleen lezen). Ook gebruikt als S.docs. */
    cache: films,
    get: key => films.get(key),
    has: key => films.has(key),
    all: alleFilms,
    /** Een eigen kopie om aan te werken (filmscherm). Bij put() gaat alleen mee wat je daarin veranderde. */
    kopie: kopieVan,
    /** Laat document d iets anders zien dan wat er nu bewaard is? (elders veranderd terwijl het scherm open stond) */
    anders: isAnders,
    /** Eén film bewaren: eerst in de cache, dan op het toestel. Kijkbeurten zonder id krijgen er een. leegWeg: staat er niets meer in
     *  (records.js, isLeeg), dan gaat hij weg. */
    async put(d, { leegWeg = false } = {}) {
      klaar(); meldAan(d, films.get(d.key));
      if (leegWeg && isLeeg(d)) films.delete(d.key); else films.set(d.key, d);
      const { samen } = await schrijf(() => bewaarFilms([d], user.id, { leegWeg }), [d]);
      emit({ type: 'films', keys: [d.key] }); if (samen) elders(); naWijziging();
    },
    /** Eén film weghalen (zacht: hij en zijn kijkbeurten krijgen deleted_at). */
    async remove(key) {
      klaar(); films.delete(key);
      await schrijf(() => verwijderFilm(key, user.id));
      emit({ type: 'films', keys: [key] }); naWijziging();
    },
    /** Veel films tegelijk (import, herstel): eerst op het toestel, pas daarna in de cache. list mag een functie zijn: die
     *  leest pas als hij aan de beurt is, zodat een sync die er net voor in de rij stond niet wordt teruggedraaid. leegWeg: zie put. → aantal */
    async putMany(list, opties) {
      klaar();
      const kies = l => { const uniek = [...new Map(l.map(d => [d.key, d])).values()]; uniek.forEach(d => meldAan(d, films.get(d.key))); return uniek };   // zelfde film twee keer: de laatste telt
      let uniek = typeof list === 'function' ? null : kies(list);
      const { versturen, samen } = await schrijf(() => bewaarFilms(uniek = uniek || kies(list()), user.id, opties), uniek || []);
      if (!uniek.length) return 0;
      emit({ type: 'films', keys: uniek.map(d => d.key) }); if (samen) elders(); if (versturen) naWijziging();   // alleen nieuwe titels van TMDB: geen sync nodig
      return uniek.length;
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
      for (const L of Ls) { lijstId(L); meldAan(L, lijsten.get(L.id)); lijsten.set(L.id, L); }
      emit({ type: 'lists' });
      const { versturen, samen } = await schrijf(() => bewaarLijsten(Ls, user.id), Ls); if (samen) elders(); if (versturen) naWijziging();
    },
    /** Lijst weghalen (zacht). */
    async remove(id) {
      klaar(); lijsten.delete(id); emit({ type: 'lists' });
      await schrijf(() => verwijderLijst(id, user.id)); naWijziging();
    }
  },

  /** TMDB-gegevens (titels, posters, details). Geen eigen gegevens: wordt nooit gesynchroniseerd (tmdbcache.js). */
  tmdbCache: maakTmdbCache(key => films.has(key)),

  prefs: {
    /** Voorkeur uit de cache (direct). Namen: zie PREFS. */
    get(name, def) { checkPref(name); const v = prefs.get(name); return v ?? def; },
    /** Voorkeur bewaren: de cache meteen, het toestel daarna. Mislukt het, dan wordt de Promise afgewezen. */
    async set(name, value) {
      checkPref(name); klaar(); const was = voorkeurAlvast(name, value); emit({ type: 'prefs', name });
      const { versturen, samen } = await schrijf(() => bewaarVoorkeur(name, value, was, user.id)); if (samen) elders(); if (versturen) naWijziging();
    }
  },

  /**
   * Alles wissen, echt (niet zacht): films, kijkbeurten, lijsten, voorkeuren, het archief van v2
   * en de kb-*-sleutels (zie local.wisAlles). De cache wordt ook geleegd als het wissen op het toestel mislukt.
   */
  async wisAlles() {
    klaar();
    try { await haalWeg(() => local.wisAlles()); await wisKopie(); } finally { legen(); bijgewerkt(standNu()); meld(); emit({ type: 'wis' }); }
  },

  /** Luister naar wijzigingen ({type:'init'|'films'|'lists'|'prefs'|'wis'|'weg'|'sync', ...}; bij 'wis' ook account). Geeft een stop-functie terug.
   *  'sync' = er kwam iets van elders: van de server, of (met tabblad: true) uit een ander tabblad. */
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  /** Al je gegevens in één object (Mijn gegevens downloaden, backup): zie export.js. */
  exportAll: () => exportVan(store),

  /** Stand van zaken: waar staat het ('toestel' | 'reserve' | 'niet-klaar'), online, sync, wie, en wat er nog niet op de server staat (geheugen.nogHier). */
  status() {
    return { opslag: toestand, online: navigator.onLine, sync: laatsteSync ? 'aan' : 'uit', gebruiker: user && user.id, ...nogHier(), geweigerd: geweigerd.length, laatsteSync };
  },

  /**
   * Bij de eerste login (fase 1): de lokale gegevens overzetten naar `account` (eerst een kopie; met de server
   * samenvoegen als het account al gegevens heeft). Daarna is dit account de gebruiker van de cache.
   * → {overgezet, samengevoegd, fout?}; bij een fout (adopt.js) is er niets veranderd en blijft de app lokaal.
   */
  async zetOverNaar(account, server) {
    klaar();
    const uit = await omDeBeurt(() => adopteer({
      lokaal: { alle: s => local.recordsVan(s, LOKAAL.id), mijn: s => local.recordsVan(s, account), wissel: local.wissel, rij: inRij },
      server,
      kopie: { bewaar: bewaarKopie, lees: leesKopie }
    }, account));
    if (uit.fout) return uit;
    // gewoon opstarten (niets over te zetten, het geheugen is al van dit account): niet opnieuw laden en tekenen
    if (!uit.overgezet && user && user.id === account && !gemist()) return uit;
    if (uit.overgezet) meld();
    await wordt(account); emit({ type: 'sync', omlaag: uit.overgezet });
    return uit;
  },

  /** Account wordt de gebruiker van de cache, zonder over te zetten (de lokale gegevens blijven apart staan). */
  async wisselNaar(account) {
    geweigerd = []; await wordt(account); emit({ type: 'sync', omlaag: 1 });
  },

  /**
   * Uitloggen of account verwijderd: de sync stopt en alles van dit account gaat van het toestel (gedeelde telefoon).
   * Bij uitloggen blijft alles op de server. De kopie van vóór het overzetten gaat mee als alles verstuurd is en het
   * account genoeg heeft (onderhoud.js); met ookKopie (account verwijderd) altijd, met wat er nog niet was overgezet.
   */
  async wisAccount({ ookKopie = false } = {}) {
    klaar();
    await stopSync(); stopSync = () => {};   // eerst een lopende sync-ronde laten eindigen: die zou anders records terugschrijven
    const id = user.id; if (id === LOKAAL.id) return;
    if (!ookKopie) await ruimKopieOp(local, id, telNu(), { uitloggen: true, nietVerstuurd: store.status().nietVerstuurd }).catch(e => console.warn('Kopie opruimen mislukt:', e));
    try { await haalWeg(async () => { await verwijderVan(local, id); if (ookKopie) await wisOudeVan(local, id) }, LOKAAL); }
    finally { laatsteSync = null; geweigerd = []; wisCursors(id, { helemaal: ookKopie }); meld(); emit({ type: 'wis', account: id }); }
  },

  /**
   * 'Alles wissen' met een account, nadat de server alles gewist heeft (gewistOp = dat moment, servertijd): hier ook
   * alles van dit account weg, ook wat nog niet was overgezet en de kopie daarvan. Je blijft ingelogd; daarna opnieuw koppelSync.
   */
  async leegAccount(gewistOp) {
    klaar();
    await stopSync(); stopSync = () => {};
    const id = user.id; if (id === LOKAAL.id) return;
    await haalWeg(async () => { await verwijderVan(local, id); await wisOudeVan(local, id) }); wisCursors(id, { gewist: gewistOp }); meld();
    geweigerd = []; emit({ type: 'wis', account: id });
  },

  /** Records van andere accounts op dit toestel weg, als alles van dat account verstuurd is (onderhoud.js). Daarna het seintje {type:'weg', accounts}. */
  ruimAndereAccountsOp: merk => inRij(async () => { const r = await ruimAndereAccountsOp(local, user && user.id, merk); if (r.accounts.length) emit({ type: 'weg', ...r }) }),

  /** Wat de server blijvend weigert weggooien (Instellingen); de sync haalt daarna de versie van de server. → aantal */
  async gooiGeweigerdWeg() {
    klaar(); const f = geweigerd; if (!f.length || !user || user.id === LOKAAL.id) return 0;
    const n = await inRij(async () => { const n = await gooiGeweigerdWeg(local, f, syncCursors(user.id)); await laden(); return n });
    meld(); geweigerd = []; emit({ type: 'sync', omlaag: n }); syncNow();
    return n;
  },

  /**
   * Sync met de server starten (fase 1, na inloggen; core/sessie.js roept dit aan). server = adapter (zie sync.js),
   * luister = koppelt 'nu synchroniseren' aan online/app weer voor. Na een sync met wijzigingen: seintje {type:'sync'}.
   * Geeft een stop-functie terug: stop(ms) wacht hooguit ms op een ronde die nog loopt.
   */
  koppelSync(server, { luister, onFout } = {}) {
    klaar(); stopSync();
    if (!user || user.id === LOKAAL.id) throw new Error('Sync alleen met een account (eerst zetOverNaar of wisselNaar).');
    let actief = true; nieuwePoging();   // na stoppen schrijft een late ronde (traag netwerk) niets meer
    const intern = startSync(voorSync(user.id, server, () => actief), {
      luister, beurt: omDeBeurt, onFout: e => { if (!actief) return; if (naRonde(user.id, null)) elders(); (onFout || (x => console.warn('Sync mislukt:', x)))(e) },
      // 'sync' alleen bij wat van elders kwam (anders tekent het filmscherm opnieuw); 'verstuurd' is alleen voor hoe de sync ervoor staat (Instellingen)
      onKlaar: uit => {
        if (!actief) return; geweigerd = uit.fouten || []; punt('sync klaar');
        laatsteSync = new Date().toISOString(); if (naRonde(user.id, uit) || uit.omlaag || uit.opgeruimd || uit.gewist) emit({ type: 'sync', ...uit }); else if (uit.omhoog || geweigerd.length) emit({ type: 'verstuurd', heel: uit.heel });
        if (uit.heel) store.films.putMany(teHerstellen, { leegWeg: true }).catch(e => console.warn('Films herstellen mislukt:', e));   // alleen als er ook is opgehaald
        if (uit.fouten && uit.fouten.length) console.warn('Sync: niet verstuurd (ongeldig of geweigerd), blijft op dit toestel:', uit.fouten);
      }
    });
    let gestopt = null;   // twee keer stoppen (sessie en wisAccount): één keer wachten
    return stopSync = (ms = STOP_WACHT.ms) => { actief = false; return gestopt || (gestopt = binnenTijd(intern(), ms)) };
  },

  /** Alles weten wat andere tabbladen bewaarden (vóór uitloggen: ook wat zij nog niet verstuurden telt mee). omDeBeurt(fn): terwijl geen ander tabblad synchroniseert. */
  bijwerken, omDeBeurt,

  /** Nu synchroniseren (vóór uitloggen). Fouten komen niet terug: kijk daarna naar status().nietVerstuurd. */
  syncNu: syncNow, isVers,
  /** Zijn je films nog niet opgehaald op dit toestel? → '' | 'bezig' | 'mislukt' (binnen.js). haalOpnieuw: nu nog eens proberen. */
  nogOphalen: () => nogOphalen(user && user.id), haalOpnieuw: () => { nieuwePoging(); elders(); return syncNow() },

  /** Is er sinds merk ergens 'Alles wissen' gekozen? (accountopslag.js) */
  wisMerk: () => wisMerk(user && user.id), gewistNa: merk => gewistNa(user && user.id, merk), askPersist: local.askPersist
};

/** Films, kijkbeurten en lijsten van de gebruiker op dit toestel, ook wat hij weghaalde (voor de kopie-regels, adopt.js). */
const telNu = () => telMetWeg({ films_v3: [...filmRecs.values()], logs: [...logRecs.values()].flatMap(m => [...m.values()]), lists: [...lijstRecs.values()] });

/** Alles echt van het toestel én uit het geheugen, in één stap van de rij: anders vond een titel van TMDB die net binnenkwam, de films nog in het
 *  geheugen en zette hij ze terug. daarna = wie dan de gebruiker is. Mislukt het en blijf je dezelfde, dan blijft het geheugen gelijk aan het toestel. */
const haalWeg = (weg, daarna = user) => inRij(async () => {
  let gelukt = false; try { await weg(); gelukt = true } finally { tijdperk++; if (gelukt || daarna !== user) legen(); user = daarna }
});

for (const op of [opWakker, opVoorgrond]) op(() => bijwerken().catch(e => console.warn('Bijwerken mislukt:', e)));
