// Posters: afbeelding van TMDB of een nette plaatshouder met de titel.
// Haalt zelf niets op: de logica geeft het posterpad (of geeft aan dat er geen poster is).
import { IMG } from '../core/tmdb/images.js';
import { esc } from '../core/format.js';

/** Alleen de <img> (wordt zichtbaar zodra hij geladen is). */
export const posterImg = (path, size) => `<img class="fi" src="${IMG}${size}${path}" alt="" loading="lazy" decoding="async" onload="this.classList.add('ok')">`;

/** Plaatshouder: hele titel, of (small) alleen de eerste letter zonder lidwoord. */
export function posterPlaceholder(title, small) {
  const s = small ? (String(title || '?').replace(/^(the|de|het|een|a|an|la|le|el)\s+/i, '').trim().charAt(0).toUpperCase() || '?') : String(title || '');
  return `<span class="po pph${small ? ' s' : ''}"><i>${esc(s)}</i></span>`;
}

/** Poster in een kader. path = posterpad; zonder path een leeg kader (laadt nog). */
export const posterBox = (path, size) => `<span class="po">${path ? posterImg(path, size) : ''}</span>`;
