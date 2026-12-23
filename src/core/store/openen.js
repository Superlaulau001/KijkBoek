// De database 'kijkboek' openen. Alleen local.js gebruikt dit.
import { DB_NAAM, DB_VERSIE, STORES } from './schema.js';

/** Is de database op dit toestel al van een nieuwere versie van de app (de website is teruggezet, of dit is een oud tabblad naast een nieuw)? Dan
 *  openen zoals hij is, als alles er staat wat deze versie kent. Anders zag je een lege app terwijl al je films er nog staan. */
const openNieuwere = e => (e?.name !== 'VersionError' ? Promise.reject(e) : new Promise((res, rej) => {
  const r = indexedDB.open(DB_NAAM);
  r.onsuccess = () => { const d = r.result; if (Object.keys(STORES).every(s => d.objectStoreNames.contains(s))) res(d); else { d.close(); rej(e) } };
  r.onerror = () => rej(r.error);
}));

/** → Promise van de verbinding. nieuwer(verzoek, e): de database bestaat nog niet, of is ouder (binnen de upgrade-transactie: niets awaiten).
 *  onBlocked(): een ander tabblad houdt de oude versie open; het openen wacht tot dat dicht is. */
export const openDb = (nieuwer, onBlocked = () => {}) => new Promise((res, rej) => {
  const r = indexedDB.open(DB_NAAM, DB_VERSIE);
  r.onupgradeneeded = e => nieuwer(r, e);
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
  r.onblocked = () => onBlocked();   // niet opgeven: wacht tot het andere tabblad dicht is
}).catch(openNieuwere);
