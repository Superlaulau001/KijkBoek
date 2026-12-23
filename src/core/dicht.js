// De noodknop van de website: flags.websiteDicht, alleen op afstand te zetten (tabel app_vlaggen, uitleg in website/README.md). Staat hij aan, dan
// laat de website alleen nog 'Fillem is even dicht' zien (features/welkom). De opslag gaat niet open en er wordt niets verstuurd: hij is er ook voor
// als een fout films kwijtmaakt. Je films blijven staan, op dit toestel en op je account. De iOS-app merkt er niets van.
import { flags } from '../flags.js';
import { isNative } from './platform.js';
import { bewaardeRijen, haalVlaggen } from './opafstand.js';
import { opVoorgrond } from './levensloop.js';

/** Zo vaak kijkt een open tabblad hooguit of er iets veranderd is. */
export const KIJK_MS = 10 * 60e3;
const staatAan = rijen => rijen.some(r => r?.naam === 'websiteDicht' && r.aan === true);

let teken = () => {};
/** fn() tekent het blad (features/welkom). */
export const opDicht = fn => { teken = fn };
export const isDicht = () => flags.websiteDicht === true && !isNative();

/** Bij de start, in plaats van de app: het blad tonen, en kijken of de website weer open mag (nu, en elke keer dat je terugkomt). */
export function blijfDicht() {
  teken();
  const kijk = async () => { if (await haalVlaggen() && !staatAan(bewaardeRijen())) location.reload() };   // pas als dit toestel het onthouden heeft, anders blijft hij herladen
  opVoorgrond(kijk); return kijk();
}

/** De noodknop ging aan terwijl de app open is: opnieuw laden, dan begint hij dicht. Kan dit toestel niets onthouden, dan zou dat eeuwig doorgaan: dan het blad eroverheen. */
export function gaDicht() { if (isNative()) return; if (staatAan(bewaardeRijen())) location.reload(); else teken() }

/** Een tabblad kan dagen openstaan. Ga je er weer naartoe, dan opnieuw kijken. seintjes: zie haalVlaggen. */
export function bewaakVlaggen(seintjes) {
  if (isNative()) return;
  let laatst = Date.now();
  opVoorgrond(() => { if (Date.now() - laatst >= KIJK_MS) { laatst = Date.now(); haalVlaggen(seintjes) } });
}
