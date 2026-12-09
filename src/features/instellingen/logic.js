// Instellingen ('Gegevens'): overzicht van je gegevens, streamingdiensten, bronvermelding en alles wissen.
// Andere features voegen eigen stukken toe met registerSettingsPart (bijv. dev: backup, import: Letterboxd).
import { store } from '../../core/store/index.js';
import { T, tmdb, tmdbRegion } from '../../core/tmdb/client.js';
import { SERV, provList, toggleServ } from '../../core/diensten.js';
import { cacheSet } from '../../core/cache.js';
import { screenInfo } from '../../core/viewport.js';
import { getSetting, setSetting } from '../../core/settings.js';
import { deviceLang, locale } from '../../core/i18n/index.js';

const parts = { rijen: [], acties: [] };
/**
 * Een stuk van het instellingen-scherm toevoegen.
 * slot 'rijen': extra regel(s) in het overzicht; 'acties': een blok onder het overzicht.
 * fn(desc) geeft html terug ('' = niets tonen).
 */
export const registerSettingsPart = (slot, fn) => { parts[slot].push(fn); };
export const settingsParts = (slot, desc) => parts[slot].map(f => f(desc)).join('');

/** Getallen voor het overzicht. */
export function overzicht() {
  const docs = store.films.all();
  return {
    rated: docs.filter(d => d.rating).length,
    logs: docs.reduce((s, d) => s + d.logs.length, 0),
    watch: docs.filter(d => d.watch).length,
    lijsten: store.lists.all().length,
    reserve: store.status().opslag === 'reserve',
    scherm: screenInfo()
  };
}

/** Of de browser je opslag beschermt tegen automatisch opruimen. */
export function isPersisted() {
  if (!(navigator.storage && navigator.storage.persisted)) return Promise.resolve(false);
  return navigator.storage.persisted().catch(() => false);
}

/** 'uit' (geen app-sleutel), 'fout' (TMDB weigert) of 'ok'. */
export const tmdbStatus = () => !T.key ? 'uit' : T.bad ? 'fout' : 'ok';

/** Namen van je diensten, of null als je er nog geen hebt gekozen. */
export function mijnDienstNamen() {
  if (!SERV.size) return null;
  return [...SERV].map(id => (provList().find(p => p[0] === id) || [0, '?'])[1]).join(', ');
}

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
    tmdb('/watch/providers/movie', { watch_region: tmdbRegion(), language: locale() }).then(j => {
      const l = (j.results || []).map(p => [p.provider_id, p.provider_name, p.logo_path, (p.display_priorities || {})[tmdbRegion()] ?? p.display_priority ?? 99]).sort((a, b) => a[3] - b[3]).slice(0, 32);
      cacheSet('kb-provlist', l); laden = false; klaar();
    }).catch(() => { laden = false; fout() });
  }
  return 'bezig';
}

/** Alles wissen: al je eigen gegevens, echt (zie store.wisAlles). Features luisteren naar {type:'wis'}. */
export async function wisAlles() {
  await store.wisAlles().catch(e => console.error('Wissen mislukt:', e));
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
