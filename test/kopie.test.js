// De kopie van vóór het overzetten (core/store/kopie.js) in zijn eigen IndexedDB-database: het vangnet als er bij de eerste keer inloggen iets misgaat.
import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size }
};
const { bewaarKopie, leesKopie, wisKopie, wisKopieVan, KOPIE_LS } = await import('../src/core/store/kopie.js');
const k = account => ({ account, at: 1, aantal: { films_v3: 1 }, records: { films_v3: [{ id: 'a' }] } });

test('bewaren, lezen en wissen; alleen die van het eigen account', async () => {
  assert.equal(await leesKopie(), null);
  mem.set(KOPIE_LS, JSON.stringify(k('oud'))); assert.deepEqual(await leesKopie(), k('oud'), 'een kopie van vroeger in localStorage telt ook');
  await bewaarKopie(k('acc-1')); assert.deepEqual(await leesKopie(), k('acc-1')); assert.equal(mem.get(KOPIE_LS), undefined, 'de oude is dan overbodig');
  await wisKopieVan('acc-2'); assert.equal((await leesKopie()).account, 'acc-1', 'die van een ander blijft');
  await wisKopieVan('acc-1'); assert.equal(await leesKopie(), null);
  await bewaarKopie(k('acc-1')); await wisKopie(); assert.equal(await leesKopie(), null);
});

test('de verbinding valt weg (iOS doet dat op de achtergrond): één keer opnieuw, en het lukt gewoon', async () => {
  const proto = IDBDatabase.prototype, echt = proto.transaction; let stuk = 1;
  proto.transaction = function (...a) { if (this.name === 'kijkboek-kopie' && stuk-- > 0) throw new DOMException('gesloten', 'InvalidStateError'); return echt.apply(this, a) };
  try {
    await bewaarKopie(k('acc-1')); stuk = 1; assert.deepEqual(await leesKopie(), k('acc-1'));
    stuk = 9; await assert.rejects(bewaarKopie(k('acc-2')), 'lukt het echt niet, dan een fout: er wordt dan niet overgezet');
  } finally { proto.transaction = echt }
  assert.equal((await leesKopie()).account, 'acc-1'); await wisKopie(); assert.equal(await leesKopie(), null);
});
