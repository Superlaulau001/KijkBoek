// Posters: afbeelding van TMDB of een nette plaatshouder met de titel.
// Haalt zelf niets op: de logica geeft het posterpad (of geeft aan dat er geen poster is).
import { IMG } from '../core/tmdb/images.js';
import { esc } from '../core/format.js';
import { posterCacheAan, posterSrc, isGeladen, laadPoster } from '../core/posters.js';
import { isGroot } from '../core/groot.js';

/** Op een groot scherm staan dezelfde posters groter in beeld: dan een maat meer, anders zijn ze wazig. De kleine (w92, w154) staan in rijen met tekst en blijven even groot. */
const GROTER = { w185: 'w342', w342: 'w500', w500: 'w780' };
const sleutel = (path, size) => ((isGroot() && GROTER[size]) || size) + path;

/**
 * Alleen de <img> (wordt zichtbaar zodra hij geladen is: core/shell.js zet dan 'ok'). In de iOS-app met postercache: data-pc in plaats van src,
 * core/posters.js vult de src in vanuit de cache (of de al bekende blob-URL meteen, zonder knipperen).
 * alt = wat VoiceOver zegt (leeg: de titel staat er al bij); klasse = een extra klasse voor de opmaak.
 */
export function posterImg(path, size, { alt = '', klasse = '' } = {}) {
  const k = sleutel(path, size), src = posterCacheAan() ? posterSrc(k) : IMG + k;
  const extra = klasse ? ' ' + klasse : '', cache = posterCacheAan() ? `data-pc="${esc(k)}" ` : '', tekst = `alt="${esc(alt)}"`;
  if (isGeladen(src)) return `<img class="fi ok${extra}" ${cache}src="${src}" ${tekst}>`;   // al eens geladen: meteen tonen
  return `<img class="fi${extra}" ${cache}${src ? `src="${src}" ` : ''}${tekst} loading="lazy" decoding="async">`;
}

/** Is dit beeld al binnen? Dan staat het er meteen, zonder dat je het ziet laden. size = precies de maat waarmee je het straks tekent. */
export const posterBinnen = (path, size) => { const k = sleutel(path, size); return isGeladen(posterCacheAan() ? posterSrc(k) : IMG + k) };
/** Dit beeld alvast laden. → een belofte: true als het er is. */
export const laadAlvast = (path, size) => laadPoster(sleutel(path, size));

/** Plaatshouder: hele titel, of (small) alleen de eerste letter zonder lidwoord. */
export function posterPlaceholder(title, small) {
  const s = small ? (String(title || '?').replace(/^(the|de|het|een|a|an|la|le|el)\s+/i, '').trim().charAt(0).toUpperCase() || '?') : String(title || '');
  return `<span class="po pph${small ? ' s' : ''}"><i>${esc(s)}</i></span>`;
}
