// Vlaggen op afstand (core/opafstand.js) en de noodknop tmdbUit (core/tmdb/noodknop.js). Geen netwerk.
import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, visibilityState: 'visible' };
// laatst bekende vlaggen staan al op het toestel: gelden zodra de module laadt
mem.set('kb-vlaggen', JSON.stringify({ at: 1, rijen: [{ naam: 'chat', aan: true }, { naam: 'devBackup', aan: false }] }));

const { flags } = await import('../src/flags.js');
const standaardDev = true;
const O = await import('../src/core/opafstand.js');

test('bij het laden gelden de bewaarde vlaggen al', () => {
  assert.equal(flags.chat, true);
  assert.equal(flags.devBackup, false);
});

test('pasToe: alleen bekende vlaggen, alleen true/false; commercieel en bouwvlaggen alleen uit', () => {
  const standaard = { a: false, b: true, devBackup: false, gesponsord: false, vriendenDemo: true };
  const d = O.pasToe([
    { naam: 'a', aan: true }, { naam: 'b', aan: false }, { naam: 'onbekend', aan: true }, { naam: 'a', aan: 'ja' },
    { naam: 'devBackup', aan: true }, { naam: 'gesponsord', aan: true }, { naam: 'vriendenDemo', aan: false },
    null, { naam: '__proto__', aan: true }, { naam: 'toString', aan: true }
  ], { ...standaard }, standaard);
  assert.deepEqual(d, { a: true, b: false, devBackup: false, gesponsord: false, vriendenDemo: false });
  assert.deepEqual(O.pasToe('kapot', { a: 1 }, { a: 1 }), { a: 1 });
  void standaardDev;
});

test('verouderd en moetBijwerken', () => {
  assert.equal(O.verouderd('10.21', '10.3'), false);
  assert.equal(O.verouderd('10.21', '10.22'), true);
  assert.equal(O.verouderd('10.21', '11'), true);
  assert.equal(O.verouderd('1.4', '1.4.0'), false);
  assert.equal(O.verouderd('1.4', '1.4.1'), true);
  assert.equal(O.verouderd('10.21', ''), false);
  assert.equal(O.verouderd('10.21', 'abc'), false, 'rare waarde: geen melding');
  assert.equal(O.moetBijwerken([{ naam: 'min_versie', aan: true, waarde: '99.0' }], '10.21'), true);
  assert.equal(O.moetBijwerken([{ naam: 'min_versie', aan: false, waarde: '99.0' }], '10.21'), false, 'uit = geen melding');
  assert.equal(O.moetBijwerken([], '10.21'), false);
});

test('haalVlaggen: bewaart, en meldt noodknop en te oude versie; zonder accounts niets', async () => {
  flags.accounts = false;
  assert.equal(await O.haalVlaggen(), null);
  flags.accounts = true;
  const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
  const rijen = [{ naam: 'tmdbUit', aan: true, waarde: null }, { naam: 'min_versie', aan: true, waarde: '999' }];
  zetClientVoorTest({ from: t => ({ select: async () => (t === 'app_vlaggen' ? { data: rijen, error: null } : { data: null, error: {} }) }) });
  let uit = 0, bij = 0;
  assert.deepEqual(await O.haalVlaggen({ bijTmdbUit: () => uit++, bijBijwerken: () => bij++ }), rijen);
  assert.equal(uit, 1); assert.equal(bij, 1);
  assert.deepEqual(O.bewaardeRijen(), rijen);
  zetClientVoorTest({ from: () => ({ select: async () => ({ data: null, error: { message: 'offline' } }) }) });
  assert.equal(await O.haalVlaggen(), null);
  assert.deepEqual(O.bewaardeRijen(), rijen, 'offline: de vorige waarden blijven');
});

test("accounts kan op afstand niet uit: dan was de app leeg, en ook niet meer aan te zetten", async () => {
  flags.accounts = true; const { zetClientVoorTest } = await import('../src/core/auth/supabase.js'), min = { naam: 'min_versie', aan: false, waarde: null };
  zetClientVoorTest({ from: () => ({ select: async () => ({ data: [{ naam: 'accounts', aan: false, waarde: null }, min], error: null }) }) });
  assert.deepEqual(await O.haalVlaggen(), [min]); assert.equal(flags.accounts, true); assert.deepEqual(O.bewaardeRijen(), [min], 'ook niet bij de volgende start');
});

test('noodknop: alle TMDB-gegevens op het toestel weg, eigen gegevens blijven, daarna geen TMDB meer', async () => {
  mem.set('kb-t-home-cinema', JSON.stringify({ at: Date.now(), l: [1] }));
  mem.set('kb-t-resolve', JSON.stringify({ at: Date.now(), ids: {} }));
  mem.set('kb-home-new', '[]');
  const weg = [];
  const nepCaches = { keys: async () => ['kijkboek-posters-1', 'kijkboek-v9', 'kijkboek-posters-2'], delete: async k => { weg.push(k); return true }, open: async () => ({ delete: async () => true }) };
  globalThis.caches = nepCaches;
  globalThis.location = { href: 'http://localhost/' };
  const { META } = await import('../src/core/tmdb/meta.js');
  META.set(550, { id: 550, t: 'x', at: Date.now() });
  const { T, tmdb } = await import('../src/core/tmdb/client.js');
  const { store } = await import('../src/core/store/index.js');
  await store.init();
  await store.films.put({ key: 'm550', id: 550, t: 'x', custom: false, rating: 80, watch: false, logs: [] });
  await store.tmdbCache.putMany([{ id: 550, t: 'x', at: Date.now() }, { id: 13, t: 'y', at: Date.now() }]);
  assert.equal((await store.tmdbCache.all()).length, 2);
  const { wisTmdbGegevens } = await import('../src/core/tmdb/noodknop.js');
  await wisTmdbGegevens();
  assert.equal((await store.tmdbCache.all()).length, 0, 'store.tmdbCache leeg');
  assert.equal(mem.has('kb-t-home-cinema') || mem.has('kb-t-resolve') || mem.has('kb-home-new'), false, 'kleine TMDB-caches weg');
  await store.init(); assert.equal(store.films.get('m550').rating, 80, 'eigen films blijven');
  assert.equal(META.size, 0);
  assert.deepEqual(weg, ['kijkboek-posters-1', 'kijkboek-posters-2'], 'alleen de posterbakken');
  assert.equal(flags.tmdbUit, true); assert.equal(T.key, '');
  assert.ok(O.bewaardeRijen().some(r => r.naam === 'tmdbUit' && r.aan === true), 'onthouden voor de volgende start');
  await assert.rejects(tmdb('/movie/1'), e => e.uit === true);
});
