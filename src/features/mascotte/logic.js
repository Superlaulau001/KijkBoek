// Mascotte: welk maatje de gebruiker koos. Bewaard als voorkeur in core/store ('mascotte'): lokaal op het toestel
// en (fase 1) via sync in het account, zodat de keuze meekomt naar een nieuwe telefoon.
import { store } from '../../core/store/index.js';
import { MAATJES, kiesFiguur } from '../../ui/mascotte.js';

/** Het gekozen maatje ('klapper' als er nog niets gekozen is of de waarde onbekend is). */
export const gekozenMaatje = () => { const m = store.prefs.get('mascotte', MAATJES[0]); return MAATJES.includes(m) ? m : MAATJES[0] };

/** Keuzes voor Instellingen. */
export const maatjeKeuzes = () => MAATJES.map(k => ({ k, aan: gekozenMaatje() === k }));

/** Maatje kiezen. Geeft true als het veranderde. De app wisselt via het store-seintje (zie volgKeuze). */
export function kiesMaatje(k) {
  if (!MAATJES.includes(k) || gekozenMaatje() === k) return false;
  store.prefs.set('mascotte', k).catch(e => console.error('Maatje bewaren mislukt:', e));
  return true;
}

/** Houdt de motor gelijk met de bewaarde keuze: bij het opstarten (vóór het eerste scherm), bij wijzigen en na 'Alles wissen'. */
export function volgKeuze() {
  store.subscribe(e => { if (e.type === 'init' || e.type === 'wis' || (e.type === 'prefs' && e.name === 'mascotte')) kiesFiguur(gekozenMaatje()) });
}
