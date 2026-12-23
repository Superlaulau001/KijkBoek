// De TMDB-zoekopdracht bij een filter (bladeren in Zoeken). Zonder DOM, zodat het in node --test te testen is;
// alleen TMDB voor de trefwoorden van seizoenen en 'waargebeurd' (resolveId), en voor wat een regisseur regisseerde.
import { tmdb, tmdbRegion } from '../../core/tmdb/client.js';
import { certParams } from './cert.js';
import { resolveId } from '../../core/tmdb/resolve.js';
import { SERV } from '../../core/diensten.js';
import { today, iso } from '../../core/format.js';
import { seasonQuery } from '../../core/seizoenen.js';

export const RUNTIMES = [['kort', { lte: 89 }], ['normaal', { gte: 90, lte: 150 }], ['lang', { gte: 151 }]];

/** Wat iemand regisseerde (id's). Het filter with_crew van TMDB geeft ook films die je produceerde of schreef. */
const geregisseerd = async id => new Set(((await tmdb('/person/' + id + '/movie_credits', {})).crew || []).filter(c => c.job === 'Director').map(c => c.id));

/** De TMDB-opdracht bij het huidige filter: {mode:'coll'|'like', id} of {mode:'discover', p, alleen?}. alleen = van wat TMDB geeft tellen alleen deze id's. */
export async function maakQuery(F) {
  if (F.coll) return { mode: 'coll', id: F.coll.id };
  if (F.like) return { mode: 'like', id: F.like.id };
  const p = { include_adult: 'false', include_video: 'false', sort_by: 'popularity.desc', 'vote_count.gte': '20' }, td = today();
  if (F.year) p.primary_release_year = F.year;
  if (F.decade) { p['primary_release_date.gte'] = F.decade + '-01-01'; p['primary_release_date.lte'] = (F.decade + 9) + '-12-31' }
  if (F.time === 'recent') { p['primary_release_date.gte'] = iso(new Date(Date.now() - 90 * 864e5)); p['primary_release_date.lte'] = td }
  // in de bioscoop hier: met region erbij rekent TMDB met de datum van dat land, en geeft hij die ook terug (soonDateOf)
  if (F.time === 'soon') { Object.assign(p, { region: tmdbRegion(), 'release_date.gte': iso(new Date(Date.now() + 864e5)), with_release_type: '2|3' }); delete p['vote_count.gte'] }
  if (F.time === 'classic') { p['primary_release_date.lte'] = '1979-12-31'; p['vote_count.gte'] = '800'; p.sort_by = 'vote_count.desc' }
  const gs = [...(F.genres || [])], kws = [];
  if (F.season) { const x = seasonQuery(F.season); if (x.genres) gs.push(...x.genres); if (x.kw) kws.push(await resolveId('keyword', x.kw)) }
  if (F.theme) kws.push(F.theme.id || await resolveId('keyword', F.theme.kw));   // kw: thema uit de suggesties
  if (F.truestory) kws.push(await resolveId('keyword', 'based on true story'));
  if (F.anim === 'only') gs.push(16);
  if (F.anim === 'none') p.without_genres = '16';
  if (gs.length) p.with_genres = [...new Set(gs)].join(',');
  if (kws.filter(Boolean).length) p.with_keywords = kws.filter(Boolean).join(',');
  if (F.runtime) { const r = RUNTIMES.find(z => z[0] === F.runtime)[1]; if (r.gte) p['with_runtime.gte'] = r.gte; if (r.lte) p['with_runtime.lte'] = r.lte }
  if (F.cert) Object.assign(p, certParams(F.cert));   // altijd Kijkwijzer, ook bij regio US
  if (F.lang) p.with_original_language = F.lang === 'zh' ? 'zh|cn' : F.lang;   // Kantonees heeft bij TMDB een eigen code
  if (F.studio) p.with_companies = F.studio.id;
  const alleen = F.crew ? await geregisseerd(F.crew.id) : null; if (alleen) p.with_crew = F.crew.id;
  if (F.cast) p.with_cast = F.cast.id;
  if (F.list === 'top') { p.sort_by = 'vote_average.desc'; p['vote_count.gte'] = '2500' }
  if (F.list === 'gems') { p.sort_by = 'vote_average.desc'; p['vote_average.gte'] = '7.2'; p['vote_count.gte'] = '150'; p['vote_count.lte'] = '1500' }
  if (F.list === 'pop') p.sort_by = 'popularity.desc';
  if (F.serv && SERV.size) { p.watch_region = tmdbRegion(); p.with_watch_providers = [...SERV].join('|'); p.with_watch_monetization_types = 'flatrate|free|ads' }
  return { mode: 'discover', p, ...(alleen ? { alleen } : {}) };
}
