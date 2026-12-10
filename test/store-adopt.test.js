// core/store: overzetten naar een account van begin tot eind (reserve-opslag in Node), daarna sync.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
// gegevens zoals de oude app ze bewaarde (worden bij init omgezet naar v3, user 'lokaal')
mem.set('kb-docs', JSON.stringify([
  { key: 'm550', id: 550, t: 'Fight Club', rating: 80, watch: false, logs: [{ d: '2026-12-01', r: 80, at: 1 }] },
  { key: 'm13', id: 13, t: 'Forrest Gump', rating: null, watch: true, logs: [] }
]));
mem.set('kb-lijsten', JSON.stringify([{ id: 'l1', name: 'Favorieten', items: [{ id: 550, t: 'Fight Club' }] }]));
mem.set('kb-services', JSON.stringify([8, 337]));

const { store } = await import('../src/core/store/index.js');
const { syncNow } = await import('../src/core/store/sync.js');
const server = nepServer({ user_id: 'acc-1' });
let stop;

before(async () => { await store.init(); });
after(() => stop && stop());

test('overzetten: zelfde films op het scherm, nu van het account, met een kopie vooraf', async () => {
  const voor = JSON.stringify(store.exportAll().films);
  const uit = await store.zetOverNaar('acc-1', server);
  assert.equal(uit.samengevoegd, false); assert.ok(uit.overgezet >= 5);
  assert.equal(store.status().gebruiker, 'acc-1');
  assert.equal(JSON.stringify(store.exportAll().films), voor, 'niets veranderd voor de gebruiker');
  assert.equal(store.lists.all()[0].name, 'Favorieten'); assert.deepEqual(store.prefs.get('diensten'), [8, 337]);
  const kopie = JSON.parse(mem.get('kb-adopt-kopie'));
  assert.equal(kopie.account, 'acc-1'); assert.equal(kopie.aantal.films_v3, 2);
  assert.ok(JSON.parse(mem.get('kb3-films')).every(r => r.user_id === 'acc-1'));
});

test('daarna sync: alles op de server; tweede keer overzetten doet niets', async () => {
  stop = store.koppelSync(server); await syncNow();
  assert.equal(server.tabellen.films.size, 2); assert.equal(server.tabellen.kijkbeurten.size, 1);
  assert.equal(server.tabellen.lijsten.size, 1); assert.equal(server.tabellen.voorkeuren.size, 1);
  assert.equal(store.status().nietVerstuurd, 0);
  assert.deepEqual(await store.zetOverNaar('acc-1', server), { overgezet: 0, samengevoegd: false });
});
