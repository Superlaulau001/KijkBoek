// Je filmpas (ui/pas.js): wat erop staat. Hier staat alleen de kleur, want die kies je voor de pas zelf. Je naam, je gebruikersnaam en je vier favorieten
// zijn die van je profiel.
import { store } from '../../core/store/index.js';
import { pasKleur } from '../../ui/pas.js';

const bewaard = () => store.prefs.get('paskleur', null);
/** De kleur die je koos, 1 tot en met 7. */
export const mijnKleur = () => pasKleur(bewaard());
/** De kleur is een eigen gegeven, zoals je profielfoto: hij staat op dit toestel en gaat mee naar je account zodra de server hem kent (flags.pasSync). */
export async function zetKleur(n) { if (bewaard() !== pasKleur(n)) await store.prefs.set('paskleur', pasKleur(n)) }
/** Uit een backup (features/dev): alleen als je hier nog geen kleur koos. van = overMij in core/store/export.js */
export async function uitBackup({ paskleur }) { if (bewaard() == null && pasKleur(paskleur) === paskleur) await zetKleur(paskleur) }
