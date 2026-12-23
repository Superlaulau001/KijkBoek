// De noodknop, alleen op afstand te zetten (tabel app_vlaggen, uitleg in website/README.md): websiteDicht voor de website, en appDicht voor de iOS-app
// (voor allemaal, of alleen voor apps ouder dan een versie). Staat hij aan, dan zie je alleen nog 'Fillem is even dicht' (features/welkom). De opslag
// gaat niet open en er wordt niets verstuurd: hij is er ook voor als een fout films kwijtmaakt. Je films blijven staan, op dit toestel en op je account.
import { VERSION } from '../app.config.js';
import { bewaardeRijen, haalVlaggen, moetDicht } from './opafstand.js';
import { haalNieuwste, straksNieuwste } from './herlaad.js';
import { isOnline, isVoorgrond, opVoorgrond } from './levensloop.js';
import { zodraVrij } from './rust.js';

/** Zo vaak kijkt een open app hooguit of er iets veranderd is. */
export const KIJK_MS = 10 * 60e3;

let teken = () => {};
/** fn() tekent het blad (features/welkom). */
export const opDicht = fn => { teken = fn };
/** Moet Fillem dicht blijven, volgens wat dit toestel onthouden heeft? */
export const isDicht = () => moetDicht(bewaardeRijen());

/** kijk() als je terugkomt (hooguit eens per `terug` ms), en ook vanzelf voor wie Fillem gewoon in beeld laat staan. Alleen als je hem ziet en er internet is. */
function blijfKijken(kijk, terug) {
  let laatst = Date.now();
  const na = ms => () => { if (isVoorgrond() && isOnline() && Date.now() - laatst >= ms) { laatst = Date.now(); kijk() } };
  opVoorgrond(na(terug)); setInterval(na(KIJK_MS), 60e3);
}

/** Bij de start, in plaats van de app: het blad tonen, en kijken of Fillem weer open mag (nu, elke keer dat je terugkomt, en af en toe vanzelf). */
export function blijfDicht() {
  teken();
  const kijk = async () => { if (await haalVlaggen() && !isDicht()) await haalNieuwste() };   // pas als dit toestel het onthouden heeft, anders blijft hij herladen
  blijfKijken(kijk, 0); return kijk();
}

/** De noodknop ging aan terwijl de app open is: opnieuw laden, dan begint hij dicht. Kan dit toestel niets onthouden, dan zou dat eeuwig doorgaan: dan het blad eroverheen. */
export function gaDicht() { if (isDicht()) zodraVrij(() => location.reload(), { haast: true }); else teken() }

/** De knop is weer uit, maar deze website is nog van vóór de reparatie: de browser had hem bewaard. Dan de nieuwste ophalen, want deze kan nog films kwijtmaken. */
export const gaVerversen = goed => straksNieuwste(`${VERSION} naar ${goed}`, { haast: true });

/** Een tabblad of de iOS-app kan dagen openstaan: af en toe opnieuw kijken. seintjes: zie haalVlaggen. */
export const bewaakVlaggen = seintjes => blijfKijken(() => haalVlaggen(seintjes), KIJK_MS);
