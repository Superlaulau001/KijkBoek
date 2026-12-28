// Makers en studio's bij het zoeken: wat we overnemen uit de antwoorden van TMDB. Puur.
// Onder de films: hooguit drie regisseurs of acteurs die bij je zoekwoord passen, en alleen met een film die genoeg mensen kennen (TMDB geeft anders
// ook naamgenoten zonder films). Zoek je zelf naar makers (waar.js), dan iedereen van wie de persoonspagina iets kan laten zien.
import { norm, zoekVormen } from '../../core/format.js';
import { STUDIOS } from './snelkeuzes.js';

export const VANAF = 3;          // letters, onder de films
export const HOOGUIT = 3;
export const BEKEND = 50;        // stemmen bij TMDB voor een 'bekende' film
export const TE_ZIEN = 21;       // vanaf zoveel stemmen staat een film op de persoonspagina (persoon/logic.js)
export const MAX_STUDIOS = 8;
const SOORT = { Directing: 'regie', Acting: 'acteur' };
const ALLE = { ...SOORT, Writing: 'anders', Production: 'anders', Creator: 'anders' };   // wie vooral schrijft of produceert, regisseert vaak ook
const GEWOON = new Set(['pictures', 'productions', 'animation', 'studio', 'studios', 'bros']);   // staat in de naam van bijna elke studio

/** De woorden die je typte. */
const woordenVan = q => norm(q || '').split(' ').filter(Boolean);
/** Begint elk woord dat je typte een woord in de naam? */
const past = (naam, woorden) => { const v = zoekVormen(naam); return woorden.every(w => v.some(n => (' ' + n).includes(' ' + w))) };

/** Iemand uit het antwoord → {id, naam, foto, soort, films: [titel, titel]}, of null als hij hier niet hoort. */
function maker(p, soorten, stemmen) {
  const soort = p && !p.adult && p.id && p.name && soorten[p.known_for_department]; if (!soort) return null;
  const films = (p.known_for || []).filter(f => f && !f.adult && f.title && (f.vote_count || 0) >= stemmen).map(f => f.title);
  return { id: p.id, naam: p.name, foto: p.profile_path || '', soort, films: films.slice(0, 2) };
}

/** Antwoord van /search/person → [{id, naam, foto, soort: 'regie'|'acteur', films: [titel, titel]}], in de volgorde van TMDB. */
export function makersVan(results, q) {
  const woorden = woordenVan(q); if (!woorden.length) return [];
  return (results || []).map(p => maker(p, SOORT, BEKEND)).filter(m => m && m.films.length && past(m.naam, woorden)).slice(0, HOOGUIT);
}

/** Iedereen die je zocht, in de volgorde van TMDB. Ook wie TMDB onder een andere naam kent ('The Rock'), en wie vooral in series speelt (dan zonder films). */
export function alleMakers(results) {
  const serie = p => (p.known_for || []).some(x => x && !x.adult && (x.vote_count || 0) >= TE_ZIEN);
  return (results || []).flatMap(p => { const m = maker(p, ALLE, TE_ZIEN); return m && (m.films.length || (m.soort !== 'anders' && serie(p))) ? [m] : [] });
}

/** Terwijl het antwoord nog komt: de vorige makers (of studio's) die nog bij het nieuwe zoekwoord passen. */
export const nogPassend = (makers, q) => { const w = woordenVan(q); return w.length ? makers.filter(m => past(m.naam, w)) : [] };

/** Hoort deze bekende studio bij wat je typte? Alleen een gewoon woord telt niet: 'pi' is ook het begin van Pierce, en 'Pictures' staat in elke naam. */
const bekende = (naam, woorden) => past(naam, woorden) && (norm(naam).startsWith(woorden.join(' ')) || woorden.some(w => norm(naam).split(' ').some(n => !GEWOON.has(n) && n.startsWith(w))));

/**
 * Studio's bij je zoekwoord: eerst de bekende van onze eigen lijst (snelkeuzes.js), dan die van TMDB, met een logo voorop: dat zijn de grotere.
 * results = het antwoord van /search/company (mag nog ontbreken). → [{id, naam, land, vast}]. Elke naam één keer: er zijn bijvoorbeeld twee bedrijven 'A24'.
 */
export function studiosVan(results, q) {
  const woorden = woordenVan(q), gevonden = (results || []).filter(s => s && s.id && s.name); if (!woorden.length) return [];
  const vast = STUDIOS.filter(([naam]) => bekende(naam, woorden)).map(([naam, id]) => ({ id, naam, land: gevonden.find(s => s.id === id)?.origin_country || '', vast: true }));
  const rest = [...gevonden.filter(s => s.logo_path), ...gevonden.filter(s => !s.logo_path)].map(s => ({ id: s.id, naam: s.name, land: s.origin_country || '', vast: false }));
  const ids = new Set(), namen = new Set();
  return [...vast, ...rest].filter(s => { const n = norm(s.naam) || s.naam; if (ids.has(s.id) || namen.has(n)) return false; ids.add(s.id); namen.add(n); return true }).slice(0, MAX_STUDIOS);
}
/** De studio's die je vast bedoelt, en de rest: een bekende, of precies de naam. Die staan boven de mensen, de rest eronder. */
export function bedoeldeStudios(studios, q) { const is = s => s.vast || norm(s.naam) === norm(q || ''); return [studios.filter(is), studios.filter(s => !is(s))] }
