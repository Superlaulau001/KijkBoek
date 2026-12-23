// Zoeken → bladeren: de TMDB-opdracht bij een filter (features/zoeken/query.js).
// Alleen filters zonder trefwoord-opzoeking (seizoen met trefwoord en 'waargebeurd' vragen TMDB om een id).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size } };

const credits = [{ id: 11, job: 'Director' }, { id: 12, job: 'Producer' }, { id: 13, job: 'Writer' }, { id: 13, job: 'Director' }];
const { flags } = await import('../src/flags.js'); flags.accounts = true; flags.tmdbServer = true;
mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
(await import('../src/core/auth/supabase.js')).zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok-1' } } }) } });
globalThis.fetch = async (url, opt) => new Response(JSON.stringify({ antwoorden: JSON.parse(opt.body).verzoeken.map(v => (v.pad === '/person/1/movie_credits' ? { status: 200, data: { crew: credits }, at: Date.now() } : { status: 404, fout: 'nee' })) }), { status: 200 });

const { maakQuery, RUNTIMES } = await import('../src/features/zoeken/query.js');
const { SERV } = await import('../src/core/diensten.js');

const BASIS = { include_adult: 'false', include_video: 'false', sort_by: 'popularity.desc', 'vote_count.gte': '20' };
const p = async F => (await maakQuery(F)).p;

test('leeg filter: populair, geen volwassenen, minimaal 20 stemmen', async () => {
  assert.deepEqual(await maakQuery({}), { mode: 'discover', p: BASIS });
});

test('reeks en "lijkt op" gaan voor alles', async () => {
  assert.deepEqual(await maakQuery({ coll: { id: 10 }, genres: [35] }), { mode: 'coll', id: 10 });
  assert.deepEqual(await maakQuery({ like: { id: 550 } }), { mode: 'like', id: 550 });
});

test('jaar en decennium', async () => {
  assert.equal((await p({ year: 1999 })).primary_release_year, 1999);
  const d = await p({ decade: 1990 });
  assert.equal(d['primary_release_date.gte'], '1990-01-01');
  assert.equal(d['primary_release_date.lte'], '1999-12-31');
});

test('tijd: recent, binnenkort, klassiek', async () => {
  const r = await p({ time: 'recent' });
  assert.match(r['primary_release_date.gte'], /^\d{4}-\d\d-\d\d$/);
  assert.ok(r['primary_release_date.gte'] < r['primary_release_date.lte']);
  const s = await p({ time: 'soon' });
  assert.equal(s['vote_count.gte'], undefined, 'nog niet uit: geen stemmen nodig');
  assert.deepEqual([s.region, s.with_release_type, s['primary_release_date.gte']], ['NL', '2|3', undefined], 'de Nederlandse bioscoopdatum, niet de wereldpremière');
  assert.ok(s['release_date.gte'] > r['primary_release_date.lte'], 'vanaf morgen');
  assert.deepEqual(await p({ time: 'classic' }), { ...BASIS, 'primary_release_date.lte': '1979-12-31', 'vote_count.gte': '800', sort_by: 'vote_count.desc' });
});

test('genres, animatie en seizoen zonder trefwoord samen, zonder dubbele', async () => {
  assert.equal((await p({ genres: [35, 18] })).with_genres, '35,18');
  assert.equal((await p({ genres: [35], anim: 'only' })).with_genres, '35,16');
  assert.equal((await p({ anim: 'none' })).without_genres, '16');
  assert.equal((await p({ genres: [35], season: 'date' })).with_genres, '35,10749', 'date = romantiek + komedie, 35 maar één keer');
  assert.equal((await p({ theme: { id: 9663 } })).with_keywords, '9663');
});

test('looptijd, leeftijd (Kijkwijzer), taal, studio en mensen', async () => {
  assert.deepEqual(RUNTIMES.map(r => r[0]), ['kort', 'normaal', 'lang']);
  const k = await p({ runtime: 'kort' });
  assert.equal(k['with_runtime.lte'], 89); assert.equal(k['with_runtime.gte'], undefined);
  const n = await p({ runtime: 'normaal' });
  assert.deepEqual([n['with_runtime.gte'], n['with_runtime.lte']], [90, 150]);
  const c = await p({ cert: '12' });
  assert.deepEqual([c.certification_country, c['certification.lte']], ['NL', '12']);
  const x = await p({ lang: 'ko', studio: { id: 41077 }, crew: { id: 1 }, cast: { id: 2 } });
  assert.deepEqual([x.with_original_language, x.with_companies, x.with_crew, x.with_cast], ['ko', 41077, 1, 2]);
  assert.equal((await p({ lang: 'zh' })).with_original_language, 'zh|cn', 'Chinees: ook Kantonees');
});

test('regisseur: alleen wat iemand regisseerde, niet wat hij produceerde of schreef', async () => {
  assert.deepEqual([...(await maakQuery({ crew: { id: 1 } })).alleen], [11, 13]);
  assert.equal((await maakQuery({ cast: { id: 1 } })).alleen, undefined);
});

test('lijsten: top, parels, populair', async () => {
  const t = await p({ list: 'top' });
  assert.deepEqual([t.sort_by, t['vote_count.gte']], ['vote_average.desc', '2500']);
  const g = await p({ list: 'gems' });
  assert.deepEqual([g['vote_average.gte'], g['vote_count.gte'], g['vote_count.lte']], ['7.2', '150', '1500']);
  assert.equal((await p({ list: 'pop' })).sort_by, 'popularity.desc');
});

test('alleen op mijn diensten: alleen als je diensten hebt gekozen', async () => {
  assert.equal((await p({ serv: true })).with_watch_providers, undefined, 'geen diensten: filter doet niets');
  SERV.add(8); SERV.add(337);
  try {
    const s = await p({ serv: true });
    assert.deepEqual([s.watch_region, s.with_watch_providers, s.with_watch_monetization_types], ['NL', '8|337', 'flatrate|free|ads']);
  } finally { SERV.clear() }
});
