// Planken op Ontdek voor Nederland, in volgorde. Een plank:
//   id, titel (tekstsleutel), bron ('tmdb' | 'curated' | 'sponsored'), regios, vorm ('feed'),
//   genres (keuzechips; 0 = alles), query() (alleen bij bron 'tmdb': extra TMDB-parameters).
// Fase 3: hier komen eigen curated planken (kleine films, jonge makers, filmhuizen, festivals).
import { iso } from '../../../core/format.js';

// grote studio's (TMDB-bedrijfsnummers): weggelaten, zodat vooral kleinere films overblijven die weinig promotie krijgen
export const BIG_CO = '2|3|420|1|6125|174|33|5|4|25|127928|521|6704|923|12|7|34|3172|1632';

/** Films die net uit zijn of binnenkort uitkomen (bioscoop, digitaal), zonder de grote studio's. */
export const klein = regios => ({
  id: 'klein', titel: 'ontdek.plank.klein', bron: 'tmdb', regios, vorm: 'feed',
  genres: [0, 99, 27, 28, 18, 16, 53, 35, 878],
  query: () => ({
    with_release_type: '2|3|4', sort_by: 'popularity.desc', without_companies: BIG_CO,
    'release_date.gte': iso(new Date(Date.now() - 75 * 864e5)), 'release_date.lte': iso(new Date(Date.now() + 45 * 864e5))
  })
});

export default [klein(['NL'])];
