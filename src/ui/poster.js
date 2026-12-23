// Posters: afbeelding van TMDB of een nette plaatshouder met de titel.
// Haalt zelf niets op: de logica geeft het posterpad (of geeft aan dat er geen poster is).
import { IMG } from '../core/tmdb/images.js';
import { esc } from '../core/format.js';
import { posterCacheAan, posterSrc, isGeladen } from '../core/posters.js';
import { isGroot } from '../core/groot.js';

/** Op een groot scherm staan dezelfde posters groter in beeld: dan een maat meer, anders zijn ze wazig. De kleine (w92, w154) staan in rijen met tekst en blijven even groot. */
const GROTER = { w185: 'w342', w342: 'w500', w500: 'w780' };

/**
 * Alleen de <img> (wordt zichtbaar zodra hij geladen is: core/shell.js zet dan 'ok'). In de iOS-app met postercache: data-pc in plaats van src,
 * core/posters.js vult de src in vanuit de cache (of de al bekende blob-URL meteen, zonder knipperen).
 */
export function posterImg(path, size) {
  const k = ((isGroot() && GROTER[size]) || size) + path, src = posterCacheAan() ? posterSrc(k) : IMG + k;
  if (isGeladen(src)) return `<img class="fi ok" ${posterCacheAan() ? `data-pc="${esc(k)}" ` : ''}src="${src}" alt="">`;   // al eens geladen: meteen tonen
  return `<img class="fi" ${posterCacheAan() ? `data-pc="${esc(k)}" ` : ''}${src ? `src="${src}" ` : ''}alt="" loading="lazy" decoding="async">`;
}

/** Plaatshouder: hele titel, of (small) alleen de eerste letter zonder lidwoord. */
export function posterPlaceholder(title, small) {
  const s = small ? (String(title || '?').replace(/^(the|de|het|een|a|an|la|le|el)\s+/i, '').trim().charAt(0).toUpperCase() || '?') : String(title || '');
  return `<span class="po pph${small ? ' s' : ''}"><i>${esc(s)}</i></span>`;
}

/** Poster in een kader. path = posterpad; zonder path een leeg kader (laadt nog). */
export const posterBox = (path, size) => `<span class="po">${path ? posterImg(path, size) : ''}</span>`;
