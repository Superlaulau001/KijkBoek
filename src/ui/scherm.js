// Een venster met lange inhoud: het hele scherm, met een kop met terugknop die blijft staan en de tabbalk eronder.
// Korte vragen blijven een half venster: daarvoor gewoon openSheet (core/sheets.js).
import { openSheet } from '../core/sheets.js';
import { kopBalk } from './balk.js';

/** kop = zoals bij kopBalk: {titel, onder, teken, rechts} (titel en onder al ge-escaped). smal = ook op een groot scherm een smalle kolom: voor
 *  tekst, knoppen en keuzes onder elkaar. */
export const openScherm = (kop, html, { smal = false } = {}) => openSheet(`${kopBalk(kop)}<div class="lang">${html}</div>`, { kaal: true, tabs: true, smal });
