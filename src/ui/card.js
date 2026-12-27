// Posterkaart in een raster. soort: 'gcard' (zoekraster) of 'g4' (lijsten, logboek, de films van een vriend).
// Onder een poster staat nooit een titel (keuze van 27 december 2026): die is er alleen voor VoiceOver. Heeft een film geen poster, dan staat
// de titel in het lege vak (ui/poster.js).
import { esc } from '../core/format.js';
import { affiche } from './affiche.js';

/** rating = jouw cijfer, linksboven; ander = het is het cijfer van iemand anders; sub = een regel eronder, zoals een datum. */
export const posterCard = ({ id, posterHtml, title, rating, sub, soort = 'gcard', ander = false }) =>
  `<button class="${soort}" data-open="${id}">${affiche(posterHtml, rating, ander)}<span class="vo">${esc(title)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</button>`;
