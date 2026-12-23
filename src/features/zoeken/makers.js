// Makers bij het zoeken: hooguit drie regisseurs of acteurs die bij je zoekwoord passen, onder de films.
// Alleen mensen met een film die genoeg mensen kennen; TMDB geeft anders ook naamgenoten zonder films. Puur.
import { norm, zoekVormen } from '../../core/format.js';

export const VANAF = 3;          // letters
export const HOOGUIT = 3;
export const BEKEND = 50;        // stemmen bij TMDB voor een 'bekende' film
const SOORT = { Directing: 'regie', Acting: 'acteur' };

/** Begint elk woord dat je typte een woord in de naam? */
const past = (naam, woorden) => { const v = zoekVormen(naam); return woorden.every(w => v.some(n => (' ' + n).includes(' ' + w))) };

/** Antwoord van /search/person → [{id, naam, foto, soort: 'regie'|'acteur', films: [titel, titel]}], in de volgorde van TMDB. */
export function makersVan(results, q) {
  const woorden = norm(q || '').split(' ').filter(Boolean), uit = [];
  if (!woorden.length) return uit;
  for (const p of results || []) {
    if (uit.length >= HOOGUIT) break;
    const soort = p && !p.adult && p.id && SOORT[p.known_for_department]; if (!soort || !p.name) continue;
    if (!past(p.name, woorden)) continue;
    const films = (p.known_for || []).filter(f => f && !f.adult && f.title && (f.vote_count || 0) >= BEKEND).map(f => f.title);
    if (films.length) uit.push({ id: p.id, naam: p.name, foto: p.profile_path || '', soort, films: films.slice(0, 2) });
  }
  return uit;
}

/** Terwijl het antwoord nog komt: de vorige makers die nog bij het nieuwe zoekwoord passen. */
export const nogPassend = (makers, q) => { const w = norm(q || '').split(' ').filter(Boolean); return w.length ? makers.filter(m => past(m.naam, w)) : [] };
