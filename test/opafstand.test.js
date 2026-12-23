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
mem.set('kb-vlaggen', JSON.stringify({ at: 1, rijen: [{ naam: 'chat', aan: true }, { naam: 'devBackup', aan: false }, { naam: 'groepen', aan: true, waarde: '999.0' }] }));

const { flags } = await import('../src/flags.js');
const standaardDev = true;
const O = await import('../src/core/opafstand.js');

test('bij het laden gelden de bewaarde vlaggen al', () => {
  assert.equal(flags.chat, true);
  assert.equal(flags.devBackup, false);
  assert.equal(flags.groepen, false, 'pas vanaf een versie die er nog niet is');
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

test('een vlag met een versie: aan = pas vanaf die versie, uit = alleen in versies ervoor. Een oude app krijgt zo nooit een functie die daar nog niet af is', () => {
  const standaard = { chat: false, adressen: true, tmdbUit: false, websiteDicht: false }, rij = (naam, aan, waarde) => ({ naam, aan, waarde }), na = (versie, r) => O.pasToe([r], { ...standaard }, standaard, versie)[r.naam];
  for (const [versie, aan] of [['13.9', false], ['13.20', false], ['14.0', true], ['14', true], ['14.1', true], ['100.0', true]]) assert.equal(na(versie, rij('chat', true, '14.0')), aan, 'aan vanaf 14.0: ' + versie);
  for (const [versie, aan] of [['13.20', false], ['14.0', false], ['14.1', true], ['15.0', true]]) assert.equal(na(versie, rij('adressen', false, '14.1')), aan, 'uit tot 14.1: ' + versie);
  for (const leeg of [null, undefined, '', ' ']) assert.deepEqual([na('13.20', rij('chat', true, leeg)), na('13.20', rij('adressen', false, leeg))], [true, false], 'zonder versie: voor iedereen');
  for (const raar of ['14,0', 'v14.0', '14.x', 'straks']) assert.deepEqual([na('13.20', rij('chat', true, raar)), na('13.20', rij('adressen', false, raar))], [false, false], 'een typefout zet nooit iets aan: ' + raar);
  // bij een noodknop telt alleen aan of uit: in waarde kan iets anders staan (website/README.md)
  for (const knop of ['tmdbUit', 'websiteDicht']) for (const waarde of [null, '1.0', '99.0', 'x']) assert.deepEqual([na('13.20', rij(knop, true, waarde)), na('13.20', rij(knop, false, waarde))], [true, false], knop + ' ' + waarde);
});

test('appDicht, de noodknop van de iOS-app: met een versie alleen voor apps die ouder zijn, zonder versie voor allemaal', () => {
  globalThis.Capacitor = { isNativePlatform: () => true };
  const dicht = (versie, aan, waarde) => O.moetDicht([{ naam: 'appDicht', aan, waarde }], versie);
  for (const [versie, moet] of [['1.0', true], ['13.20', true], ['14.0', false], ['14.1', false]]) assert.equal(dicht(versie, true, ' 14.0 '), moet, versie);
  for (const leeg of [null, '', ' ']) assert.equal(dicht('13.20', true, leeg), true, 'zonder versie');
  for (const raar of ['14,0', 'v14', 'alles']) assert.equal(dicht('13.20', true, raar), false, 'een typefout zet niemands app dicht: ' + raar);
  for (const waarde of [null, '14.0']) assert.equal(dicht('13.20', false, waarde), false, 'uit is uit');
  assert.equal(O.moetDicht([], '13.20'), false); delete globalThis.Capacitor; assert.equal(dicht('13.20', true, null), false, 'de website merkt er niets van');
});

test('de noodknop van de website is weer uit, met de goede versie erbij: alleen een oudere website moet de nieuwste ophalen', () => {
  const goed = (versie, aan, waarde) => O.goedeVersie([{ naam: 'websiteDicht', aan, waarde }], versie);
  assert.deepEqual([goed('13.17', false, ' 13.20 '), goed('13.20', false, '13.20'), goed('14.0', false, '13.20')], ['13.20', '', '']);
  assert.equal(goed('13.17', true, '13.20'), '', 'nog dicht: dan het blad'); for (const raar of [null, '', '13,20', 'nieuwste']) assert.equal(goed('13.17', false, raar), '', 'een typefout doet niets: ' + raar);
  for (const rijen of [null, [], [null], [{ naam: 'min_versie', aan: false, waarde: '99.0' }]]) assert.equal(O.goedeVersie(rijen, '13.17'), '');
  globalThis.Capacitor = { isNativePlatform: () => true }; assert.equal(goed('13.17', false, '13.20'), '', 'de iOS-app haalt zijn versie uit de App Store'); delete globalThis.Capacitor;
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
