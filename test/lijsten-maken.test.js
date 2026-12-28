// Een lijst maken of aanpassen: wat er op het affiche komt, uit welke films je kiest en wat er bewaard wordt (features/lijsten/maak-logic.js).
import './hulp/browser.js';
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
const { store } = await import('../src/core/store/index.js');
const { META } = await import('../src/core/tmdb/meta.js');
const L = await import('../src/features/lijsten/logic.js'), M = await import('../src/features/lijsten/maak-logic.js');
const { fmtDag, today } = await import('../src/core/format.js'), { T } = await import('../src/core/tmdb/client.js');
await import('../src/features/lijsten/index.js');   // de teksten
const film = (id, x = {}) => ({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: null, watch: false, logs: [], ...x });
const gezien = (id, dag, rating) => film(id, { rating, logs: [{ id: crypto.randomUUID(), d: `2026-01-${String(dag).padStart(2, '0')}`, r: rating, rev: '', at: dag }] });
const ids = l => l.map(x => x.id), klaar = (d = {}) => { M.begin(d); return d };

before(() => store.init());
beforeEach(async () => { await store.wisAlles(); META.clear(); M.vergeetConcept(); if (!T.key) T.key = 'proef' });

test('je kiest eerst uit wat je het laatst zag, dan uit je kijklijst en je beste films; niets staat er dubbel', async () => {
  await store.films.putMany([...Array.from({ length: 14 }, (_, i) => gezien(i + 1, i + 1, 60)), gezien(20, 1, 100), film(30, { watch: true, watchAt: 5 }), film(31)]);
  const rij = klaar().rij; assert.deepEqual(rij.slice(0, 3), [14, 13, 12]); assert.deepEqual(rij.slice(12, 14), [30, 20], 'na de laatste twaalf: kijklijst, en dan het hoogste cijfer');
  assert.equal(new Set(rij).size, rij.length); assert.ok(!rij.includes(31), 'niet gezien en niet op je kijklijst');
});
test('niets om uit te kiezen: het zoekveld staat meteen open', () => { const d = klaar(); assert.deepEqual([d.rij, d.zoekt], [[], true]) });
test('bij een lijst die er al is staan alleen films die er nog niet op staan', async () => {
  await store.films.putMany([gezien(1, 1, 80), gezien(2, 2, 80), gezien(3, 3, 80)]);
  const lijst = L.createList({ name: 'A', items: [{ id: 2, t: 'Film 2', at: 1 }] }), d = klaar({ lid: lijst.id }); assert.deepEqual(d.rij, [3, 1]);
  M.filmErop(d, 3); assert.deepEqual(ids(L.listOf(lijst.id).items), [3, 2], 'meteen bewaard, vooraan'); assert.deepEqual(d.rij, [3, 1], 'in de rij blijft alles op zijn plek');
  M.filmErop(d, 3); assert.deepEqual(ids(L.listOf(lijst.id).items), [2]); M.kiesKleur(d, 5); assert.equal(L.listOf(lijst.id).kleur, 5);
});
test('een nieuwe lijst: wat je ziet is wat je krijgt, ook de kleur en het beeld', async () => {
  await store.films.putMany([gezien(1, 1, 80), gezien(2, 2, 80), gezien(3, 3, 80)]); for (const id of [1, 2, 3]) META.set(id, { id, t: 'Film ' + id, at: Date.now(), b: '/b' + id, p: '/p' + id });
  const d = klaar(); M.filmErop(d, 2); M.filmErop(d, 1); M.filmErop(d, 3); assert.deepEqual(ids(M.stand(d).items), [3, 1, 2]);
  assert.equal(M.affiche(d).beeld.breed.id, 2, 'de eerste die je koos'); const ander = M.volgendBeeld(d); assert.equal(ander, 1); M.kiesBeeld(d, ander); d.m.naam = '  Zo   maar ';
  const voor = M.affiche(d), { L: nieuw } = M.maak(d), na = L.afficheVan(nieuw);
  assert.deepEqual([nieuw.name, nieuw.beeld, nieuw.kleur], ['Zo maar', 1, voor.kleur]); assert.deepEqual([na.kleur, na.beeld], [voor.kleur, voor.beeld]);
  const erna = klaar(); assert.deepEqual(M.stand(erna).items, []); assert.notEqual(M.stand(erna).kleur, nieuw.kleur, 'de volgende krijgt een andere kleur');
});
test('zonder naam heet hij naar de dag, en zonder naam en films gebeurt er niets', async () => {
  await store.films.put(gezien(1, 1, 80)); assert.deepEqual(M.maak(klaar()), { mis: 'leeg' });
  const maak = naam => { const d = klaar(); d.m.naam = naam; if (!d.m.items.length) M.filmErop(d, 1); return M.maak(d) }, vandaag = 'Lijst van ' + fmtDag(today());
  assert.equal(maak('').L.name, vandaag); assert.equal(maak('').L.name, vandaag + ' (2)'); assert.deepEqual(maak(vandaag.toUpperCase()), { mis: 'bestaat' });
});
test('waar je aan begon staat er nog als je terugkomt; vanuit een film begint er een nieuwe met die film', async () => {
  await store.films.putMany([gezien(1, 1, 80), gezien(2, 2, 80)]); const d = klaar(); d.m.naam = 'Half af'; M.filmErop(d, 1);
  assert.deepEqual([M.stand(klaar()).naam, ids(M.stand(klaar()).items)], ['Half af', [1]]); assert.deepEqual(klaar().rij[0], 1, 'wat je koos staat vooraan');
  const van = klaar({ id: 2 }); assert.deepEqual([M.stand(van).naam, ids(M.stand(van).items), van.rij], ['', [2], [2, 1]]);
  M.vergeetConcept(); assert.equal(M.stand(klaar()).naam, '', 'na uitloggen is er niets meer van over');
});
test('zoeken: eerst wat TMDB vond, dan je eigen films met die letters, ook die je zelf toevoegde', async () => {
  await store.films.putMany([gezien(1, 1, 80), film(1766000000000, { custom: true, t: 'Film van opa' }), film(7, { t: 'Iets anders' })]);
  assert.deepEqual(M.treffers('film', [{ id: 99 }, { id: 1 }]), [99, 1, 1766000000000]); assert.deepEqual(M.treffers('ópa', []), [1766000000000]);
});
