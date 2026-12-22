// De verbinding met IndexedDB kan wegvallen terwijl de app open blijft: iOS beëindigt het opslagproces van WebKit als er weinig
// geheugen is en de app op de achtergrond staat. Nagedaan in echte WebKit (dec 2026): daarna mislukte elke bewaaractie, tot de app
// helemaal werd afgesloten. Nu opent core/store/local.js hem vanzelf opnieuw.
import 'fake-indexeddb/auto';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
const local = await import('../src/core/store/local.js');
const { store } = await import('../src/core/store/index.js');
local.HEROPEN.pauze = 1;

// elke geopende verbinding onthouden, en het openen kunnen laten mislukken
const echtOpen = indexedDB.open.bind(indexedDB); let verbindingen = [], openMislukt = 0;
indexedDB.open = (...a) => {
  if (openMislukt > 0) {
    openMislukt--; const r = {}; queueMicrotask(() => { r.error = Object.assign(new Error('Connection to Indexed Database server lost'), { name: 'UnknownError' }); r.onerror?.() }); return r;
  }
  const r = echtOpen(...a); r.addEventListener('success', () => verbindingen.push(r.result)); return r;
};
/** Zoals WebKit na het beëindigen van zijn opslagproces: elke transactie geeft InvalidStateError. meld: ook het 'close'-seintje. */
const valWeg = ({ meld = false } = {}) => { const v = verbindingen.at(-1); v.close(); if (meld) v.onclose?.() };

const film = (n, extra = {}) => ({ id: 'id-' + n, user_id: 'a', key: 'm' + n, film_id: n, dirty: 1, ...extra });
const films = async () => (await local.alleRecords('films_v3')).map(r => r.key).sort();

beforeEach(async () => {
  openMislukt = 0; mem.clear();
  await local.open({ user_id: 'a' }); await local.wisAlles();
  verbindingen = [verbindingen.at(-1)];
});

for (const meld of [false, true]) test(`verbinding weg (${meld ? 'met' : 'zonder'} seintje): bewaren, lezen en weghalen gaan gewoon door`, async () => {
  await local.schrijf({ films_v3: [film(1)] });
  valWeg({ meld });
  await local.schrijf({ films_v3: [film(2)] });
  assert.deepEqual(await films(), ['m1', 'm2']);
  valWeg({ meld });
  assert.equal((await local.recordsVan('films_v3', 'a')).length, 2, 'lezen');
  valWeg({ meld });
  await local.wissel({ schrijf: { films_v3: [film(3)] }, weg: { films_v3: ['id-1'] } });
  valWeg({ meld });
  await local.verwijder({ films_v3: ['id-2'] });
  assert.deepEqual(await films(), ['m3']);
  assert.equal(verbindingen.length, 5, 'één keer opnieuw openen per keer dat hij wegviel');
});

test('veel acties tegelijk na het wegvallen: één keer opnieuw openen, alles bewaard', async () => {
  valWeg();
  await Promise.all([1, 2, 3, 4, 5].map(n => local.schrijf({ films_v3: [film(n)] })));
  assert.deepEqual(await films(), ['m1', 'm2', 'm3', 'm4', 'm5']);
  assert.equal(verbindingen.length, 2);
});

test('de store: een cijfer geven nadat de verbinding wegviel, staat echt op het toestel', async () => {
  await store.init();
  valWeg();
  await store.films.put({ key: 'm550', id: 550, t: 'Fight Club', custom: false, rating: 80, watch: false, logs: [{ d: '2026-12-01', r: 80, rev: '', at: 1 }] });
  await store.init();   // app opnieuw geopend
  assert.equal(store.films.get('m550').rating, 80);
});

test('opnieuw openen lukt ook niet: een fout (dan meldt de app het), en de keer daarna wel', async () => {
  valWeg(); openMislukt = 2;
  await assert.rejects(local.schrijf({ films_v3: [film(1)] }), { name: 'UnknownError' });
  await local.schrijf({ films_v3: [film(1)] });
  assert.deepEqual(await films(), ['m1']);
});

test('iets dat niet te bewaren is: fout, niet eindeloos opnieuw, en niets half bewaard', async () => {
  await assert.rejects(local.schrijf({ films_v3: [film(1), { ...film(2), id: undefined }] }), { name: 'DataError' });
  assert.deepEqual(await films(), []);
  assert.equal(verbindingen.length, 1, 'niet opnieuw geopend');
});

test('de TMDB-cache geeft nooit een fout, ook niet zonder verbinding', async () => {
  valWeg(); openMislukt = 9;
  await local.putMeta([{ id: 1, t: 'X' }], () => []); await local.delMeta([1], () => []);
  openMislukt = 0;
  await local.putMeta([{ id: 1, t: 'X' }], () => []);
  assert.deepEqual(await local.allMeta(), [{ id: 1, t: 'X' }]);
});

test('openen bij de start lukt pas de derde keer: geen lege reserve', async () => {
  await local.schrijf({ films_v3: [film(1)] });
  openMislukt = 2;
  assert.equal(await local.open({ user_id: 'a' }), 'ok');
  assert.deepEqual(await films(), ['m1']);
  openMislukt = 3;
  assert.equal(await local.open({ user_id: 'a' }), 'reserve', 'blijft het mislukken, dan de reserve');
});

test('is de opslag zelf weg, dan geen lege aanmaken: een fout, en de volgende start maakt hem opnieuw', async () => {
  await local.open({ user_id: 'a' }); valWeg();
  await new Promise((res, rej) => { const r = indexedDB.deleteDatabase('kijkboek'); r.onsuccess = () => res(); r.onerror = () => rej(r.error) });
  await assert.rejects(local.schrijf({ films_v3: [film(1)] }));
  assert.equal(await local.open({ user_id: 'a' }), 'ok');
  assert.deepEqual(await films(), []);
});

test('één start in de reserve: daar staat na de sync alles, en IndexedDB mist later niets van wat er intussen binnenkwam', async () => {
  const server = nepServer({ user_id: 'acc-1' }), rij = (n, r) => server.stuur('films', [{ id: `00000000-0000-4000-8000-00000000000${n}`, key: 'm' + n, film_id: n, rating: r, custom: false, watch: false, upd: 1, extra: {}, created_at: '2026-12-01T00:00:00Z', deleted_at: null }]);
  const start = async () => { await store.init(); await store.wisselNaar('acc-1'); const stop = store.koppelSync(server); await store.syncNu(); return stop };
  const keys = () => store.films.all().map(f => f.key).sort();
  await rij(1, 80);
  await (await start())(); assert.deepEqual(keys(), ['m1']);
  openMislukt = 3;                       // IndexedDB doet het deze keer niet
  const stop = await start(); assert.equal(store.status().opslag, 'reserve');
  assert.deepEqual(keys(), ['m1'], 'de reserve begint leeg, maar haalt alles op');
  await rij(2, 60); await store.syncNu(); assert.deepEqual(keys(), ['m1', 'm2']);
  await stop();
  await (await start())(); assert.equal(store.status().opslag, 'toestel');
  assert.deepEqual(keys(), ['m1', 'm2'], 'm2 kwam binnen terwijl IndexedDB dicht was');
});

test('de films zijn niet te lezen: niets bewaren en niets synchroniseren, en de volgende start is alles er gewoon', async () => {
  await store.init(); await store.wisselNaar('acc-2');
  await store.films.put({ key: 'm1', id: 1, t: 'X', custom: false, rating: 80, watch: false, logs: [] });
  const echt = IDBIndex.prototype.getAll; IDBIndex.prototype.getAll = () => { throw Object.assign(new Error('kapot'), { name: 'DataError' }) };
  const fout = console.error; console.error = () => {};
  try { assert.deepEqual(await store.init(), { filmsOk: false }) } finally { IDBIndex.prototype.getAll = echt; console.error = fout }
  assert.equal(store.status().opslag, 'niet-klaar');
  await assert.rejects(store.films.put({ key: 'm1', id: 1, t: 'X', custom: false, rating: null, watch: true, logs: [] }));
  assert.throws(() => store.koppelSync(nepServer()), /niet klaar/);
  await store.init(); await store.wisselNaar('acc-2');
  assert.equal(store.films.get('m1').rating, 80);
});
