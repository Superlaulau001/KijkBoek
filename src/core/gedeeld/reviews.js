// Openbare reviews van anderen onder een film (fase 2, blok S4): via de serverfunctie reviews_van_film (migratie 11).
// Online-first: niets op het toestel bewaard. De server beslist wat je ziet: alleen openbare reviews met tekst, nooit je
// eigen, nooit van iemand die je blokkeert of die jou blokkeert, nooit van iemand zonder profiel.
// Je eigen reviews openbaar maken gaat NIET hier, maar via je kijkbeurten (core/store, kolom openbaar).
import { of, veilig as veiligMet } from './rpc.js';

const veilig = fn => veiligMet(fn, new Set());
/** Zoveel reviews per pagina (de server staat 1–50 toe). */
export const PER_PAGINA = 20;

/**
 * Eén pagina reviews onder film `filmKey` ('m' + TMDB-id), nieuwste eerst.
 * vrienden: true = alleen van vrienden, false = alleen van anderen. na = de laatste review van de vorige pagina.
 * Review: {id, gebruikersnaam, weergavenaam, r, rev, d, created_at}. → {ok, reviews, meer} of {fout}
 */
export const haalReviews = (filmKey, { vrienden = false, na = null, aantal = PER_PAGINA } = {}) => veilig(async c => {
  const reviews = of(await c.rpc('reviews_van_film', {
    film_key: filmKey, vrienden, voor_moment: na ? na.created_at : null, voor_id: na ? na.id : null, aantal
  })) || [];
  return { ok: true, reviews, meer: reviews.length >= aantal };
});
