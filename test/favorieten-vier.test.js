// Hooguit vier favorieten, ook met twee toestellen (nummer 84) en na het terugzetten van een backup (129). En een backup terugzetten zonder verbinding zet geen
// kijkbeurten dubbel (128).
import { mem } from './hulp/browser.js';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

const { store } = await import('../src/core/store/index.js'), { favs, saveDoc, docFor } = await import('../src/core/films.js');
const { toggleFav, hooguitVier } = await import('../src/features/film/logic.js'), { importBackup, backupBlob } = await import('../src/features/dev/logic.js');
const gemeld = []; store.subscribe(e => { if (e.type === 'sync' && e.heel) gemeld.push(...hooguitVier().map(d => d.key)) });   // zoals features/film/index.js
let stop = () => {}, server; after(() => stop());
const hart = (id, fav, o) => ({ key: 'm' + id, id, t: 'F' + id, rating: null, watch: false, logs: [], fav, ...o }), nu = () => favs().map(d => d.id);
const opServer = () => [...server.tabellen.films.values()].filter(r => !r.deleted_at && r.fav).map(r => r.film_id).sort();

before(async () => {
  mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' })); server = nepServer({ user_id: 'acc-1', start: Date.now(), loopt: true });
  await store.init(); await store.wisselNaar('acc-1'); stop = store.koppelSync(server);
});

test('op twee toestellen een vierde favoriet: de laatst gekozen gaat er weer af, ook op de server', async () => {
  for (const id of [1, 2, 3]) await toggleFav(docFor({ id, t: 'F' + id }));
  await store.syncNu();
  // op de laptop koos je film 5, met een kijkbeurt; hier film 4, voordat dit toestel dat wist
  const rij = { id: crypto.randomUUID(), key: 'm5', film_id: 5, custom: false, rating: null, watch: true, watch_at: 5, upd: Date.now() + 5000, fav: Date.now() + 5000, extra: {}, deleted_at: null };
  await server.stuur('films', [rij]);
  assert.equal(await toggleFav(docFor({ id: 4, t: 'F4' })), 'aan');
  await store.syncNu(); await store.syncNu(); await store.syncNu();
  assert.deepEqual(nu(), [1, 2, 3, 4]); assert.deepEqual(gemeld, ['m5']); assert.deepEqual(opServer(), [1, 2, 3, 4]);
  assert.equal(store.films.get('m5').watch, true, 'verder verandert er niets aan die film');
});

test('een backup terugzetten: wat je nu favoriet hebt gaat voor, en het blijven er vier', async () => {
  const bestand = await backupBlob().text(); await toggleFav(store.films.get('m4')); assert.equal(await toggleFav(docFor({ id: 6, t: 'F6' })), 'aan');
  assert.deepEqual(nu(), [1, 2, 3, 6]); const r = await importBackup(bestand);
  assert.deepEqual([r.ok, r.added], [true, 0], 'film 4 was alleen een hartje: die komt niet leeg terug'); assert.deepEqual(nu(), [1, 2, 3, 6]);
  await toggleFav(store.films.get('m6')); assert.equal((await importBackup(bestand)).added, 1); assert.deepEqual(nu(), [1, 2, 3, 4], 'is er plek, dan komt het hartje terug');
});

test('zonder verbinding: niet terugzetten, want dan kwam elke kijkbeurt er dubbel in', async () => {
  await saveDoc(hart(10, undefined, { rating: 80, logs: [{ d: '2026-12-01', r: 80, rev: 'goed', at: Date.now() - 1000 }] })); await store.syncNu();
  const bestand = await backupBlob().text(); await stop();
  await store.leegAccount(); server.zetOffline(true); const waarschuw = console.warn; console.warn = () => {};
  stop = store.koppelSync(server); assert.deepEqual(await importBackup(bestand), { ok: false, reden: 'eerstOphalen' }); assert.equal(store.films.all().length, 0);
  server.zetOffline(false); console.warn = waarschuw; assert.equal((await importBackup(bestand)).ok, true);
  await store.syncNu(); assert.equal(store.films.get('m10').logs.length, 1); assert.equal([...server.tabellen.kijkbeurten.values()].filter(l => !l.deleted_at).length, 1);
});
