// Mascotte: welk maatje de gebruiker koos. Bewaard als voorkeur in core/store ('mascotte'): lokaal op het toestel
// en (fase 1) via sync in het account, zodat de keuze meekomt naar een nieuwe telefoon.
import { store } from '../../core/store/index.js';
import { cacheGet, cacheSet } from '../../core/cache.js';
import { MAATJES, kiesFiguur } from '../../ui/mascotte.js';

/** Het gekozen maatje ('klapper' als er nog niets gekozen is of de waarde onbekend is). */
export const gekozenMaatje = () => { const m = store.prefs.get('mascotte', MAATJES[0]); return MAATJES.includes(m) ? m : MAATJES[0] };

/** Keuzes voor Instellingen en het keuzescherm. */
export const maatjeKeuzes = () => MAATJES.map(k => ({ k, aan: gekozenMaatje() === k }));

/** Maatje kiezen. Geeft true als het veranderde. Ook de standaard (klapper) wordt bewaard als je hem echt kiest. */
export function kiesMaatje(k) {
  if (!MAATJES.includes(k) || store.prefs.get('mascotte', null) === k) return false;
  store.prefs.set('mascotte', k).catch(e => console.error('Maatje bewaren mislukt:', e));
  return true;
}

/** Houdt de motor gelijk met de bewaarde keuze: bij het opstarten (vóór het eerste scherm), bij wijzigen en na 'Alles wissen'. */
export function volgKeuze() {
  store.subscribe(e => { if (e.type === 'init' || e.type === 'wis' || (e.type === 'prefs' && e.name === 'mascotte')) kiesFiguur(gekozenMaatje()) });
}

// Keuzescherm bij de eerste start: één keer per toestel (in fase 1 wordt dit deel van het welkom na het inloggen).
const WELKOM = 'kb-maatje-welkom';
export const welkomNodig = () => !cacheGet(WELKOM, false);
/** Het keuzescherm is getoond: niet meer vragen, ook niet als je het wegveegt (dan blijft de klapper). */
export const welkomGezien = () => cacheSet(WELKOM, true);
/** 'Klaar': de keuze bewaren, ook als je de standaard liet staan. */
export const welkomKlaar = () => kiesMaatje(gekozenMaatje());

/** Groet op Start, naar het uur van de dag: sleutel in nl.json/en.json. */
export function groet(uur = new Date().getHours()) {
  return uur < 6 ? 'groet.nacht' : uur < 12 ? 'groet.ochtend' : uur < 18 ? 'groet.middag' : 'groet.avond';
}

const TIK = ['hallo', 'klap', 'juich'];
let tik = 0;
/** Bij elke tik op het maatje de volgende beweging (om alles te kunnen zien). */
export const volgendeTik = () => TIK[tik++ % TIK.length];
