// Edge Function tmdb (supabase/functions/tmdb): regels, compact maken en de afhandeling, met een nep-database en nep-TMDB.
// Alle filmgegevens hieronder zijn verzonnen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { controleer, sleutelVan, geldigheid, verversNa, MAX_VERZOEKEN } from '../supabase/functions/tmdb/regels.js';
import { compactFilm } from '../supabase/functions/tmdb/compact.js';
import { maakTmdbFunctie, cors } from '../supabase/functions/tmdb/functie.js';
import { verversNa as appVerversNa, DAG, MAX_DAGEN } from '../src/core/tmdb/bewaar.js';
import { fullOf, metaOf } from '../src/core/tmdb/map.js';

test('rem.js in de functie is precies die van de app', () => {
  assert.equal(readFileSync('supabase/functions/tmdb/rem.js', 'utf8'), readFileSync('src/core/tmdb/rem.js', 'utf8'));
});

test('verversNa: zelfde spreiding als in de app', () => {
  for (const id of [1, 550, 862, 123456, 999999999]) assert.equal(verversNa(id), appVerversNa(id));
});

test('controleer: alleen bekende paden, api_key weg, append uit een vaste lijst', () => {
  assert.deepEqual(controleer({ pad: '/movie/550', params: { language: 'en-US', api_key: 'x' } }), { pad: '/movie/550', params: { language: 'en-US' } });
  assert.ok(controleer({ pad: '/discover/movie', params: { 'vote_count.gte': 30, page: 2, include_adult: 'false' } }));
  assert.ok(controleer({ pad: '/search/keyword', params: { query: 'kerst' } }));
  assert.ok(controleer({ pad: '/person/12/movie_credits' }));
  for (const pad of ['/account', '/movie/550/../../account', '/authentication/token/new', '/movie/abc', '/list/1', 'https://evil.example/', '/tv/1'])
    assert.equal(controleer({ pad, params: {} }), null, pad);
  assert.equal(controleer({ pad: '/movie/550', params: { append_to_response: 'credits,account_states' } }), null);
  assert.equal(controleer({ pad: '/discover/movie', params: { append_to_response: 'credits' } }), null, 'append alleen bij /movie/{id}');
  assert.equal(controleer({ pad: '/movie/550', params: { 'Naam-Raar': '1' } }), null);
  assert.equal(controleer({ pad: '/movie/550', params: { query: 'x'.repeat(301) } }), null);
  assert.equal(controleer({ pad: '/movie/550', params: { a: { b: 1 } } }), null);
  assert.equal(controleer({ pad: '/movie/550', params: [] }), null);
  assert.equal(controleer(null), null);
});

test('sleutel: zelfde verzoek in een andere volgorde = zelfde sleutel', () => {
  const a = controleer({ pad: '/movie/550', params: { language: 'en-US', append_to_response: 'videos,credits' } });
  const b = controleer({ pad: '/movie/550', params: { append_to_response: 'credits,videos', language: 'en-US' } });
  assert.equal(sleutelVan(a), sleutelVan(b));
  assert.equal(sleutelVan(controleer({ pad: '/movie/now_playing' })), '/movie/now_playing');
});

test('geldigheid: filmdetails zo lang als de app ze bewaart, met extra\'s 6 dagen, de rest 6 uur; nooit boven 180 dagen', () => {
  const g = (pad, params = {}) => geldigheid(controleer({ pad, params }));
  assert.equal(g('/movie/550'), appVerversNa(550));
  assert.equal(g('/movie/550', { append_to_response: 'credits,watch/providers' }), 6 * DAG);
  assert.equal(g('/discover/movie', { page: 1 }), 6 * 36e5);
  for (let id = 1; id < 400; id += 7) assert.ok(g('/movie/' + id) <= MAX_DAGEN * DAG);
});

// ---------- compact ----------
const persoon = (id, naam, extra) => ({ id, name: naam, profile_path: '/p' + id + '.jpg', popularity: 3.2, gender: 1, credit_id: 'c' + id, ...extra });
const aanbieder = (id, naam, prio) => ({ provider_id: id, provider_name: naam, logo_path: '/l' + id + '.png', display_priority: prio });
const ruw = {
  id: 4242, title: 'De Verzonnen Film', original_title: 'The Made-up Film', release_date: '2019-04-01', poster_path: '/a.jpg',
  backdrop_path: '/b.jpg', vote_average: 7.36, vote_count: 1234, runtime: 101, overview: 'Made-up overview.', adult: false,
  budget: 1e6, revenue: 2e6, tagline: 'x', homepage: 'https://example.invalid', production_companies: [{ id: 1, name: 'X' }],
  genres: [{ id: 18, name: 'Drama' }, { id: 35, name: 'Comedy' }],
  translations: { translations: [
    { iso_639_1: 'nl', iso_3166_1: 'NL', name: 'Nederlands', data: { overview: 'Verzonnen beschrijving.', title: 'NL', tagline: '' } },
    { iso_639_1: 'nl', iso_3166_1: 'BE', data: { overview: '' } },
    { iso_639_1: 'de', iso_3166_1: 'DE', data: { overview: 'Erfunden.' } },
    { iso_639_1: 'en', iso_3166_1: 'US', data: { overview: 'Made-up overview.' } }] },
  credits: {
    crew: [persoon(1, 'Regisseur Een', { job: 'Director', department: 'Directing' }), persoon(2, 'Schrijver', { job: 'Writer' }), persoon(3, 'Regisseur Twee', { job: 'Director' })],
    cast: Array.from({ length: 14 }, (_, i) => persoon(100 + i, 'Speler ' + i, { character: 'Rol ' + i, order: i }))
  },
  'watch/providers': { results: {
    NL: { link: 'https://example.invalid/nl', flatrate: [aanbieder(8, 'Dienst A', 2), aanbieder(119, 'Dienst B', 1)], ads: [aanbieder(300, 'Gratis C', 5)], rent: [aanbieder(2, 'Huur', 3)] },
    US: { link: 'https://example.invalid/us', buy: [aanbieder(3, 'Koop', 1)] },
    DE: { link: 'https://example.invalid/de', flatrate: [aanbieder(9, 'Weg', 1)] } } },
  videos: { results: [{ site: 'Vimeo', type: 'Trailer', key: 'v' }, { site: 'YouTube', type: 'Teaser', key: 't', official: true, name: 'x', size: 1080 }, { site: 'YouTube', type: 'Trailer', key: 'k', official: false }] },
  recommendations: { page: 1, results: Array.from({ length: 16 }, (_, i) => ({ id: 5000 + i, title: 'Aanrader ' + i, original_title: 'Rec ' + i, release_date: '2020-01-0' + (i % 9 + 1), poster_path: '/r' + i + '.jpg', backdrop_path: null, vote_average: 6.5, vote_count: 10 + i, adult: i === 3, overview: 'lang verhaal', genre_ids: [18], popularity: 1 })) }
};
const zonderAt = ({ m, recs }) => { const z = x => { const { at, ...rest } = x; void at; return rest }; return { m: z(m), recs: recs.map(z) } };

test('compact: de app haalt er precies hetzelfde uit als uit het volledige antwoord', () => {
  assert.deepEqual(zonderAt(fullOf(compactFilm(ruw))), zonderAt(fullOf(ruw)));
  const { m } = fullOf(ruw);   // de vergelijking zegt niets als fullOf zelf iets mist
  assert.equal(m.rec.length, 12); assert.equal(m.dir.length, 2); assert.equal(m.cast.length, 10); assert.equal(m.ovt.nl, 'Verzonnen beschrijving.');
  assert.deepEqual(m.wp.flat.map(p => p[0]), [119, 8]); assert.deepEqual(m.wp.free.map(p => p[0]), [300]); assert.equal(m.tr, 'k', 'een trailer gaat voor een teaser');
  const kort = { ...ruw }; for (const k of ['translations', 'credits', 'watch/providers', 'videos', 'recommendations']) delete kort[k];
  const { at, ...a } = metaOf(compactFilm(kort)), { at: at2, ...b } = metaOf(kort); void at; void at2;
  assert.deepEqual(a, b, 'zonder extra\'s: metaOf gelijk');
});

test('compact: alleen nl + en, alleen NL + US, kleiner', () => {
  const c = compactFilm(ruw);
  assert.deepEqual(c.translations.translations.map(x => x.iso_639_1 + '-' + x.iso_3166_1), ['nl-NL', 'en-US']);
  assert.deepEqual(Object.keys(c['watch/providers'].results), ['NL', 'US']);
  assert.equal(c.credits.cast.length, 10);
  assert.equal(c.budget, undefined);
  assert.ok(JSON.stringify(c).length < JSON.stringify(ruw).length * 0.6, 'flink kleiner');
  assert.equal(compactFilm(null), null);
});

// ---------- de functie ----------
function nepDb({ cache = new Map(), uit = false, leesFout = false } = {}) {
  const log = { geschreven: [], geteld: [], gelezen: [] };
  return {
    log, cache,
    async lees(s, nu) { log.gelezen.push(s); if (leesFout) throw new Error('db weg'); return new Map(s.filter(k => cache.has(k) && cache.get(k).geldig_tot > nu).map(k => [k, cache.get(k)])) },
    async schrijf(rijen) { log.geschreven.push(...rijen); rijen.forEach(r => cache.set(r.sleutel, r)) },
    async tel(t) { log.geteld.push(t) },
    async tmdbUit() { return uit }
  };
}
function nepTmdb(status = () => 200) {
  const urls = [], koppen = [];
  const haal = async (url, opt) => {
    urls.push(url); koppen.push(opt.headers.Authorization);
    const pad = new URL(url).pathname.replace('/3', ''), s = status(pad);
    return new Response(JSON.stringify(s === 200 ? (pad === '/movie/4242' ? ruw : { pad, results: [] }) : { status_message: 'x' }), { status: s });
  };
  return { haal, urls, koppen };
}
const stil = { error() {} };
function maak({ db = nepDb(), tmdb = nepTmdb(), wie = async t => (t === 'goed' ? 'user-1' : null), nu = () => 1e12 } = {}) {
  const klussen = [];
  const f = maakTmdbFunctie({ token: 'GEHEIM', db, wie, haal: tmdb.haal, nu, naAfloop: p => klussen.push(p), log: stil });
  return { f, db, tmdb, klussen };
}
const vraag = (body, { kop = 'Bearer goed', methode = 'POST', origin = 'capacitor://localhost' } = {}) =>
  new Request('https://x.supabase.co/functions/v1/tmdb', { method: methode, headers: { ...(kop ? { Authorization: kop } : {}), Origin: origin }, body: body === undefined ? undefined : JSON.stringify(body) });

test('niet ingelogd of een anon-token: 401, niets naar TMDB', async () => {
  const { f, tmdb } = maak();
  assert.equal((await f(vraag({ verzoeken: [{ pad: '/movie/1' }] }, { kop: null }))).status, 401);
  assert.equal((await f(vraag({ verzoeken: [{ pad: '/movie/1' }] }, { kop: 'Bearer anon' }))).status, 401);
  assert.equal(tmdb.urls.length, 0);
});

test('OPTIONS en CORS: alleen de app, de dev-server en GitHub Pages', async () => {
  const { f } = maak();
  const r = await f(vraag(undefined, { methode: 'OPTIONS' }));
  assert.equal(r.status, 200); assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'capacitor://localhost');
  assert.equal(r.headers.get('Access-Control-Max-Age'), '86400', 'preflight onthouden');
  assert.equal(cors('http://mijn-mac.local:5173')['Access-Control-Allow-Origin'], 'http://mijn-mac.local:5173');
  assert.equal(cors('https://superlaulau001.github.io')['Access-Control-Allow-Origin'], 'https://superlaulau001.github.io');
  assert.equal(cors('https://evil.example')['Access-Control-Allow-Origin'], undefined);
  assert.equal((await f(vraag(undefined, { methode: 'GET' }))).status, 405);
});

test('noodknop tmdbUit: 503 en niets naar TMDB', async () => {
  const { f, tmdb } = maak({ db: nepDb({ uit: true }) });
  const r = await f(vraag({ verzoeken: [{ pad: '/movie/1' }] }));
  assert.equal(r.status, 503); assert.deepEqual(await r.json(), { fout: 'tmdb-uit' });
  assert.equal(tmdb.urls.length, 0);
});

test('bundel: cache, TMDB, dubbele en verboden verzoeken; token in de header, niet in de URL', async () => {
  const db = nepDb({ cache: new Map([['/movie/now_playing?region=NL', { data: { uit: 'cache' }, at: 5e11, geldig_tot: 2e12 }]]) });
  const { f, tmdb, klussen } = maak({ db });
  const r = await f(vraag({ verzoeken: [
    { pad: '/movie/now_playing', params: { region: 'NL' } },
    { pad: '/movie/4242', params: { append_to_response: 'credits,translations', language: 'en-US' } },
    { pad: '/account' },
    { pad: '/movie/4242', params: { language: 'en-US', append_to_response: 'translations,credits' } }
  ] }));
  assert.equal(r.status, 200);
  const { antwoorden: a } = await r.json();
  assert.deepEqual(a[0], { status: 200, data: { uit: 'cache' }, at: 5e11 });
  assert.equal(a[1].status, 200); assert.equal(a[1].at, 1e12); assert.equal(a[1].data.budget, undefined, 'compact');
  assert.deepEqual(a[2], { status: 400, fout: 'niet-toegestaan' });
  assert.deepEqual(a[3], a[1], 'zelfde verzoek in andere volgorde: één keer opgehaald');
  assert.equal(tmdb.urls.length, 1);
  assert.ok(!tmdb.urls[0].includes('GEHEIM') && !tmdb.urls[0].includes('api_key'));
  assert.equal(tmdb.koppen[0], 'Bearer GEHEIM');
  await Promise.all(klussen);
  assert.equal(db.log.geschreven.length, 1);
  assert.equal(db.log.geschreven[0].geldig_tot - db.log.geschreven[0].at, 6 * DAG);
  assert.deepEqual(db.log.geteld, [{ verzoeken: 4, uitCache: 1, naarTmdb: 1 }]);
});

test('TMDB-fouten gaan per verzoek terug en komen niet in de cache', async () => {
  const tmdb = nepTmdb(pad => (pad === '/movie/1' ? 404 : pad === '/movie/2' ? 401 : pad === '/movie/3' ? 500 : 200));
  const { f, db, klussen } = maak({ tmdb });
  const { antwoorden: a } = await (await f(vraag({ verzoeken: [1, 2, 3, 4].map(i => ({ pad: '/movie/' + i })) }))).json();
  assert.deepEqual(a.map(x => x.status), [404, 502, 502, 200]);
  assert.equal(a[1].fout, 'sleutel');
  await Promise.all(klussen);
  assert.deepEqual(db.log.geschreven.map(r => r.sleutel), ['/movie/4']);
});

test('database onbereikbaar: gewoon via TMDB', async () => {
  const { f, tmdb } = maak({ db: nepDb({ leesFout: true }) });
  const { antwoorden: a } = await (await f(vraag({ verzoeken: [{ pad: '/movie/7' }] }))).json();
  assert.equal(a[0].status, 200); assert.equal(tmdb.urls.length, 1);
});

test('verkeerde body: 400', async () => {
  const { f } = maak();
  assert.equal((await f(vraag({}))).status, 400);
  assert.equal((await f(vraag({ verzoeken: [] }))).status, 400);
  assert.equal((await f(vraag({ verzoeken: Array.from({ length: MAX_VERZOEKEN + 1 }, () => ({ pad: '/movie/1' })) }))).status, 400);
  const r = await f(new Request('https://x.supabase.co/functions/v1/tmdb', { method: 'POST', headers: { Authorization: 'Bearer goed' }, body: '{kapot' }));
  assert.equal(r.status, 400);
});

test('sessie in de body (eenvoudig verzoek zonder headers) werkt ook; Server-Timing meet de delen', async () => {
  const { f, tmdb } = maak();
  const r = await f(new Request('https://x.supabase.co/functions/v1/tmdb', { method: 'POST', headers: { 'Content-Type': 'text/plain', Origin: 'capacitor://localhost' },
    body: JSON.stringify({ token: 'goed', verzoeken: [{ pad: '/movie/7' }] }) }));
  assert.equal(r.status, 200); assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'capacitor://localhost');
  assert.equal((await r.json()).antwoorden[0].status, 200); assert.equal(tmdb.urls.length, 1);
  for (const deel of ['sessie', 'cache', 'tmdb', 'totaal']) assert.match(r.headers.get('Server-Timing'), new RegExp(deel + ';dur=\\d+'), deel);
  const fout = await f(new Request('https://x.supabase.co/functions/v1/tmdb', { method: 'POST', body: JSON.stringify({ token: 'fout', verzoeken: [{ pad: '/movie/7' }] }) }));
  assert.equal(fout.status, 401, 'verkeerde sessie in de body: 401');
  assert.equal(tmdb.urls.length, 1, 'en niets naar TMDB');
});

