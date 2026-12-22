// Voorbeeld: welke films een verzonnen vriend zag. Uit jouw eigen films en een vaste rij bekende films, met een hash van
// persoon en film: verzonnen, maar elke keer hetzelfde (regels: docs/ontwerp/stappen/vrienden-vormen.md).
import { hashVan } from '../../../ui/avatar.js';

const VERSCHIL = [-44, -30, -14, -6, 0, 0, 2, 6, 14, 26], DAG = 864e5, DAGEN = 900;
const getal = (persoon, film) => hashVan(persoon + ':' + film) % 100;
const cijfer = r => Math.max(10, Math.min(100, Math.round(r / 2) * 2));

/**
 * docs = jouw filmrecords, samenFilms = [id], doen = [{soort, filmId, r, moment, citaat}] van deze persoon, start = nu.
 * → {ander: [{id, r, moment, citaat}], kijklijst: [id]}
 */
export function filmsVan(persoon, docs, samenFilms, doen, start) {
  const films = new Map(), kijk = new Set(), mijn = new Map(docs.filter(d => !d.custom).map(d => [d.id, d]));
  const zag = (id, r) => films.set(id, { id, r, moment: start - (30 + hashVan(id + persoon) % DAGEN) * DAG, citaat: '' });
  for (const d of mijn.values()) {
    const z = getal(persoon, d.id);
    if (d.logs.length) { if (z < 40) zag(d.id, cijfer((d.rating || 70) + VERSCHIL[z % 10])) } else if (d.watch && z < 50) kijk.add(d.id);
  }
  for (const id of samenFilms) {
    if (mijn.get(id)?.logs.length) continue;
    const z = getal(persoon, id);
    if (z < 70) { zag(id, 60 + (z % 20) * 2); kijk.delete(id) } else kijk.add(id);
  }
  for (const a of doen) {
    if (a.soort === 'gezien') { films.set(a.filmId, { id: a.filmId, r: a.r, moment: a.moment, citaat: a.citaat }); kijk.delete(a.filmId) }
    if (a.soort === 'wilZien') { kijk.add(a.filmId); films.delete(a.filmId) }
  }
  return { ander: [...films.values()], kijklijst: [...kijk] };
}
