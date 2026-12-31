// Je lijsten op Profiel (features/lijsten/overzicht.js): naam, aantal en de eerste posters, in de volgorde van de lijst zelf.
import './hulp/browser.js';
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {} });
const { flags } = await import('../src/flags.js'); flags.venster = false;   // geen echt scherm, dus alles in één keer
const { store } = await import('../src/core/store/index.js');
const { META } = await import('../src/core/tmdb/meta.js');
const { T } = await import('../src/core/tmdb/client.js');
const { S } = await import('../src/core/shell.js');
const { setSetting } = await import('../src/core/settings.js');
const L = await import('../src/features/lijsten/logic.js');
await import('../src/features/lijsten/index.js');
const O = await import('../src/features/lijsten/overzicht.js'), { naamRij } = await import('../src/features/profiel/kop.js');
const it = (id, at, t = 'Film ' + id) => ({ id, t, at }), meta = (id, y = '2000') => META.set(id, { id, t: 'Film ' + id, y, p: `/p${id}.jpg`, at: Date.now() });
const posters = html => [...html.matchAll(/\/p(\d+)\.jpg|<i>([^<]*)<\/i>/g)].map(m => m[1] ? +m[1] : m[2]);
const stukken = html => html.split('<button class="lprog"').slice(1);

before(async () => { await store.init(); T.key = 'nep' });
beforeEach(async () => { await store.wisAlles(); META.clear(); setSetting('kijkVolg', null) });

test('elke lijst is één knop met zijn naam, hoeveel films en de posters; de kijklijst staat vooraan', async () => {
  [1, 2, 3, 4].forEach(id => meta(id)); await store.films.putMany([{ key: 'm4', id: 4, t: 'Film 4', custom: false, rating: null, watch: true, watchAt: 5, logs: [] }]);
  const A = L.createList({ name: 'Met <mama>', items: [it(3, 30), it(2, 20), it(1766000000001, 10, 'De vakantie')] });
  const [kijk, mijn, ...rest] = stukken(O.lijstenOverzicht()); assert.equal(rest.length, 0);
  assert.match(kijk, /data-act="kijklijst"/); assert.deepEqual(posters(kijk), [4]); assert.match(mijn, new RegExp(`data-list="${A.id}"`)); assert.match(mijn, /aria-label="Met &lt;mama&gt;, 3 films"/);
  assert.deepEqual(new Set(posters(mijn)), new Set([3, 2, 'V']), 'een film die je zelf toevoegde krijgt zijn eerste letter');
});
test('de posters staan in de volgorde van de lijst zelf', () => {
  meta(1, '1990'); meta(2, '2020'); meta(3, '2005'); L.createList({ name: 'A', items: [it(1, 3), it(2, 2), it(3, 1)] }); const [A] = L.lists(), nu = () => posters(stukken(O.lijstenOverzicht())[1]);
  for (const volg of [undefined, 'jaar', 'titel', 'eigen']) { L.wijzigLijst(A, { volg }); assert.deepEqual(nu(), L.filmsVan(A).map(x => x.id), String(volg)) }
});
test('een lege lijst zegt dat hij leeg is, en zonder eigen lijst staat er hoe je er een maakt', () => {
  assert.match(O.lijstenOverzicht(), /plus/); assert.match(stukken(O.lijstenOverzicht())[0], /Nog leeg/); assert.match(O.lijstenKort(3), /Maak een lijst/);
  for (const name of ['Een', 'Twee', 'Drie', 'Vier']) L.createList({ name, items: [] });
  const alle = O.lijstenOverzicht(); assert.equal(stukken(alle).length, 5); assert.ok(!alle.includes('leerst')); assert.match(stukken(alle)[1], /aria-label="[^"]*, Nog leeg"/); assert.equal(stukken(O.lijstenKort(3)).length, 3);
});
test('rechtsboven op Profiel: een plus bij je lijsten, en anders de puntjes', () => {
  const nu = cv => { S.cv = cv; return naamRij() };
  assert.match(nu('lijsten'), /data-act="lmake" aria-label="Nieuwe lijst"/); assert.ok(!nu('lijsten').includes('data-act="mij"'));
  for (const cv of ['profiel', 'dagboek', 'films']) { assert.match(nu(cv), /data-act="mij"/); assert.ok(!nu(cv).includes('lmake'), cv) }
});
