// Filmdetails compact maken voordat ze in tmdb_cache gaan: alleen de velden die de app gebruikt (src/core/tmdb/map.js,
// metaOf en fullOf). Een volledig antwoord is tientallen KB; zonder filter loopt de gratis database snel vol.
// test/tmdb-functie.test.js controleert dat fullOf(compact(x)) precies hetzelfde geeft als fullOf(x). Gebruikt de app
// een nieuw veld uit /movie/{id}, voeg het dan hier toe (anders faalt die test).

const REGIOS = ['NL', 'US'];                 // regio's die de app kent (core/settings.js)
const TALEN = ['en', 'nl'];                  // beschrijvingen: Engels en Nederlands
const KORT = ['id', 'title', 'original_title', 'release_date', 'poster_path', 'backdrop_path', 'vote_average', 'vote_count'];

const kies = (o, velden) => { const r = {}; for (const k of velden) if (o && o[k] !== undefined) r[k] = o[k]; return r };
const lijst = x => (Array.isArray(x) ? x : []);

function aanbieders(wp) {
  const res = (wp && wp.results) || {}, r = {};
  for (const regio of REGIOS) {
    const x = res[regio]; if (!x) continue;
    const pv = a => lijst(a).map(p => kies(p, ['provider_id', 'provider_name', 'logo_path', 'display_priority']));
    r[regio] = { link: x.link || '' };
    for (const soort of ['flatrate', 'free', 'ads', 'rent', 'buy']) if (x[soort]) r[regio][soort] = pv(x[soort]);
  }
  return { results: r };
}

/**
 * /movie/{id} (met of zonder append_to_response) → dezelfde vorm, maar alleen wat de app leest.
 * kort: zonder extra's (posters en lijsten): de app leest dan alleen metaOf, dus alleen KORT. adult blijft altijd staan
 * (clips slaat zulke films over).
 */
export function compactFilm(j, { kort = false } = {}) {
  if (!j || typeof j !== 'object' || !j.id) return j;
  if (kort) return kies(j, [...KORT, 'adult']);
  const c = kies(j, [...KORT, 'adult', 'runtime', 'overview']);
  c.origin_country = lijst(j.origin_country).slice(0, 1);   // de app toont één land
  if (j.genres) c.genres = lijst(j.genres).map(g => ({ name: g.name }));
  if (j.translations) c.translations = { translations: lijst(j.translations.translations)
    .filter(x => TALEN.includes(x.iso_639_1) && x.data && x.data.overview)
    .map(x => ({ iso_639_1: x.iso_639_1, iso_3166_1: x.iso_3166_1, data: { overview: x.data.overview } })) };
  if (j.credits) c.credits = {
    crew: lijst(j.credits.crew).filter(x => x.job === 'Director').map(x => kies(x, ['id', 'name', 'profile_path', 'job'])),
    cast: lijst(j.credits.cast).slice(0, 10).map(x => kies(x, ['id', 'name', 'character', 'profile_path']))
  };
  if (j['watch/providers']) c['watch/providers'] = aanbieders(j['watch/providers']);
  if (j.videos) c.videos = { results: lijst(j.videos.results).filter(v => v.site === 'YouTube').map(v => kies(v, ['site', 'type', 'official', 'key'])) };
  if (j.recommendations) c.recommendations = { results: lijst(j.recommendations.results).filter(r => !r.adult).slice(0, 12).map(r => kies(r, KORT)) };
  return c;
}

/** Heeft een bewaard volledig antwoord alles wat de app nu leest? Van vóór december 2026 mist het land: dan vers bij TMDB halen. */
export const compleet = data => !!data && Array.isArray(data.origin_country);

/** Zoekresultaat van de import → alleen wat de import leest (metaOf: titel, jaar, poster …). Een pagina is zo ~4 KB in plaats van ~15 KB. */
export function compactZoek(j) {
  if (!j || typeof j !== 'object' || !Array.isArray(j.results)) return j;
  return { page: j.page, total_pages: j.total_pages, total_results: j.total_results, results: j.results.map(r => kies(r, [...KORT, 'adult'])) };
}
