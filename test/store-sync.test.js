// core/store + sync van begin tot eind (reserve-opslag in Node) tegen een nep-server: bewaren → versturen,
// wijziging van een ander toestel → binnen, zelfde film met een ander id → id van de server.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
const { store } = await import('../src/core/store/index.js');
const { syncNow } = await import('../src/core/store/sync.js');

const server = nepServer({ user_id: 'acc-1' });   // sync alleen met een account: na init wisselNaar('acc-1')
const events = []; let stop;
const ander = (rij) => server.stuur('films', [{ extra: {}, created_at: '2026-12-01T00:00:00Z', deleted_at: null, custom: false, watch: false, upd: 99, ...rij }]);

before(async () => {
  await store.init();
  await store.wisselNaar('acc-1');
  store.subscribe(e => events.push(e.type));
  await store.films.put({ key: 'm550', id: 550, t: 'Fight Club', custom: false, rating: 80, watch: false, logs: [{ d: '2026-12-01', r: 80, rev: '', at: 1 }] });
  stop = store.koppelSync(server);
  await syncNow();
});
after(() => stop());

test('bewaard → verstuurd, zonder TMDB-titel; daarna niets meer te versturen', () => {
  const rij = [...server.tabellen.films.values()][0];
  assert.equal(rij.key, 'm550'); assert.equal(rij.rating, 80); assert.equal(rij.t, undefined);
  assert.equal(server.tabellen.kijkbeurten.size, 1);
  assert.equal(store.status().nietVerstuurd, 0); assert.ok(store.status().laatsteSync);
});

test('alleen iets verstuurd: geen seintje dat er nieuwe gegevens zijn, wel een licht seintje dat het verstuurd is', async () => {
  events.length = 0; const d = store.films.kopie(store.films.get('m550')); d.fav = 3; await store.films.put(d); await syncNow(); await syncNow();
  assert.deepEqual(events.filter(e => e !== 'films'), ['verstuurd'], 'één keer, en niet na een ronde waarin niets gebeurde'); d.fav = 0; await store.films.put(d); await syncNow();
});

test('wijziging van een ander toestel komt binnen; titel blijft; schermen krijgen een seintje', async () => {
  const id = [...server.tabellen.films.values()][0].id;
  await ander({ id, key: 'm550', film_id: 550, rating: 100 });
  await server.stuur('kijkbeurten', [{ ...[...server.tabellen.kijkbeurten.values()][0], r: 100 }]);   // een cijfer verandert altijd op allebei
  await ander({ id: '00000000-0000-4000-8000-000000000013', key: 'm13', film_id: 13, rating: 90 });
  events.length = 0;
  await syncNow();
  assert.equal(store.films.get('m550').rating, 100); assert.equal(store.films.get('m550').t, 'Fight Club');
  assert.equal(store.films.get('m550').logs.length, 1);
  assert.equal(store.films.get('m13').rating, 90); assert.equal(store.films.get('m13').t, '');
  assert.ok(events.includes('sync'));
});

test('een open filmscherm (eigen kopie) terwijl er een cijfer van een ander toestel binnenkomt: bewaren draait dat niet terug', async () => {
  const scherm = store.films.kopie(store.films.get('m550')); assert.equal(scherm.logs[0].r, 100);
  const film = [...server.tabellen.films.values()].find(r => r.key === 'm550'), beurt = [...server.tabellen.kijkbeurten.values()].find(r => r.film_key === 'm550');
  await server.stuur('films', [{ ...film, rating: 60 }]); await server.stuur('kijkbeurten', [{ ...beurt, r: 60 }]); await syncNow();
  assert.ok(store.films.anders(scherm), 'het scherm loopt achter');
  events.length = 0; scherm.fav = 5; await store.films.put(scherm); await syncNow();
  const d = store.films.get('m550'); assert.deepEqual([d.logs[0].r, d.rating, d.fav], [60, 60, 5]); assert.ok(events.includes('sync'), 'het scherm tekent opnieuw');
  const opServer = [...server.tabellen.films.values()].find(r => r.key === 'm550'); assert.deepEqual([opServer.rating, opServer.fav], [60, 5]);
  assert.equal([...server.tabellen.kijkbeurten.values()].find(r => r.film_key === 'm550').r, 60);
});

test('zelfde film met een ander id: het toestel neemt het id van de server over, en blijft dat gebruiken', async () => {
  const serverId = '00000000-0000-4000-8000-000000000603';
  await ander({ id: serverId, key: 'm603', film_id: 603, rating: 60 });
  await store.films.put({ key: 'm603', id: 603, t: 'The Matrix', custom: false, rating: 70, watch: false, logs: [] });
  await syncNow();
  const opServer = [...server.tabellen.films.values()].filter(r => r.key === 'm603');
  assert.equal(opServer.length, 1); assert.equal(opServer[0].id, serverId); assert.equal(opServer[0].rating, 70);
  await store.films.put({ ...store.films.get('m603'), rating: 74 });
  await syncNow();
  const nu = [...server.tabellen.films.values()].filter(r => r.key === 'm603');
  assert.equal(nu.length, 1); assert.equal(nu[0].rating, 74);
  assert.equal(store.films.get('m603').t, 'The Matrix');
  assert.equal(store.status().nietVerstuurd, 0);
});

test('lijsten en voorkeuren gaan ook mee', async () => {
  await store.lists.put({ id: 'oud', name: 'Klassiekers', items: [{ id: 550, t: 'Fight Club', at: 1 }], at: 1, upd: 1 });
  await store.prefs.set('mascotte', 'spoel');
  await syncNow();
  assert.deepEqual([...server.tabellen.lijsten.values()][0].items, [{ id: 550, at: 1 }]);
  assert.equal([...server.tabellen.voorkeuren.values()].find(r => r.name === 'mascotte').value, 'spoel');
  assert.equal(store.lists.all()[0].items[0].t, 'Fight Club');
});
