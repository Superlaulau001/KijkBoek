// Een nieuwe lijst maken: wat er in komt, waaruit je kiest en wat er bewaard wordt (features/lijsten/maak-logic.js), en een film zoeken om erbij te zetten
// (erbij-logic.js). Het typen zelf staat in test/formulier.test.js en tools/rooktest/lijsten.mjs.
import './hulp/browser.js';
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
const { store } = await import('../src/core/store/index.js');
const { META } = await import('../src/core/tmdb/meta.js');
const L = await import('../src/features/lijsten/logic.js'), M = await import('../src/features/lijsten/maak-logic.js'), E = await import('../src/features/lijsten/erbij-logic.js');
const { fmtDag, today } = await import('../src/core/format.js'), { T } = await import('../src/core/tmdb/client.js');
await import('../src/features/lijsten/index.js');   // de teksten
const film = (id, x = {}) => ({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: null, watch: false, logs: [], ...x });
const gezien = (id, dag, rating) => film(id, { rating, logs: [{ id: crypto.randomUUID(), d: `2026-01-${String(dag).padStart(2, '0')}`, r: rating, rev: '', at: dag }] });
const ids = l => l.map(x => x.id), klaar = (d = {}) => { M.begin(d); return d }, met = (...films) => { const d = klaar(); d.m.items = []; for (const id of films) M.erbij(d, id); return d };

before(() => store.init());
beforeEach(async () => { await store.wisAlles(); META.clear(); M.vergeetConcept(); if (!T.key) T.key = 'proef' });

test('zolang je niets typt kies je van je kijklijst, zonder wat er al in staat; is die leeg, dan uit wat je het laatst zag', async () => {
  await store.films.putMany([gezien(1, 1, 60), gezien(2, 2, 60), ...Array.from({ length: 7 }, (_, i) => film(30 + i, { watch: true, watchAt: 100 - i }))]);
  const d = klaar(); assert.deepEqual(M.aanbod(d), { zin: 'lijsten.vanKijklijst', ids: [30, 31, 32, 33, 34] }); M.erbij(d, 31); assert.deepEqual(M.aanbod(d).ids, [30, 32, 33, 34, 35]);
  for (let id = 30; id < 37; id++) M.erbij(d, id); assert.deepEqual(M.aanbod(d), { zin: 'lijsten.vanLaatst', ids: [2, 1] }, 'alles van je kijklijst staat er al in'); M.erbij(d, 2); assert.deepEqual(M.aanbod(d).ids, [1]);
});
test('je films komen achter elkaar te staan, nooit dubbel, en de lijst die je maakt heeft dezelfde volgorde', async () => {
  await store.films.putMany([1, 2, 3, 4].map(id => gezien(id, id, 80))); const d = met(3, 1, 4, 1, 2); assert.deepEqual(ids(d.m.items), [3, 1, 4, 2]); M.eraf(d, '4'); assert.deepEqual(ids(d.m.items), [3, 1, 2]);
  d.m.naam = '  Zo   maar '; const { L: nieuw } = M.maak(d); assert.deepEqual([nieuw.name, ids(L.filmsVan(nieuw)), nieuw.volg], ['Zo maar', [3, 1, 2], undefined]);
  assert.equal(new Set(nieuw.items.map(it => it.at)).size, 3, 'elke film een eigen tijd'); assert.deepEqual(ids(nieuw.items), [2, 1, 3], 'in items staat de laatste vooraan');
  L.listToggle(nieuw, 4); assert.deepEqual(ids(L.filmsVan(nieuw)), [3, 1, 2, 4], 'en een film die er later bij komt, komt achteraan');
  assert.deepEqual(klaar().m.items, [], 'de volgende begint leeg');
});
test('zonder naam heet hij naar de dag, en zonder naam en films gebeurt er niets', async () => {
  await store.films.put(gezien(1, 1, 80)); assert.deepEqual(M.maak(klaar()), { mis: 'leeg' });
  const maak = naam => { const d = met(1); d.m.naam = naam; return M.maak(d) }, vandaag = 'Lijst van ' + fmtDag(today());
  assert.equal(maak('').L.name, vandaag); assert.equal(maak('').L.name, vandaag + ' (2)'); assert.deepEqual(maak(vandaag.toUpperCase()), { mis: 'bestaat' });
});
test('waar je aan begon staat er nog als je terugkomt; vanuit een film begint er een nieuwe met die film', async () => {
  await store.films.putMany([gezien(1, 1, 80), gezien(2, 2, 80)]); const d = met(1); d.m.naam = 'Half af';
  assert.deepEqual([klaar().m.naam, ids(klaar().m.items)], ['Half af', [1]]);
  const van = klaar({ id: 2 }); assert.deepEqual([van.m.naam, ids(van.m.items)], ['', [2]]);
  M.vergeetConcept(); assert.equal(klaar().m.naam, '', 'na uitloggen is er niets meer van over');
});
test('de naam wijzigen: niet naar een naam die je al hebt, en leeg verandert niets', () => {
  const A = L.createList({ name: 'A' }); L.createList({ name: 'B' }); const doe = naam => [M.bewaarNaam({ lid: A.id, naam }), L.listOf(A.id).name];
  assert.deepEqual([doe(' Zomer  aan zee '), doe('b'), doe('  '), doe('zomer aan ZEE')], [[true, 'Zomer aan zee'], [false, 'Zomer aan zee'], [true, 'Zomer aan zee'], [true, 'zomer aan ZEE']]);
  assert.equal(M.bewaarNaam({ lid: 'weg', naam: 'x' }), true);
});
test('zoeken: eerst wat TMDB vond, dan je eigen films met die letters, ook die je zelf toevoegde', async () => {
  await store.films.putMany([gezien(1, 1, 80), film(1766000000000, { custom: true, t: 'Film van opa' }), film(7, { t: 'Iets anders' })]);
  assert.deepEqual(E.treffers('film', [{ id: 99 }, { id: 1 }]), [99, 1, 1766000000000]); assert.deepEqual(E.treffers('ópa', []), [1766000000000]);
});
test('zoeken: wat er al in staat kun je niet nog eens kiezen, en dan staat er waarom er niets is', async () => {
  await store.films.putMany([film(1, { t: 'Boot' }), film(2, { t: 'Boter' })]); const key = T.key; T.key = '';   // zonder TMDB: alleen je eigen films
  try {
    assert.deepEqual(E.vondsten('bo', new Set(['1'])).ids, [2]); assert.deepEqual(E.vondsten('bo', new Set(), 1).ids, [1]);
    assert.deepEqual([E.vondsten('bo', new Set(['1', '2'])).zin, E.vondsten('zzz', new Set()).zin], ['lijsten.staatErAl', 'lijsten.geenFilm']);
  } finally { T.key = key }
});
test('onder een film staat het jaar, en de maker alleen als we die al kennen', async () => {
  await store.films.putMany([film(1766000000000, { custom: true, t: 'Film van opa' })]); META.set(1, { id: 1, t: 'Een', y: '2026', at: Date.now(), dir: [[5, 'Ravi Adan', '']] }); META.set(2, { id: 2, t: 'Twee', y: '1999', at: Date.now() });
  assert.deepEqual([1, 2, 1766000000000].map(id => E.metMaker(id).onder), ['2026, Ravi Adan', '1999', '']);
});
test('in een titel is helder wat je typte: het liefst het begin van een woord', () => {
  assert.deepEqual(E.gemerkt('De laatste kapper', 'ka'), ['De laatste ', 'ka', 'pper']); assert.deepEqual(E.gemerkt('Okapi kan alles', 'KA'), ['Okapi ', 'ka', 'n alles']); assert.deepEqual(E.gemerkt('Kaap Kat', 'ka '), ['', 'Ka', 'ap Kat']);
  assert.deepEqual(E.gemerkt('Mevrouw Okapi', 'ka'), ['Mevrouw O', 'ka', 'pi']); assert.deepEqual(E.gemerkt('Élan', 'elan'), ['', 'Élan', '']); assert.deepEqual(E.gemerkt('Boot', ''), ['', 'Boot', '']);
});
