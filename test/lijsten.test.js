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

test("een backup terugzetten meldt pas 'klaar' als ook je lijsten en makers op het toestel staan: sluit je de app meteen, dan mis je niets", async () => {
  const { importBackup, onBackupImport } = await import('../src/features/dev/logic.js'), { alleRecords } = await import('../src/core/store/local.js');
  onBackupImport(data => ({ lijsten: L.mergeLists(data.lijsten) })); onBackupImport(data => { store.prefs.set('mensen', data.mensen) });   // zoals lijsten en persoon het doen: zonder te wachten
  const r = await importBackup(JSON.stringify({ films: [film(901)], lijsten: [{ id: 'proef', name: 'Voor de proef', items: [{ id: 901, t: 'Film 901', at: 1 }] }], mensen: [{ id: 77, name: 'Een Maker' }] }));
  const [lijsten, prefs] = (await Promise.all(['lists', 'prefs'].map(alleRecords))).map(l => JSON.stringify(l));   // meteen kijken, zonder iets af te wachten
  assert.deepEqual([r.ok, r.lijsten], [true, 1]); assert.ok(lijsten.includes('Voor de proef'), 'de lijst'); assert.ok(prefs.includes('Een Maker'), 'de maker');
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

test('wat je zelf koos (kleur, beeld, volgorde) komt mee uit een backup, en onzin niet', async () => {
  const items = [{ id: 1, t: 'Een' }, { id: 2, t: 'Twee' }];
  L.mergeLists([{ id: 'a', name: 'Goed', items, kleur: 4, beeld: 2, volg: 'jaar' }, { id: 'b', name: 'Mis', items, kleur: 12, beeld: 9, volg: 'zomaar' }, { id: 'c', name: 'Laatst', items, volg: 'laatst' }, { id: 'd', name: 'Eerst', items, volg: 'eerst' }]); await rust();
  const van = n => { const { kleur, beeld, volg } = L.lists().find(l => l.name === n); return [kleur, beeld, volg] };
  assert.deepEqual(van('Goed'), [4, 2, 'jaar']); assert.deepEqual(van('Mis'), [undefined, undefined, undefined]);
  assert.deepEqual([van('Laatst')[2], van('Eerst')[2]], ['laatst', undefined], 'zoals vanzelf staat er nooit bij');
});

test('een lijst in de volgorde die je koos: op cijfer staan films zonder cijfer achteraan', async () => {
  await store.films.putMany([film(1, { rating: 50 }), film(2, { rating: 90 }), film(3, { rating: null, logs: [] })]);
  const A = L.createList({ name: 'A', items: [3, 1, 2].map(id => ({ id, t: 'Film ' + id, at: id })) }), nu = () => L.filmsVan(A).map(x => x.id);
  assert.deepEqual(nu(), [1, 2, 3], 'een nieuwe film komt achteraan'); L.wijzigLijst(A, { volg: 'laatst' }); assert.deepEqual(nu(), [3, 2, 1]); L.wijzigLijst(A, { volg: 'cijfer' }); assert.deepEqual(nu(), [2, 1, 3]); L.wijzigLijst(A, { volg: 'eigen' }); assert.deepEqual(nu(), [3, 1, 2]);
  L.wijzigLijst(A, { volg: undefined }); assert.ok(!('volg' in A), 'weer zoals vanzelf: het veld is weg');
});

test('de plek van een film klopt met de pagina, in elke volgorde, ook als hij er nog niet op staat', async () => {
  await store.films.putMany([1, 2, 3, 4].map(id => film(id, { rating: [50, 90, 70, 80][id - 1] })));
  const A = L.createList({ name: 'A', items: [3, 2, 1].map(id => ({ id, t: 'Film ' + id, at: id })) });
  for (const [volg, plek] of [[undefined, 4], ['laatst', 1], ['cijfer', 2], ['titel', 4], ['eigen', 4]]) {
    L.wijzigLijst(A, { volg }); assert.equal(L.plekVan(A, 4), plek, `op ${volg}`); assert.equal(A.items.length, 3, 'vragen verandert niets');
    L.listToggle(A, 4); assert.deepEqual([L.filmsVan(A).findIndex(x => x.id === 4) + 1, L.plekVan(A, 4)], [plek, plek], `op ${volg}, erin`); L.listToggle(A, 4);
  }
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
