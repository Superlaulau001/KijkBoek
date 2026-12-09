// Posterkaart in een raster. soort: 'gcard' (zoekraster) of 'g4' (profiel, 4 naast elkaar).
import { esc } from '../core/format.js';
import { posterBadge } from './stars.js';

/** subHtml wordt niet ge-escaped (mag opmaak bevatten); sub wel. */
export function posterCard({ id, posterHtml, title, rating, sub, subHtml, soort = 'gcard' }) {
  const onder = subHtml ?? (sub ? esc(sub) : '');
  return `<button class="${soort}" data-open="${id}">${posterHtml}${posterBadge(rating)}<b>${esc(title)}</b>${onder ? `<small>${onder}</small>` : ''}</button>`;
}
