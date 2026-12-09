// Bronnen voor de planken op Ontdek. Elke bron: async (plank, {page, genre, regio}) → {items, pages}.
//   tmdb      films van TMDB (discover), met de Nederlandse beschrijving erbij
//   curated   eigen lijsten (fase 3: uit Supabase, tabel curated_lists)
//   sponsored gesponsord item (alleen met flags.gesponsord; commercieel, eerst TMDB-licentie nodig)
import { tmdb } from '../../../core/tmdb/client.js';
import { META } from '../../../core/tmdb/meta.js';
import { metaOf } from '../../../core/tmdb/map.js';
import { genreLabel } from '../../zoeken/filters.js';
import { lang } from '../../../core/i18n/index.js';

export const SOURCES = {
  async tmdb(plank, { page, genre, regio }) {
    const p = { include_adult: 'false', region: regio, ...plank.query(), page };
    if (genre) p.with_genres = genre;
    // titels altijd Engels; Nederlandse beschrijvingen alleen ophalen als de app op Nederlands staat
    const [en, nl] = await Promise.all([tmdb('/discover/movie', { ...p }), lang() === 'nl' ? tmdb('/discover/movie', { ...p, language: 'nl-NL' }).catch(() => ({ results: [] })) : { results: [] }]);
    const ov = new Map((nl.results || []).map(r => [r.id, r.overview || '']));
    const items = (en.results || []).filter(r => r.poster_path && (ov.get(r.id) || r.overview)).map(r => {
      const m = metaOf(r); if (!META.has(m.id)) META.set(m.id, m);
      return { id: r.id, t: m.t, y: m.y, p: r.poster_path, d: r.release_date || '', g: (r.genre_ids || []).map(genreLabel).filter(Boolean).slice(0, 2), ov: ov.get(r.id) || r.overview };
    });
    return { items, pages: Math.min(en.total_pages || 1, 20) };
  },
  async curated() { return { items: [], pages: 1 } },
  async sponsored() { return { items: [], pages: 1 } }
};
