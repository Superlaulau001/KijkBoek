// Instellingen van dit toestel: taal, regio, feedback (trillen/geluid) en de herinneringen van de filmquiz.
// Bewaard onder 'kb-instellingen'. Geen persoonsgegevens, alleen voorkeuren.
import { flags } from '../flags.js';

const SLEUTEL = 'kb-instellingen';
// taal: 'auto' (taal van het toestel), 'nl' of 'en'. regio: 'NL' (of 'US' als flags.regioUS aan staat).
// quizOpgeven: elke week een melding dat je je kunt opgeven. quizMeedoen: meldingen voor een quiz waar je aan meedoet (features/quiz/herinner.js).
// kijkVolg: de volgorde van je kijklijst (features/kijklijst).
const STANDAARD = { taal: 'auto', regio: 'NL', trillen: true, geluid: true, quizOpgeven: false, quizMeedoen: true, kijkVolg: 'laatst' };
const listeners = new Set();

function lees() {
  try { return { ...STANDAARD, ...(JSON.parse(localStorage.getItem(SLEUTEL)) || {}) } } catch (e) { return { ...STANDAARD } }
}
let huidig = lees();

/** Eén instelling ophalen. */
export const getSetting = naam => huidig[naam];

/** Alle instellingen als kopie (voor 'Mijn gegevens downloaden'). */
export const alleInstellingen = () => ({ ...huidig });

/** Instelling wijzigen en bewaren. */
export function setSetting(naam, waarde) {
  if (!(naam in STANDAARD)) throw new Error('Onbekende instelling: ' + naam);
  huidig = { ...huidig, [naam]: waarde };
  try { localStorage.setItem(SLEUTEL, JSON.stringify({ ...lees(), [naam]: waarde })) } catch (e) {}   // alleen deze ene: een ander tabblad kan een andere veranderd hebben
  listeners.forEach(f => f(naam, waarde));
}

/** Luister naar wijzigingen. Geeft een stop-functie terug. */
export function onSettingChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/** De regio die de app gebruikt: 'US' alleen als flags.regioUS aan staat én gekozen is, anders 'NL'. */
export const regio = () => (flags.regioUS && huidig.regio === 'US' ? 'US' : 'NL');
