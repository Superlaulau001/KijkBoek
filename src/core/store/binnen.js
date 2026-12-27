// Staan je films al op dit toestel, of komen ze nog van de server? Op een nieuwe telefoon, na opnieuw installeren, of als iOS de opslag van de app
// weggooide, is het hier leeg terwijl er in je account van alles staat. De schermen vragen het hier voordat ze 'nog geen films' zeggen (core/onderweg.js).
import { syncCursors } from './accountopslag.js';
import { LOKAAL } from '../auth/local.js';
import { zekerOffline } from '../netwerk.js';

let mis = null, gezegd = '';   // mis: het account waarvan de laatste poging mislukte
/** 'binnen': er kwam een hele ronde af. Wie de app al had voor dat bestond, heeft alleen de cursors. Die van je films alleen is te weinig: brak de eerste ronde
 *  halverwege af, dan ontbreken je kijkbeurten nog. */
const stand = id => { if (!id || id === LOKAAL.id) return ''; const c = syncCursors(id); return c.get('binnen') || (c.get('films') && c.get('kijkbeurten')) ? '' : mis === id || zekerOffline() ? 'mislukt' : 'bezig' };

/** '' = alles is hier al eens opgehaald (of je hebt geen account), 'bezig', of 'mislukt' (de laatste poging lukte niet, of er is geen internet; de sync probeert het vanzelf opnieuw). */
export const nogOphalen = id => (gezegd = stand(id));
/** Er begint een nieuwe poging: de vorige telt niet meer. */
export const nieuwePoging = () => { mis = null };
/** Na elke ronde van de sync. uit = wat er gebeurde, of null als hij mislukte. → staat er nu iets op het scherm dat niet meer klopt? */
export function naRonde(id, uit) {
  mis = uit ? null : id; const c = syncCursors(id); if (uit?.heel && !c.get('binnen')) c.set('binnen', true);
  return gezegd !== stand(id);
}
