// Stap 6: het upgradepad van IndexedDB (v2 → v3) met fake-indexeddb, zoals op een echt toestel.
import 'fake-indexeddb/auto';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// nep-localStorage; `weiger` laat setItem voor die sleutel mislukken (zoals een volle opslag)
const mem = new Map(); let weiger = null;
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { if (k === weiger) throw new Error('QuotaExceededError'); mem.set(k, String(v)) },
  removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null,
  get length() { return mem.size; }
};

const local = await import('../src/core/store/local.js');
const { store } = await import('../src/core/store/index.js');

const AT = 1796256890579;
const V2_FILMS = [
  { key: 'm1', id: 1, t: 'Iron Man', rating: 80, watch: false, logs: [{ d: '2026-01-01', r: 80, rev: '', at: AT }, { d: '2026-02-01', r: 60, rev: 'weer', at: AT + 1 }], upd: AT },
  { key: 'm2', id: 2, t: 'Heat', rating: null, watch: true, watchAt: AT, logs: [], upd: AT }
];

const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) });
const verwijderDb = () => new Promise(res => { const r = indexedDB.deleteDatabase('kijkboek'); r.onsuccess = r.onerror = r.onblocked = () => res() });
/** Een database zoals de oude app (versie 2) hem achterliet. */
async function maakV2() {
  const r = indexedDB.open('kijkboek', 2);
  r.onupgradeneeded = () => { r.result.createObjectStore('films', { keyPath: 'key' }); r.result.createObjectStore('meta', { keyPath: 'id' }) };
  const db = await req(r);
  const t = db.transaction('films', 'readwrite'); V2_FILMS.forEach(d => t.objectStore('films').put(d));
  await new Promise(res => { t.oncomplete = res });
  db.close();
}
/** Database rauw openen (zonder versie: zoals hij nu is). */
const rauw = () => req(indexedDB.open('kijkboek'));
const alles = async (db, s) => req(db.transaction(s).objectStore(s).getAll());

beforeEach(async () => {
  await verwijderDb();
  mem.clear(); weiger = null;
  mem.set('kb-lijsten', JSON.stringify([{ id: 'loud', name: 'Favorieten', items: [{ id: 1 }], at: AT }]));
  mem.set('kb-services', '[8,337]'); mem.set('kb-fix-rw1', '1'); mem.set('kb-instellingen', '{}');
  await maakV2();
});

test('v2 → v3: alles omgezet, snapshot gemaakt, archief blijft staan', async () => {
  assert.equal(await local.open({ user_id: 'lokaal' }), 'ok');
  assert.equal((await local.alleRecords('films_v3')).length, 2);
  assert.equal((await local.alleRecords('logs')).length, 2);
  assert.equal((await local.alleRecords('lists')).length, 1);
  assert.deepEqual((await local.alleRecords('prefs')).map(p => p.name), ['diensten']);
  assert.equal(JSON.parse(mem.get('kb-voor-v3')).films.length, 2, 'snapshot');
  assert.ok(mem.has('kb-lijsten') && mem.has('kb-services'), 'oude sleutels blijven');
  const db = await rauw();
  assert.equal(db.version, 3);
  assert.equal((await alles(db, 'films')).length, 2, 'oude store blijft als archief');
  db.close();
});

test('mislukte snapshot: niets omgezet, v2 blijft intact, later opnieuw proberen lukt', async () => {
  weiger = 'kb-voor-v3';
  assert.equal(await local.open({ user_id: 'lokaal' }), 'migratie-mislukt');
  assert.equal(local.isReserve(), false, 'niet naar de reserve-opslag');
  let db = await rauw();
  assert.equal(db.version, 2);
  assert.deepEqual([...db.objectStoreNames].sort(), ['films', 'meta']);
  assert.deepEqual(await alles(db, 'films'), V2_FILMS);
  db.close();
  assert.equal(mem.has('kb3-films'), false);

  weiger = null;
  assert.equal(await local.open({ user_id: 'lokaal' }), 'ok');
  assert.equal((await local.alleRecords('films_v3')).length, 2);
});

test('store: niet klaar na mislukte migratie, weigert schrijven', async () => {
  weiger = 'kb-voor-v3';
  const r = await store.init();
  assert.deepEqual(r, { filmsOk: false, reden: 'migratie' });
  assert.equal(store.status().opslag, 'niet-klaar');
  await assert.rejects(store.films.put({ key: 'm9', id: 9, t: 'X', logs: [] }));
  await assert.rejects(store.prefs.set('diensten', [1]));
});

test('alles wissen leegt v3, de oude store, kb-voor-v3 en alle kb-* (ook de fix-vlaggen)', async () => {
  await local.open({ user_id: 'lokaal' });
  await local.wisAlles();
  for (const s of ['films_v3', 'logs', 'lists', 'prefs']) assert.equal((await local.alleRecords(s)).length, 0, s);
  const db = await rauw();
  assert.equal((await alles(db, 'films')).length, 0, 'oude store leeg');
  db.close();
  assert.deepEqual([...mem.keys()], [], 'geen kb-sleutels meer (herstelacties zijn weg sinds stap 9)');
});

test('store op IndexedDB: weghalen en opnieuw opslaan geeft geen dubbel record', async () => {
  assert.equal((await store.init()).filmsOk, true);
  assert.equal(store.films.get('m1').logs.length, 2);
  await store.films.remove('m1');
  const d = { key: 'm1', id: 1, t: 'Iron Man', rating: 90, watch: false, logs: [{ d: '2026-03-01', r: 90, rev: '', at: AT + 5 }] };
  await store.films.put(d);
  await Promise.all([store.films.put(d), store.films.put(d)]);   // snel achter elkaar
  const recs = (await local.alleRecords('films_v3')).filter(f => f.key === 'm1');
  assert.equal(recs.length, 1); assert.equal(recs[0].deleted_at, null);
  const logs = (await local.alleRecords('logs')).filter(l => l.film_key === 'm1');
  assert.equal(logs.filter(l => !l.deleted_at).length, 1); assert.equal(logs.filter(l => l.deleted_at).length, 2);
});

test('onblocked: melding en wachten tot het oude tabblad dicht is', async () => {
  const oud = await req(indexedDB.open('kijkboek', 2));   // 'ander tabblad' met de oude app, sluit niet vanzelf
  let gemeld = 0;
  const p = local.open({ user_id: 'lokaal', onBlocked: () => { gemeld++; setTimeout(() => oud.close(), 10) } });
  assert.equal(await p, 'ok');
  assert.equal(gemeld, 1);
  assert.equal((await local.alleRecords('films_v3')).length, 2);
});

/** Zoals een nieuwere versie van de app: de database een versie hoger. weg = een store die hij weggooit. */
async function nieuwereApp(weg) {
  const r = indexedDB.open('kijkboek', 9);
  r.onupgradeneeded = () => { r.result.createObjectStore('iets_nieuws', { keyPath: 'id' }); if (weg) r.result.deleteObjectStore(weg) };
  (await req(r)).close();
}
test('de database is al van een nieuwere versie (de website is teruggezet): je films staan er gewoon, ook als de verbinding wegvalt', async () => {
  assert.equal(await local.open({ user_id: 'lokaal' }), 'ok');
  await nieuwereApp();
  assert.equal(await local.open({ user_id: 'lokaal' }), 'ok', 'niet de lege reserve');
  assert.equal((await local.alleRecords('films_v3')).length, 2);
  await nieuwereAppNogEens();   // onze verbinding gaat dicht; daarna opent hij zelf weer
  await local.schrijf({ films_v3: [{ id: 'n', user_id: 'lokaal', key: 'm9', film_id: 9, dirty: 1 }] });
  assert.equal((await local.alleRecords('films_v3')).length, 3);
  assert.equal(await local.open({ user_id: 'lokaal' }), 'ok'); assert.equal((await local.alleRecords('films_v3')).length, 3, 'niet nog eens omgezet');
});
async function nieuwereAppNogEens() { (await req(indexedDB.open('kijkboek', 10))).close() }

test('mist er in die nieuwere database iets dat deze versie nodig heeft, dan niet openen', async () => {
  assert.equal(await local.open({ user_id: 'lokaal' }), 'ok');
  await nieuwereApp('lists');
  assert.notEqual(await local.open({ user_id: 'lokaal' }), 'ok');
});

test('onversionchange: de eigen verbinding gaat dicht als een nieuwere versie wil openen', async () => {
  await local.open({ user_id: 'lokaal' });
  let geblokkeerd = false;
  const r = indexedDB.open('kijkboek', 4); r.onblocked = () => { geblokkeerd = true };
  const db = await req(r);
  assert.equal(geblokkeerd, false); assert.equal(db.version, 4);
  db.close();
});
