// Stap 6: het schema van IndexedDB v3 (met fake-indexeddb, een IndexedDB in het geheugen voor Node).
import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STORES, maakStores } from '../src/core/store/schema.js';

let teller = 0;
function openSchema() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('schema-test-' + (++teller), 1);
    r.onupgradeneeded = () => maakStores(r.result, r.transaction);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
const zet = (db, store, rec) => new Promise((res, rej) => {
  const t = db.transaction(store, 'readwrite'), r = t.objectStore(store).put(rec);
  r.onerror = () => rej(r.error);
  t.oncomplete = () => res('ok'); t.onabort = () => rej(r.error || t.error);
});
const rec = (id, extra) => ({ id, user_id: 'lokaal', created_at: 'T', updated_at: 'T', deleted_at: null, dirty: 1, ...extra });

test('alle stores en indexen bestaan', async () => {
  const db = await openSchema();
  for (const [naam, def] of Object.entries(STORES)) {
    assert.ok(db.objectStoreNames.contains(naam), naam);
    const st = db.transaction(naam).objectStore(naam);
    assert.equal(st.keyPath, 'id');
    for (const [idx] of def.indexes) assert.ok(st.indexNames.contains(idx), `${naam}.${idx}`);
  }
  const f = db.transaction('films_v3').objectStore('films_v3');
  assert.equal(f.index('user_key').unique, true);
  assert.deepEqual(f.index('user_key').keyPath, ['user_id', 'key']);
  const l = db.transaction('logs').objectStore('logs');
  assert.ok(l.indexNames.contains('film_key') && l.indexNames.contains('user_id'));
  db.close();
});

test('films_v3 weigert een tweede record met dezelfde [user_id, key]', async () => {
  const db = await openSchema();
  await zet(db, 'films_v3', rec('a', { key: 'm1' }));
  await assert.rejects(zet(db, 'films_v3', rec('b', { key: 'm1' })), e => e.name === 'ConstraintError');
  assert.equal(await zet(db, 'films_v3', rec('c', { key: 'm1', user_id: 'ander' })), 'ok', 'andere gebruiker mag wel');
  assert.equal(await zet(db, 'films_v3', rec('a', { key: 'm1', t: 'bijgewerkt' })), 'ok', 'zelfde record bijwerken mag');
  db.close();
});

test('prefs weigert een tweede record met dezelfde [user_id, name]', async () => {
  const db = await openSchema();
  await zet(db, 'prefs', rec('a', { name: 'diensten', value: [] }));
  await assert.rejects(zet(db, 'prefs', rec('b', { name: 'diensten', value: [8] })), e => e.name === 'ConstraintError');
  db.close();
});

test('dirty (0/1) en film_key zijn op te vragen via hun index', async () => {
  const db = await openSchema();
  await zet(db, 'logs', rec('l1', { film_key: 'm1', dirty: 1 }));
  await zet(db, 'logs', rec('l2', { film_key: 'm1', dirty: 0 }));
  await zet(db, 'logs', rec('l3', { film_key: 'm2', dirty: 1 }));
  const tel = (idx, waarde) => new Promise(res => { const r = db.transaction('logs').objectStore('logs').index(idx).count(waarde); r.onsuccess = () => res(r.result) });
  assert.equal(await tel('dirty', 1), 2);
  assert.equal(await tel('film_key', 'm1'), 2);
  db.close();
});
