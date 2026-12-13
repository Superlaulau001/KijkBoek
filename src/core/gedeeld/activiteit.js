// Activiteit van vrienden (fase 2, blok S5): via de serverfunctie activiteit (migratie 12). Online-first: niets op het
// toestel bewaard. De server beslist wat je ziet: alleen van vrienden, niet bij een blokkade, reviewtekst alleen als
// hij openbaar is, titels alleen bij eigen films (anders alleen het TMDB-id).
import { of, veilig as veiligMet } from './rpc.js';

const veilig = fn => veiligMet(fn, new Set());
/** Zoveel per pagina (de server staat 1–50 toe). */
export const PER_PAGINA = 30;

/**
 * Eén pagina, nieuwste eerst. na = het laatste item van de vorige pagina ({id, moment}).
 * Item: {soort: 'kijkbeurt' | 'kijklijst' | 'lijst', id, gebruikersnaam, weergavenaam, moment, film_key, film_id,
 * custom, t, r, d, rev, lijst_naam, lijst_aantal, lijst_items}. → {ok, items, meer} of {fout}
 */
export const haalActiviteit = ({ na = null, aantal = PER_PAGINA } = {}) => veilig(async c => {
  const items = of(await c.rpc('activiteit', { voor_moment: na ? na.moment : null, voor_id: na ? na.id : null, aantal })) || [];
  return { ok: true, items, meer: items.length >= aantal };
});
