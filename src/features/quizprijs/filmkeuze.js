// Welke films je op het kaartje kunt zetten: wat er nu in Nederland draait (film/kaartjes.js), en zoeken voor de rest (zoeken/titels.js).
// d = de desc van het venster 'quizFilm': {gesprek, welke: 1 of 2, q, mis: wanneer de lijst ophalen mislukte}.
import { isOnline } from '../../core/levensloop.js';
import { META } from '../../core/tmdb/meta.js';
import { haalBioscoop, inBioscoop } from '../film/kaartjes.js';
import { OPNIEUW_NA, opnieuw, titelStand, zoekTitel, zorgVoor } from '../zoeken/titels.js';
import { conceptVan } from './concept.js';

/**
 * Wat er nu te zien is. → {stand, films: [{id, t, jaar, aan}], oud}
 * stand: 'draait' (nog niets gezocht), 'gevonden', 'laden', 'begin' (er is geen lijst: typ een titel), 'niets', 'dubbel' (die film staat er al op), 'fout', 'offline'.
 */
export function filmkeuze(d) {
  const c = conceptVan(d.gesprek), [aan, al] = d.welke === 2 ? [c.film2Id, c.filmId] : [c.filmId, null], nu = inBioscoop();   // al: de eerste film kan niet ook de tweede zijn
  const kaal = (films, eerst) => films.filter(f => f.id !== al).map(f => ({ id: f.id, t: f.t, jaar: META.get(f.id)?.y || '', aan: f.id === aan })).sort((a, b) => eerst(b.id) - eerst(a.id));
  if (!d.q?.trim()) return nu?.length ? { stand: 'draait', films: kaal(nu, id => !!META.get(id)?.p) } : { stand: d.mis ? (isOnline() ? 'fout' : 'offline') : nu ? 'begin' : 'laden', films: [] };
  const s = titelStand(d.q), draait = new Set(nu?.map(f => f.id)), films = kaal(s.films, id => draait.has(id));   // wat nu draait eerst
  if (films.length) return { stand: 'gevonden', films, oud: !!s.oud };
  return { stand: !s.klaar ? 'laden' : s.offline ? 'offline' : s.fout || s.uit ? 'fout' : s.films.length ? 'dubbel' : 'niets', films };
}

/** De lijst van vandaag ophalen. klaar() als er iets te tekenen valt. */
export async function haalLijst(d, klaar) {
  d.mis = 0; klaar(); const ok = await haalBioscoop();
  d.mis = ok || inBioscoop() ? 0 : Date.now(); klaar();
}
/** Er is iets getypt. */
export function zoek(d, q, klaar) { d.q = q; zoekTitel(q, klaar) }
/** Opnieuw getekend, of weer internet: afmaken wat nog niet lukte. */
export function zorg(d, klaar) { if (d.q?.trim()) zorgVoor(d.q, klaar); else if (d.mis && isOnline() && Date.now() - d.mis > OPNIEUW_NA) haalLijst(d, klaar) }
/** De knop 'Opnieuw'. */
export function weerFilms(d, klaar) { if (d.q?.trim()) opnieuw(d.q, klaar); else haalLijst(d, klaar) }
