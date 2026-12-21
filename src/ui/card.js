// Posterkaart in een raster. soort: 'gcard' (zoekraster) of 'g4' (profiel, lijsten, logboek).
import { esc } from '../core/format.js';
import { affiche } from './strook.js';

/** rating = jouw cijfer (strook); wit = het is het cijfer van iemand anders. subHtml wordt niet ge-escaped (mag opmaak bevatten); sub wel. */
export function posterCard({ id, posterHtml, title, rating, sub, subHtml, soort = 'gcard', wit = false }) {
  const onder = subHtml ?? (sub ? esc(sub) : '');
  return `<button class="${soort}" data-open="${id}">${affiche(posterHtml, rating, wit)}<b>${esc(title)}</b>${onder ? `<small>${onder}</small>` : ''}</button>`;
}
