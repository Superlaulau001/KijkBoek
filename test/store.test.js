// core/store in Node: geen IndexedDB, dus de reserve-opslag (localStorage) wordt gebruikt.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

// nep-localStorage in het geheugen
const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: k => mem.delete(k)
};
// bestaande gegevens zoals de oude app ze bewaarde
mem.set('kb-docs', JSON.stringify([{ key: 'm1', id: 1, t: 'Iron Man', logs: [{ d: '2026-12-01', r: 80, at: 1 }], rating: 80 }]));
mem.set('kb-lijsten', JSON.stringify([{ id: 'l1', name: 'Favorieten', items: [{ id: 1 }] }]));
mem.set('kb-services', JSON.stringify([8, 337]));

const { store } = await import('../src/core/store/index.js');
const { getUser } = await import('../src/core/auth/index.js');

before(async () => { const r = await store.init(); assert.equal(r.filmsOk, true); });

test('bestaande gegevens worden geladen', () => {
  assert.equal(store.status().opslag, 'reserve');
  assert.equal(store.films.get('m1').t, 'Iron Man');
  assert.deepEqual(store.prefs.get('diensten', []), [8, 337]);
  assert.equal(store.prefs.get('lijsten', [])[0].name, 'Favorieten');
});

test('gebruiker is lokaal', async () => {
  assert.equal((await getUser()).id, 'lokaal');
  assert.equal(store.status().gebruiker, 'lokaal');
});

test('put, remove en subscribe', async () => {
  const seen = [];
  const stop = store.subscribe(e => seen.push(e.type));
  await store.films.put({ key: 'm2', id: 2, t: 'Heat', logs: [] });
  assert.equal(JSON.parse(mem.get('kb-docs')).length, 2);
  await store.films.remove('m2');
  assert.equal(store.films.has('m2'), false);
  assert.equal(JSON.parse(mem.get('kb-docs')).length, 1);
  stop();
  await store.films.put({ key: 'm3', id: 3, t: 'X', logs: [] });
  assert.deepEqual(seen, ['films', 'films']);
  await store.films.remove('m3');
});

test('putMany bewaart ook de nieuwe films in de reserve-opslag', async () => {
  await store.films.putMany([{ key: 'm4', id: 4, t: 'A', logs: [] }, { key: 'm5', id: 5, t: 'B', logs: [] }]);
  const opgeslagen = JSON.parse(mem.get('kb-docs')).map(d => d.key).sort();
  assert.deepEqual(opgeslagen, ['m1', 'm4', 'm5']);
});

test('voorkeuren bewaren', () => {
  store.prefs.setSync('swipeNee', [10, 11]);
  assert.equal(mem.get('kb-swipe-nee'), '[10,11]');
  assert.throws(() => store.prefs.setSync('bestaatniet', 1));
});

test('exportAll heeft de vorm van de backup (versie 2)', () => {
  const x = store.exportAll();
  assert.deepEqual(Object.keys(x), ['app', 'versie', 'gemaakt', 'films', 'lijsten', 'diensten', 'mensen']);
  assert.equal(x.versie, 2);
  assert.equal(x.films.length, 3);
});

test('clear wist alles', async () => {
  await store.films.clear();
  assert.equal(store.films.all().length, 0);
  assert.equal(mem.get('kb-docs'), '[]');
});
