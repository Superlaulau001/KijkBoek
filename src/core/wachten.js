// Wat een feature zelf naar de server moet sturen, buiten de store om (de vragen en films voor de filmquiz). Log je uit, dan zou dat weg zijn: daarom telt
// core/sessie.js het mee en probeert het nog eens, en ook als je opnieuw inlogt. Wie niets heeft wachten, merkt er niets van.
import { zekerOffline } from './netwerk.js';
import { store } from './store/index.js';

const haken = [], wachtend = () => haken.filter(h => h.tel());
/** Een feature meldt zich vanuit zijn index.js. tel() = zoveel wijzigingen heeft de server nog niet, stuur() = probeer het nog eens, en waarom() = de zin voor
 *  als dat niet helpt omdat je er eerst zelf iets aan moet doen, of niets. */
export const bijWachten = haak => { haken.push(haak) };
/** Hoeveel wijzigingen er nog niet op de server staan, ook die van features. */
export const nietVerstuurd = () => haken.reduce((n, h) => n + h.tel(), store.status().nietVerstuurd);
export const stuurWachtend = () => Promise.all(wachtend().map(async h => { try { await h.stuur() } catch (e) { console.warn('Versturen mislukt:', e) } }));
/** Waarom er nog iets wacht, als dat niet aan het internet ligt. Weten we dat niet zeker, of staan er ook films van jezelf nog hier, dan ''. */
export const waaromWacht = () => (zekerOffline() || store.status().nietVerstuurd ? '' : wachtend().map(h => h.waarom?.()).find(Boolean) || '');
