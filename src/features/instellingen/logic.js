// Instellingen ('Gegevens'): overzicht van je gegevens, streamingdiensten, bronvermelding en alles wissen.
// Andere features voegen eigen stukken toe met registerSettingsPart (bijv. dev: backup, import: Letterboxd).
import { store } from '../../core/store/index.js';
import { ingelogd, wisAllesAccount } from '../../core/sessie.js';
import { T, tmdb, tmdbRegion } from '../../core/tmdb/client.js';
import { SERV, provList, provKey, toggleServ } from '../../core/diensten.js';
import { cacheSet } from '../../core/cache.js';
import { screenInfo } from '../../core/viewport.js';
import { getSetting, setSetting, regio } from '../../core/settings.js';
import { bezigMet } from '../../core/rust.js';
import { t, deviceLang, landNaam } from '../../core/i18n/index.js';

const parts = { kop: [], zichtbaar: [], stand: [], films: [], bewaren: [], over: [], beheer: [], rijen: [], acties: [] };
/**
 * Een stuk van Instellingen toevoegen. Een regel met een pagina meld je aan met registerInstelling (lijst.js); dit is voor een stuk ván zo'n pagina.
 * slot 'kop': helemaal bovenaan (je naam); 'zichtbaar', 'films', 'over': op die pagina; 'stand': bovenaan 'Je films en gegevens', of alles op je account staat;
 * 'bewaren': je gegevens downloaden, als regel op die pagina en als knop in een venster dat iets wist (desc.over); 'beheer': alleen voor wie de app maakt.
 * 'rijen' (extra regels in het overzicht) en 'acties' (een blok daaronder) zijn van het oude scherm (flags.instellingenLijst uit).
 * fn(desc) geeft html terug ('' = niets tonen).
 */
export const registerSettingsPart = (slot, fn) => { parts[slot].push(fn); };
export const settingsParts = (slot, desc) => parts[slot].map(f => f(desc)).join('');

let loopt = '';
/** Wat er nu loopt en even kan duren ('wissen', 'uitloggen', 'downloaden', 'verwijderen'), of ''. Zo lang doen die knoppen niets (dubbel). */
export const watLoopt = () => loopt;
bezigMet(watLoopt);
/** doe() uitvoeren met 'Bezig…' op de knop. teken() maakt het scherm opnieuw, ervoor en erna. Loopt er al iets: niets doen (undefined). */
export async function metBezig(wat, teken, doe) {
  if (loopt) return;
  loopt = wat; teken();
  try { return await doe() } finally { loopt = ''; teken() }
}
/** De attributen voor zo'n knop. Niet echt uitgeschakeld (disabled): dan raakte VoiceOver zijn plek kwijt. */
export const bezigAttrs = wat => (loopt ? { 'aria-disabled': 'true', ...(loopt === wat ? { 'aria-busy': 'true' } : {}) } : undefined);

/** Getallen voor het overzicht. */
export function overzicht() {
  const docs = store.films.all();
  return {
    rated: docs.filter(d => d.rating).length,
    gezien: docs.filter(d => d.logs.length).length,
    logs: docs.reduce((s, d) => s + d.logs.length, 0),
    watch: docs.filter(d => d.watch).length,
    favorieten: docs.filter(d => d.fav).length,
    lijsten: store.lists.all().length,
    reserve: store.status().opslag === 'reserve',
    scherm: screenInfo()
  };
}

/** Of de browser je opslag beschermt tegen automatisch opruimen. Staan je films in de reserve-opslag, dan zegt dat niets over jouw films. */
export function isPersisted() {
  if (store.status().opslag === 'reserve' || !(navigator.storage && navigator.storage.persisted)) return Promise.resolve(false);
  return navigator.storage.persisted().catch(() => false);
}

/** 'uit' (geen app-sleutel), 'fout' (TMDB weigert) of 'ok'. */
export const tmdbStatus = () => !T.key ? 'uit' : T.bad ? 'fout' : 'ok';

/**
 * Namen van je gekozen diensten die in je regio beschikbaar zijn, of null als dat er geen zijn.
 * Je keuze zelf blijft bewaard, ook voor diensten die hier niet bestaan. Lijst nog niet geladen: het aantal.
 */
export function mijnDienstNamen() {
  if (!SERV.size) return null;
  const lijst = provList();
  if (!lijst.length) return t('instellingen.aantalGekozen', { n: SERV.size });
  const namen = lijst.filter(p => SERV.has(p[0])).map(p => p[1]);
  return namen.length ? namen.join(', ') : null;
}

/** Hoeveel diensten je hebt gekozen die in je regio beschikbaar zijn. Lijst nog niet geladen: alles wat je koos. */
export function gekozenDiensten() { const lijst = provList(); return lijst.length ? lijst.filter(p => SERV.has(p[0])).length : SERV.size }

/** Diensten om uit te kiezen, met per dienst of hij gekozen is. */
export const dienstKeuzes = () => provList().map(p => ({ id: p[0], naam: p[1], logo: p[2], aan: SERV.has(p[0]) }));
export const kiesDienst = id => toggleServ(id);

let laden = false;
/**
 * Lijst met diensten in je regio ophalen (één keer; daarna uit de cache).
 * Geeft 'klaar' | 'bezig' | 'offline' | 'uit' terug en roept klaar()/fout() aan als het ophalen afloopt.
 */
export function laadDiensten({ klaar, fout }) {
  if (provList().length) return 'klaar';
  if (!T.key) return 'uit';
  if (!navigator.onLine) return 'offline';
  if (!laden) {
    laden = true;
    // niet uit het korte geheugen van TMDB: 'Opnieuw' vraagt het dan echt opnieuw
    tmdb('/watch/providers/movie', { watch_region: tmdbRegion() }, { geheugen: false }).then(j => {
      const l = (j.results || []).map(p => [p.provider_id, p.provider_name, p.logo_path, (p.display_priorities || {})[tmdbRegion()] ?? p.display_priority ?? 99]).sort((a, b) => a[3] - b[3]).slice(0, 32);
      // Een lege lijst (dat gaf TMDB op 25 december 2026 voor Nederland), of een lijst die niet op het toestel past, is ook mislukt. Anders is er na klaar() nog
      // steeds niets, vraagt het scherm hem bij het tekenen meteen weer, en staat de app stil.
      if (!l.length || !cacheSet(provKey(), { at: Date.now(), l })) throw new Error('geen diensten');
      laden = false; klaar();
    }).catch(() => { laden = false; fout() });
  }
  return 'bezig';
}

/** Ingelogd met een account? Dan wist 'Alles wissen' ook op de server en op je andere toestellen. */
export const metAccount = () => !!ingelogd();

/**
 * Alles wissen, echt. Zonder account: alles op dit toestel (store.wisAlles). Met een account: alles van het account,
 * eerst op de server en dan hier (core/sessie wisAllesAccount; alleen online). Features luisteren naar {type:'wis'}.
 * → {ok} of {fout: 'offline' | 'mislukt' | 'onzeker'}
 */
export async function wisAlles() {
  if (metAccount()) return wisAllesAccount();
  try { await store.wisAlles(); return { ok: true } } catch (e) { console.error('Wissen mislukt:', e); return { fout: 'mislukt' } }
}

/** Keuzes voor de taal: automatisch (taal van het toestel), Nederlands, English. */
export function taalKeuzes() {
  const nu = getSetting('taal');
  return ['auto', 'nl', 'en'].map(k => ({ k, aan: nu === k || (k === 'auto' && !['nl', 'en'].includes(nu)) }));
}
export const toestelTaal = deviceLang;
/** Taal kiezen. Geeft true als hij veranderde (dan moet de app herladen). */
export function kiesTaal(k) {
  if (!['auto', 'nl', 'en'].includes(k) || getSetting('taal') === k) return false;
  setSetting('taal', k); return true;
}

/** Keuzes voor de regio (alleen getoond als flags.regioUS aan staat). */
export const regioKeuzes = () => ['NL', 'US'].map(k => ({ k, naam: landNaam(k), aan: regio() === k }));
/** Regio kiezen. Geeft true als hij veranderde (dan moet de app herladen). */
export function kiesRegio(k) {
  if (!['NL', 'US'].includes(k) || regio() === k) return false;
  setSetting('regio', k); return true;
}
