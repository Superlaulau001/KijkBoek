// Eigen lijsten en de kijklijst: wat erin staat klopt na toevoegen, weghalen, hernoemen, verwijderen en na het verwijderen van een eigen film.
import './hulp/browser.js';
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
const { store } = await import('../src/core/store/index.js');
const { META } = await import('../src/core/tmdb/meta.js');
const { S } = await import('../src/core/shell.js');
const L = await import('../src/features/lijsten/logic.js'), K = await import('../src/features/kijklijst/logic.js');
const { verwijderFilm } = await import('../src/core/films.js');
const { SERV } = await import('../src/core/diensten.js');
const film = (id, x = {}) => ({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: null, watch: false, logs: [{ d: '2026-01-01', r: 70, rev: '', at: 1 }], ...x });
const rust = () => new Promise(r => setTimeout(r, 20));
const inhoud = l => l.items.map(x => x.id);

before(() => store.init());
beforeEach(async () => { await store.wisAlles(); S.onMine = false; META.clear(); SERV.clear() });

test('een eigen film die je verwijdert gaat uit alle lijsten; de rest blijft staan', async () => {
  const eigen = 1766000000000; await store.films.putMany([film(1), film(2), film(eigen, { custom: true, t: 'Vakantiefilm' })]);
  await store.lists.putMany([{ id: 'a', name: 'A', items: [{ id: 1, t: 'Film 1' }, { id: eigen, t: 'Vakantiefilm', custom: true }], upd: 1 }, { id: 'b', name: 'B', items: [{ id: 2, t: 'Film 2' }], upd: 1 }]);
  assert.ok(await verwijderFilm(store.films.get('m' + eigen))); await rust();
  assert.deepEqual(L.lists().map(l => [l.name, inhoud(l)]).sort(), [['A', [1]], ['B', [2]]]);
});

test('lijsten uit een backup: je eigen lijst groeit, een onbekende krijgt een nieuw id (het oude kan van een ander account zijn)', async () => {
  await store.films.putMany([film(1), film(2), film(3)]);
  const eigen = crypto.randomUUID(), vreemd = crypto.randomUUID();
  await store.lists.put({ id: eigen, name: 'Zomer', items: [{ id: 1, t: 'Film 1' }], upd: 1 });
  const backup = [{ id: eigen, name: 'Zomer', items: [{ id: 1, t: 'Film 1' }, { id: 2, t: 'Film 2' }] }, { id: vreemd, name: 'Winter', items: [{ id: 3, t: 'Film 3' }] }];
  assert.equal(L.mergeLists(structuredClone(backup)), 2); await rust();
  const na = () => L.lists().map(l => [l.name, inhoud(l)]).sort(), id = n => L.lists().find(l => l.name === n).id;
  assert.deepEqual(na(), [['Winter', [3]], ['Zomer', [1, 2]]]);
  assert.equal(id('Zomer'), eigen); assert.notEqual(id('Winter'), vreemd);
  L.mergeLists(structuredClone(backup)); await rust(); assert.deepEqual(na(), [['Winter', [3]], ['Zomer', [1, 2]]], 'nog eens terugzetten geeft niets dubbel');
});

test("'Mijn diensten' zegt pas 'niets' als van alle films bekend is waar ze staan", async () => {
  await store.films.putMany([film(1, { watch: true, logs: [] }), film(2, { watch: true, logs: [] }), film(3, { watch: true, logs: [], custom: true })]);
  const { T } = await import('../src/core/tmdb/client.js'); if (!T.key) T.key = 'proef';
  assert.equal(K.dienstenOnbekend(), '', 'schakelaar uit'); S.onMine = true; SERV.add(8);
  assert.equal(K.dienstenOnbekend(), 'ui.laden');
  const bekend = id => META.set(id, { id, t: 'Film ' + id, full: 1, at: Date.now(), wp: { flat: [], free: [], rent: [], buy: [] } });
  bekend(1); assert.equal(K.dienstenOnbekend(), 'ui.laden', 'film 2 nog niet'); bekend(2); assert.equal(K.dienstenOnbekend(), ''); assert.deepEqual(K.watchSorted(), []);
});

test('Kies er een voor mij: nooit twee keer dezelfde achter elkaar, en alleen films die op de lijst staan', async () => {
  await store.films.putMany([film(1, { watch: true, logs: [] }), film(2, { watch: true, logs: [] }), film(3)]);
  let vorige = null; for (let i = 0; i < 40; i++) { const id = K.pickRandom(); assert.ok([1, 2].includes(id)); assert.notEqual(id, vorige); vorige = id }
});
