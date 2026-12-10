// Jouw streamingdiensten (TMDB-provider-id's). Een voorkeur van de gebruiker: staat in core/store
// (wordt later gesynchroniseerd). De lijst met beschikbare diensten is een toestel-cache.
import { store } from './store/index.js';
import { tmdbCacheGet, TMDB_PREFIX } from './tmdb/bewaar.js';
import { regio } from './settings.js';
import { toast } from './toast.js';
import { t } from './i18n/index.js';

/** id's van je diensten. Altijd dezelfde Set (wijzig hem, vervang hem niet). */
export const SERV = new Set();
// inlezen zodra de opslag klaar is, leeg na 'Alles wissen'
store.subscribe(e => { if (e.type === 'init' || e.type === 'wis' || e.type === 'sync') { SERV.clear(); store.prefs.get('diensten', []).forEach(id => SERV.add(id)) } });

export const saveServ = () => store.prefs.set('diensten', [...SERV]).catch(() => toast(t('ui.opslaanMislukt')));

/** Vervang je diensten (bijv. bij een backup terugzetten). */
export function setServ(ids) { SERV.clear(); ids.forEach(id => SERV.add(id)); saveServ(); }

/** Aan/uit voor één dienst. */
export function toggleServ(id) { SERV.has(id) ? SERV.delete(id) : SERV.add(id); saveServ(); }

/** Cachesleutel van de dienstenlijst: per regio. Inhoud {at, l} (6-maandenregel). */
export const provKey = () => TMDB_PREFIX + 'provlist-' + regio();
/** Beschikbare diensten in je regio [[id, naam, logo, volgorde]], gecachet door instellingen. */
export const provList = () => { const c = tmdbCacheGet(provKey()); return c && Array.isArray(c.l) ? c.l : [] };

/** Staat de film (meta m) op een van je diensten (abonnement of gratis)? Geeft de providers terug. */
export function onMyServices(m) {
  if (!m || !m.wp || !SERV.size) return [];
  return [...m.wp.flat, ...m.wp.free].filter(p => SERV.has(p[0]));
}
