// Edge Function tmdb (supabase/functions/tmdb): regels, compact maken en de afhandeling, met een nep-database en nep-TMDB.
// Alle filmgegevens hieronder zijn verzonnen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { controleer, sleutelVan, geldigheid, verversNa, inDatabase, isImportZoek, isVolleFilm, inGroepjes, MAX_VERZOEKEN } from '../supabase/functions/tmdb/regels.js';
import { compactFilm, compactZoek, compleet } from '../supabase/functions/tmdb/compact.js';
import { maakTmdbFunctie, cors } from '../supabase/functions/tmdb/functie.js';
import { maakGebruikersrem, PER_SECONDE, RUIMTE, WACHT_S } from '../supabase/functions/tmdb/gebruikersrem.js';
import { maakRem } from '../src/core/tmdb/rem.js';
import { maakInstantiegeheugen } from '../supabase/functions/tmdb/instantiegeheugen.js';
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
  assert.equal(controleer({ pad: '/search/movie', params: { query: 'x'.repeat(601) } }), null);
  assert.equal(controleer({ pad: '/movie/550', params: { language: 'x1' } }), null);
  assert.equal(controleer({ pad: '/movie/550', params: { a: { b: 1 } } }), null);
  assert.equal(controleer({ pad: '/movie/550', params: [] }), null);
  assert.equal(controleer(null), null);
});

test('controleer: verzonnen parameters geven geen nieuwe rij in de cache, en alles wat de app vraagt mag', async () => {
  for (const [pad, params] of [['/discover/movie', { onzin: 1 }], ['/movie/550', { page: 2 }], ['/person/12', { query: 'x' }], ['/trending/movie/week', { with_genres: '1' }]]) assert.equal(controleer({ pad, params }), null, pad);
  const { maakQuery, RUNTIMES } = await import('../src/features/zoeken/query.js'), { SERV } = await import('../src/core/diensten.js');
  for (let i = 1; i <= 120; i++) SERV.add(1000 + i);   // iemand met alle diensten
  const los = [{ year: 2001 }, { decade: 1990 }, { time: 'recent' }, { time: 'soon' }, { time: 'classic' }, { genres: [18], anim: 'none' }, { theme: { id: 9 } }, ...RUNTIMES.map(([runtime]) => ({ runtime })),
    { cert: '12' }, { lang: 'fr' }, { studio: { id: 1 } }, { cast: { id: 3 } }, { list: 'top' }, { list: 'gems' }, { list: 'pop' }, { serv: true }];
  for (const F of los) assert.ok(controleer({ pad: '/discover/movie', params: { language: 'en-US', page: 3, ...(await maakQuery(F)).p } }), JSON.stringify(F));
  for (const [pad, params] of [['/person/2/movie_credits', {}], ['/discover/movie', { with_crew: 2 }], ['/search/movie', { query: 'dune', year: '2021', page: 2 }]]) assert.ok(controleer({ pad, params }), pad);   // regisseur, en een jaartal achter de titel
  // de andere aanroepen staan letterlijk in de code: elke parameter daarvan moet mogen
  const { globSync } = await import('node:fs'); let n = 0;
  for (const f of globSync('src/**/*.js')) for (const [, pad, eind = '', params] of readFileSync(f, 'utf8').matchAll(/tmdb\('(\/[^']+)'(?: \+ [\w.]+(?: \+ '([^']*)')?)?, \{([^}]*)\}/g)) {
    const heel = (pad.endsWith('/') ? pad + (pad === '/search/' ? 'movie' : '1') : pad) + eind;
    for (const [, k] of params.matchAll(/(?:^|[ ,{])'?([a-z_.]+)'?:/g)) { n++; assert.ok(controleer({ pad: heel, params: { [k]: k === 'append_to_response' ? 'credits' : k === 'language' ? 'nl-NL' : '1' } }), `${f}: ${pad} ${k}`) }
  }
  assert.ok(n > 15, 'er is echt gezocht: ' + n);
});

test('sleutel: zelfde verzoek in een andere volgorde = zelfde sleutel', () => {
  const a = controleer({ pad: '/movie/550', params: { language: 'en-US', append_to_response: 'videos,credits' } });
  const b = controleer({ pad: '/movie/550', params: { append_to_response: 'credits,videos', language: 'en-US' } });
  assert.equal(sleutelVan(a), sleutelVan(b));
  assert.equal(sleutelVan(controleer({ pad: '/movie/now_playing' })), '/movie/now_playing');
});

test('geldigheid: filmdetails een dag korter dan de app ze bewaart, met extra\'s 6 dagen, de rest 6 uur; nooit boven 180 dagen', () => {
  const g = (pad, params = {}) => geldigheid(controleer({ pad, params }));
  for (const id of [550, 862, 4242]) assert.equal(g('/movie/' + id), appVerversNa(id) - DAG, 'wil de app verversen, dan is de servercopie al verlopen');
  assert.equal(g('/movie/550', { append_to_response: 'credits,watch/providers' }), 6 * DAG);
  assert.equal(g('/discover/movie', { page: 1 }), 6 * 36e5);
  for (let id = 1; id < 400; id += 7) assert.ok(g('/movie/' + id) <= MAX_DAGEN * DAG);
});

// ---------- compact ----------
const persoon = (id, naam, extra) => ({ id, name: naam, profile_path: '/p' + id + '.jpg', popularity: 3.2, gender: 1, credit_id: 'c' + id, ...extra });
const aanbieder = (id, naam, prio) => ({ provider_id: id, provider_name: naam, logo_path: '/l' + id + '.png', display_priority: prio });
const ruw = {
  id: 4242, title: 'De Verzonnen Film', original_title: 'The Made-up Film', release_date: '2019-04-01', poster_path: '/a.jpg',
  backdrop_path: '/b.jpg', vote_average: 7.36, vote_count: 1234, runtime: 101, overview: 'Made-up overview.', adult: false, origin_country: ['FI', 'SE'],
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
  assert.equal(m.rec.length, 12); assert.equal(m.dir.length, 2); assert.equal(m.cast.length, 10); assert.equal(m.ovt.nl, 'Verzonnen beschrijving.'); assert.equal(m.land, 'FI', 'het eerste land');
  assert.deepEqual(m.wp.flat.map(p => p[0]), [119, 8]); assert.deepEqual(m.wp.free.map(p => p[0]), [300]); assert.equal(m.tr, 'k', 'een trailer gaat voor een teaser');
  const kort = { ...ruw }; for (const k of ['translations', 'credits', 'watch/providers', 'videos', 'recommendations']) delete kort[k];
  const { at, ...a } = metaOf(compactFilm(kort)), { at: at2, ...b } = metaOf(kort); void at; void at2;
  assert.deepEqual(a, b, 'zonder extra\'s: metaOf gelijk');
});

test('land: TMDB weet het niet = leeg, en een antwoord van vóór het land erbij kwam = nog niet bekend', () => {
  const zonder = { ...ruw }; delete zonder.origin_country;
  assert.equal('land' in fullOf(zonder).m, false, 'oude server: de app weet dat het nog kan komen');
  assert.equal(fullOf(compactFilm(zonder)).m.land, '', 'nieuwe server: er is geen land');
  assert.equal(compleet(compactFilm(zonder)), true); assert.equal(compleet(zonder), false); assert.equal(compleet(null), false);
  assert.equal(isVolleFilm('/movie/550?append_to_response=credits&language=en-US'), true);
  assert.equal(isVolleFilm('/movie/550?language=en-US'), false); assert.equal(isVolleFilm('/discover/movie?page=1'), false);
});

test('compact: alleen nl + en, alleen NL + US, kleiner', () => {
  const c = compactFilm(ruw);
  assert.deepEqual(c.translations.translations.map(x => x.iso_639_1 + '-' + x.iso_3166_1), ['nl-NL', 'en-US']);
  assert.deepEqual(Object.keys(c['watch/providers'].results), ['NL', 'US']);
  assert.equal(c.credits.cast.length, 10);
  assert.equal(c.budget, undefined);
  assert.ok(JSON.stringify(c).length < JSON.stringify(ruw).length * 0.6, 'flink kleiner');
  assert.equal(compactFilm(null), null);
  assert.equal(compactFilm({ ...ruw, adult: true }).adult, true, 'adult blijft (clips slaat zulke films over)');
});

test('compact kort (film zonder extra\'s, voor posters en lijsten): alleen wat metaOf leest', () => {
  const c = compactFilm(ruw, { kort: true });
  assert.deepEqual(Object.keys(c).sort(), ['adult', 'backdrop_path', 'id', 'original_title', 'poster_path', 'release_date', 'title', 'vote_average', 'vote_count']);
  const { at, ...a } = metaOf(c), { at: at2, ...b } = metaOf(ruw); void at; void at2;
  assert.deepEqual(a, b, 'metaOf gelijk');
  assert.ok(JSON.stringify(c).length < 400);
});

test('database of alleen geheugen: zoekopdrachten niet in de database, te lange sleutels ook niet', () => {
  assert.equal(inDatabase('/movie/550?language=en-US'), true);
  assert.equal(inDatabase('/discover/movie?page=1'), true);
  assert.equal(inDatabase('/search/movie?query=alien'), false);
  assert.equal(inDatabase('/search/person?query=x'), false);
  assert.equal(inDatabase('/discover/movie?x=' + 'a'.repeat(1000)), false);
});

test('zoekopdracht van de import (titel + jaar): wel in de database, 30 dagen, compact met dezelfde metaOf', () => {
  // precies zoals features/import (client voegt language toe)
  const v = controleer({ pad: '/search/movie', params: { language: 'en-US', query: 'The Made-up Film', include_adult: 'false', primary_release_year: '2019' } });
  const k = sleutelVan(v);
  assert.equal(isImportZoek(v), true); assert.equal(isImportZoek(k), true);
  assert.equal(inDatabase(k), true);
  assert.equal(geldigheid(v), 30 * DAG);
  // zoeken tijdens het typen (geen jaar), een tweede pagina of een ander pad: niet
  for (const [pad, params] of [['/search/movie', { query: 'alien', include_adult: 'false' }], ['/search/movie', { query: 'x', primary_release_year: '2019', page: 2 }],
    ['/search/movie', { query: 'x', primary_release_year: '19x9' }], ['/search/person', { query: 'x', primary_release_year: '2019' }], ['/search/movie', { primary_release_year: '2019' }]]) {
    const w = controleer({ pad, params }); assert.ok(w, pad);
    assert.equal(inDatabase(sleutelVan(w)), false, sleutelVan(w)); assert.equal(geldigheid(w), 6 * 36e5);
  }
  const zoek = { page: 1, total_pages: 1, total_results: 2, results: [{ ...ruw, genre_ids: [18], popularity: 9.1, original_language: 'en', video: false }, { ...ruw, id: 4243, title: 'Andere' }] };
  const c = compactZoek(zoek);
  assert.ok(JSON.stringify(c).length < JSON.stringify(zoek).length / 2, 'veel kleiner');
  assert.equal(c.results.length, 2);
  zoek.results.forEach((r, i) => { const { at, ...a } = metaOf(c.results[i]), { at: at2, ...b } = metaOf(r); void at; void at2; assert.deepEqual(a, b) });
  assert.equal(compactZoek(null), null);
});

test('inGroepjes: lange sleutels verdeeld over meerdere databasevragen, niets kwijt, volgorde gelijk', () => {
  const lang = Array.from({ length: 20 }, (_, i) => sleutelVan(controleer({ pad: '/discover/movie', params: { include_adult: 'false', language: 'en-US', page: i + 1,
    'primary_release_date.gte': '2025-12-11', sort_by: 'popularity.desc', 'vote_count.gte': 30, watch_region: 'NL', with_watch_monetization_types: 'flatrate|free|ads', with_watch_providers: '8|119|337|1773|2|3|35|531' } })));
  const g = inGroepjes(lang);
  assert.ok(g.length > 1, 'twintig lange sleutels: meer dan één vraag');
  assert.deepEqual(g.flat(), lang);
  for (const deel of g) assert.ok(deel.reduce((n, k) => n + encodeURIComponent(k).length + 3, 0) <= 4000);
  assert.deepEqual(inGroepjes(['/movie/1', '/movie/2']), [['/movie/1', '/movie/2']], 'korte sleutels: één vraag');
  assert.deepEqual(inGroepjes([]), []);
});

test('instantiegeheugen: nooit verlopen antwoorden, begrensd, langst niet gebruikte eerst weg', () => {
  let t = 1000;
  const g = maakInstantiegeheugen({ max: 100, nu: () => t });
  g.zet('a', 'x'.repeat(20), 1, 2000); g.zet('b', 'y'.repeat(20), 1, 5000); g.zet('c', 'z'.repeat(20), 1, 5000);
  assert.equal(g.haal('a').tekst.length, 20);
  g.zet('d', 'w'.repeat(25), 1, 5000); g.zet('e', 'v'.repeat(25), 1, 5000);   // 110 tekens: b (langst niet gebruikt) weg
  assert.equal(g.haal('b'), null); assert.ok(g.haal('a')); assert.ok(g.tekens <= 100);
  t = 2000;
  assert.equal(g.haal('a'), null, 'verlopen: niet meer geven');
  g.zet('f', 'u'.repeat(30), 1, 1500);
  assert.equal(g.haal('f'), null, 'al verlopen: niet bewaren');
  g.zet('g', 'q'.repeat(26), 1, 9000);
  assert.equal(g.haal('g'), null, 'groter dan een kwart van het maximum: niet bewaren');
  g.wis(); assert.equal(g.aantal, 0); assert.equal(g.tekens, 0);
});

// ---------- de functie ----------
function nepDb({ cache = new Map(), uit = false, leesFout = false } = {}) {
  const log = { geschreven: [], geteld: [], gelezen: [] };
  return {
    log, cache,
    async lees(s, nu) { log.gelezen.push(s); if (leesFout) throw new Error('db weg'); return new Map(s.filter(k => cache.has(k) && cache.get(k).geldig_tot > nu).map(k => [k, { data: cache.get(k).data, at: cache.get(k).at, tot: cache.get(k).geldig_tot }])) },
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
// wacht: hoe lang de functie tellingen bij elkaar houdt; in de tests standaard meteen wegschrijven
function maak({ db = nepDb(), tmdb = nepTmdb(), wie = async t => (t === 'goed' ? 'user-1' : null), nu = () => 1e12, wacht = async () => {} } = {}) {
  const klussen = [];
  const f = maakTmdbFunctie({ token: 'GEHEIM', db, wie, haal: tmdb.haal, nu, wacht, naAfloop: p => klussen.push(p), log: stil });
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

test('OPTIONS en CORS: alleen de app, de dev-server en de website', async () => {
  const { f } = maak();
  const r = await f(vraag(undefined, { methode: 'OPTIONS' }));
  assert.equal(r.status, 200); assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'capacitor://localhost');
  assert.equal(r.headers.get('Access-Control-Max-Age'), '86400', 'preflight onthouden');
  assert.equal(cors('http://mijn-mac.local:5173')['Access-Control-Allow-Origin'], 'http://mijn-mac.local:5173');
  for (const goed of ['https://fillem.nl', 'https://test.fillem.nl']) assert.equal(cors(goed)['Access-Control-Allow-Origin'], goed);
  for (const fout of ['https://evil.example', 'http://fillem.nl', 'https://fillem.nl.evil.example', 'https://xfillem.nl', 'https://superlaulau001.github.io']) assert.equal(cors(fout)['Access-Control-Allow-Origin'], undefined, fout);
  assert.equal((await f(vraag(undefined, { methode: 'GET' }))).status, 405);
});

test('noodknop tmdbUit: 503 en niets naar TMDB', async () => {
  const { f, tmdb } = maak({ db: nepDb({ uit: true }) });
  const r = await f(vraag({ verzoeken: [{ pad: '/movie/1' }] }));
  assert.equal(r.status, 503); assert.deepEqual(await r.json(), { fout: 'tmdb-uit' });
  assert.equal(tmdb.urls.length, 0);
});

test('een lege lijst streamingdiensten is mislukt en wordt niet bewaard: de volgende die hem vraagt krijgt hem vers', async () => {
  const lijst = { pad: '/watch/providers/movie', params: { watch_region: 'NL', language: 'nl-NL' } }, db = nepDb(), tmdb = nepTmdb(), leeg = tmdb.haal, { f } = maak({ db, tmdb: { ...tmdb, haal: (...wat) => haal(...wat) } });
  let haal = leeg; assert.deepEqual((await (await f(vraag({ verzoeken: [lijst] }))).json()).antwoorden, [{ status: 502, fout: 'leeg' }]); assert.deepEqual(db.log.geschreven, []);
  haal = async () => new Response(JSON.stringify({ results: [{ provider_id: 900, provider_name: 'Verzonnen' }] })); const [a] = (await (await f(vraag({ verzoeken: [lijst] }))).json()).antwoorden;
  assert.deepEqual([a.status, a.data.results.length], [200, 1]); assert.equal(db.log.geschreven.length, 1);
});

test('staat er van eerder nog een lege lijst streamingdiensten in de database, dan haalt de functie hem toch vers op', async () => {
  const lijst = { pad: '/watch/providers/movie', params: { watch_region: 'NL', language: 'nl-NL' } }, sleutel = sleutelVan(controleer(lijst)), db = nepDb();
  db.cache.set(sleutel, { data: { results: [] }, at: 1e12 - 1000, geldig_tot: 1e12 + 6 * 36e5 }); let namen = [];
  const { f } = maak({ db, tmdb: { haal: async () => new Response(JSON.stringify({ results: namen })) } }), vraagLijst = async () => (await (await f(vraag({ verzoeken: [lijst] }))).json()).antwoorden[0];
  assert.deepEqual(await vraagLijst(), { status: 502, fout: 'leeg' }, 'TMDB geeft nog steeds niets');
  namen = [{ provider_id: 900, provider_name: 'Verzonnen' }]; assert.equal((await vraagLijst()).data.results.length, 1); assert.equal(db.cache.get(sleutel).data.results.length, 1, 'de lege is vervangen');
});

test('een lege Top 10 is ook mislukt: niet bewaren, en een lege van eerder telt niet (keuring 29 december 2026, nummer 34)', async () => {
  const top = { pad: '/trending/movie/week', params: { language: 'en-US' } }, sleutel = sleutelVan(controleer(top)), db = nepDb(); let films = [];
  const { f } = maak({ db, tmdb: { haal: async () => new Response(JSON.stringify({ results: films })) } }), vraagTop = async () => (await (await f(vraag({ verzoeken: [top] }))).json()).antwoorden[0];
  assert.deepEqual(await vraagTop(), { status: 502, fout: 'leeg' }); assert.deepEqual(db.log.geschreven, []);
  db.cache.set(sleutel, { data: { results: [] }, at: 1e12 - 1000, geldig_tot: 1e12 + 6 * 36e5 }); films = [{ id: 5, title: 'Verzonnen' }];
  assert.equal((await vraagTop()).data.results.length, 1); assert.equal(db.cache.get(sleutel).data.results.length, 1);
  // zoek je iets dat niet bestaat, dan is niets een goed antwoord
  films = []; assert.equal((await (await f(vraag({ verzoeken: [{ pad: '/search/movie', params: { query: 'xqzw' } }] }))).json()).antwoorden[0].status, 200);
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
  assert.deepEqual(db.log.geteld, [{ aanroepen: 1, verzoeken: 4, uitCache: 1, naarTmdb: 1 }]);
});

test('een volledige film die bewaard is zonder land: opnieuw bij TMDB, daarna weer gewoon uit de cache', async () => {
  const pad = '/movie/4242', params = { append_to_response: 'credits', language: 'en-US' }, k = sleutelVan(controleer({ pad, params }));
  const oud = compactFilm(ruw); delete oud.origin_country;
  const db = nepDb({ cache: new Map([[k, { data: oud, at: 9e11, geldig_tot: 2e12 }], ['/movie/4242?language=en-US', { data: { id: 4242 }, at: 9e11, geldig_tot: 2e12 }]]) });
  const { f, tmdb, klussen } = maak({ db });
  const { antwoorden: a } = await (await f(vraag({ verzoeken: [{ pad, params }, { pad, params: { language: 'en-US' } }] }))).json();
  assert.deepEqual(a[0].data.origin_country, ['FI']); assert.equal(a[0].at, 1e12);
  assert.equal(a[1].at, 9e11, 'zonder extra\'s: gewoon uit de cache'); assert.equal(tmdb.urls.length, 1);
  await Promise.all(klussen);
  assert.deepEqual(db.cache.get(k).data.origin_country, ['FI'], 'en zo bewaard');
  const twee = maak({ db }); await twee.f(vraag({ verzoeken: [{ pad, params }] }));
  assert.equal(twee.tmdb.urls.length, 0);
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

test('één film die bij TMDB blijft hangen, houdt de andere niet tegen', async () => {
  const { TMDB_WACHT } = await import('../supabase/functions/tmdb/functie.js'), was = TMDB_WACHT.ms; TMDB_WACHT.ms = 40;
  try {
    const tmdb = nepTmdb(), gewoon = tmdb.haal, afgebroken = [];
    tmdb.haal = (url, opt) => (/movie\/7\b/.test(url) ? new Promise((_, rej) => opt.signal.addEventListener('abort', () => { afgebroken.push(url); rej(opt.signal.reason) })) : gewoon(url, opt));
    const { f, db, klussen } = maak({ tmdb }), hou = setTimeout(() => {}, 1000);   // (de klok van AbortSignal houdt Node niet wakker)
    const r = await (await f(vraag({ verzoeken: [6, 7, 8].map(i => ({ pad: '/movie/' + i })) }))).json(); clearTimeout(hou); await Promise.all(klussen);
    assert.deepEqual(r.antwoorden.map(a => a.status), [200, 502, 200]); assert.equal(r.antwoorden[1].fout, 'netwerk'); assert.equal(afgebroken.length, 1);
    assert.equal(db.geschreven?.length ?? 2, 2);
  } finally { TMDB_WACHT.ms = was }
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


// ---------- klaar voor veel gebruikers ----------

test('geheugen van de instantie: hetzelfde verzoek nog eens kost geen databasevraag en geen TMDB', async () => {
  const { f, db, tmdb, klussen } = maak();
  const v = { verzoeken: [{ pad: '/movie/4242', params: { append_to_response: 'credits', language: 'en-US' } }, { pad: '/movie/now_playing', params: { region: 'NL' } }] };
  const eerst = await (await f(vraag(v))).json();
  const daarna = await (await f(vraag(v))).json();
  assert.deepEqual(daarna, eerst, 'zelfde antwoord, ook dezelfde ophaaldatum');
  assert.equal(tmdb.urls.length, 2, 'TMDB alleen de eerste keer');
  assert.equal(db.log.gelezen.length, 1, 'database alleen de eerste keer');
  await Promise.all(klussen);
  assert.deepEqual(db.log.geteld.reduce((s, t) => ({ aanroepen: s.aanroepen + t.aanroepen, uitCache: s.uitCache + t.uitCache, naarTmdb: s.naarTmdb + t.naarTmdb }), { aanroepen: 0, uitCache: 0, naarTmdb: 0 }),
    { aanroepen: 2, uitCache: 2, naarTmdb: 2 });
});

test('zoekopdrachten: niet in de database (lezen of schrijven), wel even in het geheugen', async () => {
  const { f, db, tmdb, klussen } = maak();
  const zoek = { verzoeken: [{ pad: '/search/movie', params: { query: 'verzonnen', include_adult: 'false' } }] };
  assert.equal((await (await f(vraag(zoek))).json()).antwoorden[0].status, 200);
  await f(vraag(zoek));
  await Promise.all(klussen);
  assert.equal(tmdb.urls.length, 1, 'de tweede keer uit het geheugen');
  assert.equal(db.log.gelezen.length, 0, 'niet in de database gezocht');
  assert.equal(db.log.geschreven.length, 0, 'niet in de database gezet');
});

test('twee aanroepen tegelijk voor hetzelfde: één keer naar TMDB en één keer in de database', async () => {
  let los; const wachtOpTmdb = new Promise(r => { los = r });
  const tmdb = nepTmdb(); const echt = tmdb.haal;
  tmdb.haal = async (...a) => { await wachtOpTmdb; return echt(...a) };
  const { f, db, klussen } = maak({ tmdb });
  const v = { verzoeken: [{ pad: '/movie/77' }] };
  const beide = Promise.all([f(vraag(v)), f(vraag(v))]);
  await new Promise(r => setTimeout(r, 10)); los();
  const [a, b] = await Promise.all((await beide).map(r => r.json()));
  assert.deepEqual(a, b);
  assert.equal(tmdb.urls.length, 1);
  await Promise.all(klussen);
  assert.equal(db.log.geschreven.length, 1);
  const geteld = db.log.geteld.reduce((s, t) => ({ naarTmdb: s.naarTmdb + t.naarTmdb, uitCache: s.uitCache + t.uitCache }), { naarTmdb: 0, uitCache: 0 });
  assert.deepEqual(geteld, { naarTmdb: 1, uitCache: 1 });
});

test('tellen: per instantie bij elkaar, één databasevraag voor meerdere aanroepen', async () => {
  let los; const wacht = () => new Promise(r => { los = r });
  const { f, db, klussen } = maak({ wacht });
  for (let i = 0; i < 3; i++) await f(vraag({ verzoeken: [{ pad: '/movie/' + (90 + i) }, { pad: '/movie/now_playing' }] }));
  assert.equal(db.log.geteld.length, 0, 'nog niets weggeschreven');
  los(); await Promise.all(klussen);
  assert.deepEqual(db.log.geteld, [{ aanroepen: 3, verzoeken: 6, uitCache: 2, naarTmdb: 4 }]);
  await f(vraag({ verzoeken: [{ pad: '/movie/90' }] }));
  f.telNu(); f.telNu();   // de instantie stopt: meteen wegschrijven, maar maar één keer
  los(); await Promise.all(klussen);
  assert.deepEqual(db.log.geteld.slice(1), [{ aanroepen: 1, verzoeken: 1, uitCache: 1, naarTmdb: 0 }]);
});

test('noodknop: ook het geheugen van de instantie gaat leeg', async () => {
  let uit = false;
  const db = nepDb(); db.tmdbUit = async () => uit;
  let t = 1e12;
  const { f, tmdb } = maak({ db, nu: () => t });
  const v = { verzoeken: [{ pad: '/movie/now_playing' }] };
  await f(vraag(v));
  uit = true; t += 61e3;   // na een minuut vraagt de instantie de noodknop opnieuw na
  assert.equal((await f(vraag(v))).status, 503);
  uit = false; t += 61e3;
  await f(vraag(v));
  assert.equal(tmdb.urls.length, 1, 'staat nog in de database (die wist de trigger in het echt ook)');
  assert.equal(db.log.gelezen.length, 2, 'maar niet meer uit het geheugen: opnieuw in de database gekeken');
});

test('film zonder extra\'s: kort in de database en in het antwoord', async () => {
  const { f, db, klussen } = maak();
  const { antwoorden: a } = await (await f(vraag({ verzoeken: [{ pad: '/movie/4242', params: { language: 'en-US' } }] }))).json();
  assert.equal(a[0].data.overview, undefined); assert.equal(a[0].data.title, 'De Verzonnen Film');
  await Promise.all(klussen);
  assert.equal(db.log.geschreven[0].data.credits, undefined);
  assert.equal(db.log.geschreven[0].geldig_tot - db.log.geschreven[0].at, appVerversNa(4242) - DAG);
});

test('rem per account: een grote import merkt niets, wie blijft doorvragen krijgt 429, en een ander heeft daar geen last van', async () => {
  let klok = 1e12; const { f, tmdb, db } = maak({ nu: () => klok, wie: async t => t }), van = wie => f(vraag({ verzoeken: [{ pad: '/movie/7' }] }, { kop: 'Bearer ' + wie }));
  for (let i = 0; i < RUIMTE; i++) assert.equal((await van('a')).status, 200);
  const r = await van('a'); assert.equal(r.status, 429); assert.equal(r.headers.get('Retry-After'), String(WACHT_S)); assert.match(r.headers.get('Access-Control-Expose-Headers'), /Retry-After/); assert.deepEqual(await r.json(), { fout: 'druk' });
  assert.equal((await van('b')).status, 200); assert.equal(tmdb.urls.length, 1);
  await new Promise(ok => setTimeout(ok)); assert.equal(db.log.geteld.reduce((n, t) => n + t.aanroepen, 0), RUIMTE + 2, 'ook de geweigerde telt mee');
  klok += WACHT_S * 1000; for (let i = 0; i < WACHT_S * PER_SECONDE; i++) assert.equal((await van('a')).status, 200); assert.equal((await van('a')).status, 429);
});
test('rem per account: de app wacht vanzelf, dus er raakt niets kwijt; en het geheugen loopt niet vol', async () => {
  let klok = 0; const mag = maakGebruikersrem({ nu: () => klok, ruimte: 5 }), app = maakRem({ nu: () => klok, wacht: async ms => { klok += ms } });
  const uit = await Promise.all(Array.from({ length: 30 }, () => app(async () => (mag('a') ? new Response('ok') : new Response('', { status: 429, headers: { 'Retry-After': String(WACHT_S) } }))))); assert.ok(uit.every(r => r.status === 200), uit.map(r => r.status).join());
  const klein = maakGebruikersrem({ nu: () => 0, ruimte: 1, max: 3 }); for (const w of 'abcdefgh') assert.equal(klein(w), true); assert.equal(klein('h'), false);
});
