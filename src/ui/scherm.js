// Een venster met lange inhoud: het hele scherm, met een kop met terugknop die blijft staan en de tabbalk eronder.
// Korte vragen blijven een half venster: daarvoor gewoon openSheet (core/sheets.js).
import { $ } from '../core/dom.js';
import { openSheet } from '../core/sheets.js';
import { kopBalk } from './balk.js';
import { onthoudWoord } from './beweeg/woord.js';

/** kop = zoals bij kopBalk: {titel, onder, teken, rechts} (titel en onder al ge-escaped). smal = ook op een groot scherm een smalle kolom: voor
 *  tekst, knoppen en keuzes onder elkaar. familie = een naam voor schermen die bij elkaar horen (Instellingen en zijn pagina's): ga je van het ene naar het
 *  andere, dan blijft de balk staan, wordt de titel de nieuwe titel, en schuift alleen de inhoud. */
export function openScherm(kop, html, { smal = false, familie } = {}) {
  const p = $('#panel'), titel = () => p.querySelector(`.kopbalk[data-familie="${familie}"] h1`), oud = familie && titel(), erna = oud && onthoudWoord(oud);
  openSheet(`${kopBalk({ ...kop, familie })}<div class="lang">${html}</div>`, { kaal: true, tabs: true, smal });
  if (oud) { p.classList.add('kopstil'); erna(titel()) }
}
