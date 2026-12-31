// Regels van de Edge Function tmdb: welke verzoeken mogen, de sleutel in tmdb_cache en hoe lang een antwoord geldt.
// Puur (geen Deno, geen netwerk), getest in test/tmdb-functie.test.js.

export const MAX_VERZOEKEN = 20;   // per aanroep (bundel); elke aanroep telt mee voor de limiet van Supabase
const DAG = 864e5, UUR = 36e5;

// Filters van /discover/movie: wat de app gebruikt, plus een paar die er voor de hand bij horen.
const DISCOVER = ['page', 'region', 'include_adult', 'include_video', 'sort_by', 'primary_release_year', 'primary_release_date.gte', 'primary_release_date.lte',
  'year', 'release_date.gte', 'release_date.lte', 'with_release_type', 'vote_count.gte', 'vote_count.lte', 'vote_average.gte', 'vote_average.lte',
  'with_genres', 'without_genres', 'with_keywords', 'without_keywords', 'with_companies', 'without_companies', 'with_runtime.gte', 'with_runtime.lte',
  'certification_country', 'certification', 'certification.gte', 'certification.lte', 'with_original_language', 'with_origin_country',
  'with_crew', 'with_cast', 'with_people', 'watch_region', 'with_watch_providers', 'with_watch_monetization_types'];
// Alleen deze paden (wat de app nu gebruikt, plus trending voor later), elk met zijn eigen parameters (language mag altijd). Al het andere: 400.
// Een vaste lijst, want elke andere parameter is een nieuwe rij in tmdb_cache: met verzonnen namen kon één gebruiker de database vullen.
const PADEN = [
  [/^\/movie\/[0-9]{1,9}$/, ['append_to_response']],
  [/^\/movie\/[0-9]{1,9}\/(reviews|recommendations)$/, ['page']],
  [/^\/movie\/(now_playing|upcoming)$/, ['page', 'region']],
  [/^\/discover\/movie$/, DISCOVER],
  [/^\/search\/(movie|person|keyword|company|collection)$/, ['query', 'page', 'include_adult', 'region', 'year', 'primary_release_year']],
  [/^\/person\/[0-9]{1,9}$/, []],
  [/^\/person\/[0-9]{1,9}\/movie_credits$/, []],
  [/^\/collection\/[0-9]{1,9}$/, []],
  [/^\/trending\/movie\/(day|week)$/, ['page']],
  [/^\/watch\/providers\/movie$/, ['watch_region']]
].map(([pad, namen]) => ({ pad, namen: new Set(['language', ...namen]) }));
const FILM = /^\/movie\/([0-9]{1,9})$/;
const APPEND = new Set(['credits', 'watch/providers', 'videos', 'recommendations', 'translations']);
const TAAL = /^[a-z]{2}(-[A-Z]{2})?$/;
const MAX_PARAMS = 25, MAX_WAARDE = 600;   // 600: al je streamingdiensten achter elkaar

/**
 * Controleer één verzoek {pad, params}. → {pad, params} met gesorteerde params als tekst, of null als het niet mag.
 * api_key valt weg (de functie stuurt zelf de token); append_to_response alleen bij /movie/{id} en uit een vaste lijst.
 */
export function controleer(v) {
  const mag = v && typeof v.pad === 'string' && PADEN.find(p => p.pad.test(v.pad));
  if (!mag) return null;
  const ruw = v.params == null ? {} : v.params;
  if (typeof ruw !== 'object' || Array.isArray(ruw)) return null;
  const namen = Object.keys(ruw).filter(k => k !== 'api_key').sort();
  if (namen.length > MAX_PARAMS) return null;
  const params = {};
  for (const k of namen) {
    const w = ruw[k];
    if (!mag.namen.has(k) || !['string', 'number', 'boolean'].includes(typeof w)) return null;
    const s = String(w);
    if (s.length > MAX_WAARDE || (k === 'language' && !TAAL.test(s))) return null;
    params[k] = s;
  }
  if ('append_to_response' in params) {
    const delen = params.append_to_response.split(',');
    if (!delen.every(d => APPEND.has(d))) return null;
    params.append_to_response = [...new Set(delen)].sort().join(',');
  }
  return { pad: v.pad, params };
}

/** Sleutel in tmdb_cache: pad + gesorteerde params (controleer() sorteert al). */
export const sleutelVan = ({ pad, params }) => {
  const q = new URLSearchParams(Object.entries(params)).toString();
  return q ? pad + '?' + q : pad;
};

/** FNV-1a, precies als src/core/tmdb/bewaar.js: zelfde getal per film-id als in de app. */
function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) } return h >>> 0 }
/** Zelfde spreiding als verversNa in de app (120-150 dagen per film). */
export const verversNa = id => (120 + hash(id) % 31) * DAG;

/**
 * Zoekopdracht van de Letterboxd-import: /search/movie met een titel én een jaar (zoeken tijdens het typen heeft geen jaar).
 * Bij veel gebruikers komen dezelfde bekende films terug, dus die mogen wel in tmdb_cache (compact, 30 dagen).
 * Werkt op een gecontroleerd verzoek {pad, params} of op een sleutel (sleutelVan).
 */
export function isImportZoek(v) {
  let pad = v, params = v && v.params;
  if (typeof v === 'string') { const i = v.indexOf('?'); pad = i < 0 ? v : v.slice(0, i); params = Object.fromEntries(new URLSearchParams(i < 0 ? '' : v.slice(i + 1))) }
  else pad = v && v.pad;
  return pad === '/search/movie' && !!params && !!params.query && /^[0-9]{4}$/.test(params.primary_release_year || '') && (params.page || '1') === '1';
}

/**
 * Hoe lang een antwoord in tmdb_cache geldt (ms).
 * - /movie/{id} zonder extra's: 119-149 dagen, per film een dag korter dan de app hem bewaart (verversNa). Wil de app
 *   verversen, dan is de servercopie al een dag verlopen en haalt de functie hem vers bij TMDB (ook als de klok van
 *   het toestel iets voorloopt).
 * - /movie/{id} met extra's (streaming, cast, aanraders): 6 dagen; de app ververst een geopende film na 7 dagen.
 * - Zoekopdracht van de import (titel + jaar): 30 dagen; welke film bij een titel en jaar hoort, verandert zelden.
 * - Al het andere (lijsten, zoeken, personen): 6 uur.
 * De app neemt de ophaaldatum van de server over (veld _at), zodat de 6-maandenregel vanaf TMDB zelf telt.
 */
export function geldigheid({ pad, params }) {
  const m = FILM.exec(pad);
  if (m && !params.append_to_response) return verversNa(Number(m[1])) - DAG;
  if (m) return 6 * DAG;
  if (isImportZoek({ pad, params })) return 30 * DAG;
  return 6 * UUR;
}

/**
 * Mag dit antwoord in tmdb_cache (de database)? Gewone zoekopdrachten niet: bijna elke zoekopdracht is anders (en tijdens
 * het typen komen er een paar per zoekopdracht), dus ze komen zelden terug en de database zou er alleen van vollopen. Die
 * blijven in het geheugen van de instantie (instantiegeheugen.js). Zoekopdrachten van de import wel (zie isImportZoek).
 * Een sleutel langer dan de kolom toestaat ook niet.
 */
export const inDatabase = sleutel => sleutel.length <= 1000 && (!sleutel.startsWith('/search/') || isImportZoek(sleutel));

/**
 * Sleutels in groepjes voor één databasevraag: die gaat als URL naar de database (PostgREST), en rond 8 KB weigert de
 * server een URL. Hooguit `max` tekens zoals ze in de URL staan per groepje (een lange lijst met filters is ~400).
 */
export function inGroepjes(sleutels, max = 4000) {
  const uit = []; let deel = [], lengte = 0;
  for (const k of sleutels) {
    const n = encodeURIComponent(k).length + 3;   // plus aanhalingstekens en komma
    if (deel.length && lengte + n > max) { uit.push(deel); deel = []; lengte = 0 }
    deel.push(k); lengte += n;
  }
  if (deel.length) uit.push(deel);
  return uit;
}

/** Mag dit antwoord in de cache? Alleen geslaagde antwoorden, niet te groot (een rij hoort klein te blijven). */
export const bewaarbaar = (status, tekst) => status === 200 && typeof tekst === 'string' && tekst.length <= 200_000;

const NOOIT_LEEG = ['/watch/providers/movie', '/trending/movie/week'];
/**
 * Een lege lijst waar altijd iets in hoort te staan: de streamingdiensten (zo gaf TMDB ze op 25 december 2026 voor Nederland) en de Top 10. Het telt als
 * mislukt: anders krijgt iedereen die lege lijst uren lang uit de cache, ook na 'Opnieuw'. Ook een lege lijst die er van eerder nog in staat telt dus niet.
 */
export const tenOnrechteLeeg = (sleutel, data) => NOOIT_LEEG.includes(sleutel.split('?')[0]) && !data?.results?.length;

/** Is dit een filmdetail-antwoord dat compact moet? */
export const isFilm = pad => FILM.test(pad);
/** Is dit de sleutel van een film met extra's (cast, streaming, …)? */
export const isVolleFilm = sleutel => { const [pad, q = ''] = sleutel.split('?'); return isFilm(pad) && new URLSearchParams(q).has('append_to_response') };
