// Stap 9: het v2-archief 30 dagen na het omzetten opruimen, maar alleen als v3 minstens zoveel records heeft.
import 'fake-indexeddb/auto';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null,
  get length() { return mem.size; }
};

const local = await import('../src/core/store/local.js');
const { archiefBesluit } = await import('../src/core/store/archief.js');
const { migreerV2 } = await import('../src/core/store/migrate.js');

const DAG = 864e5, AT = 1796256890579;
const V2_FILMS = [
  { key: 'm1', id: 1, t: 'Iron Man', rating: 85, watch: false, logs: [{ d: '2026-01-01', r: 73, rev: '', at: AT }, { d: '2026-02-01', r: 60, rev: 'weer', at: AT + 1 }], upd: AT },
  { key: 'm2', id: 2, t: 'Heat', rating: null, watch: true, watchAt: AT, logs: [], upd: AT }
];
const ARCHIEF = { 'kb-lijsten': JSON.stringify([{ id: 'oud1', name: 'Top', items: [{ id: 1, t: 'Iron Man', at: AT }], at: AT }]),
  'kb-mensen': '[]', 'kb-services': '[8]', 'kb-swipe-nee': '[]', 'kb-lists': '[]', 'kb-tmdb': 'oude-sleutel',
  'kb-fix-lb1': '1', 'kb-fix-rw1': '1', 'kb-fix-sterren1': '1', 'kb-voor-herstel': '[]' };
const BLIJFT = { 'kb-instellingen': '{"taal":"nl"}', 'kb-lastBackup': '1', 'kb-meta': '[]', 'kb-t-resolve': '{"at":1,"ids":{}}' };

const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) });
const verwijderDb = () => new Promise(res => { const r = indexedDB.deleteDatabase('kijkboek'); r.onsuccess = r.onerror = r.onblocked = () => res() });
async function maakV2() {
  const r = indexedDB.open('kijkboek', 2);
  r.onupgradeneeded = () => { r.result.createObjectStore('films', { keyPath: 'key' }); r.result.createObjectStore('meta', { keyPath: 'id' }) };
  const db = await req(r);
  const t = db.transaction('films', 'readwrite'); V2_FILMS.forEach(d => t.objectStore('films').put(d));
  await new Promise(res => { t.oncomplete = res }); db.close();
}
const rauw = async (s) => { const db = await req(indexedDB.open('kijkboek')); const l = await req(db.transaction(s).objectStore(s).getAll()); db.close(); return l };
const eigen = async () => { const o = {}; for (const s of ['films_v3', 'logs', 'lists', 'prefs']) o[s] = await local.alleRecords(s); return o };
const sinds = () => JSON.parse(mem.get('kb-v3-sinds'));

beforeEach(async () => {
  await local.open({ user_id: 'lokaal' }).catch(() => {}); await local.wisAlles().catch(() => {});
  mem.clear(); await verwijderDb();
  await maakV2();
  for (const [k, v] of Object.entries({ ...ARCHIEF, ...BLIJFT })) mem.set(k, v);
  assert.equal(await local.open({ user_id: 'lokaal' }), 'ok');
});

test('besluit: wachten, opruimen, te weinig, onbekend', () => {
  const s = { at: AT, films: 2, logs: 2, lists: 1 };
  assert.equal(archiefBesluit(s, { films: 2, logs: 2, lists: 1 }, AT + 29 * DAG), 'wachten');
  assert.equal(archiefBesluit(s, { films: 2, logs: 2, lists: 1 }, AT + 30 * DAG), 'opruimen');
  assert.equal(archiefBesluit(s, { films: 5, logs: 9, lists: 3 }, AT + 31 * DAG), 'opruimen', 'meer mag');
  assert.equal(archiefBesluit(s, { films: 1, logs: 2, lists: 1 }, AT + 31 * DAG), 'te-weinig');
  assert.equal(archiefBesluit(s, { films: 2, logs: 2, lists: 0 }, AT + 31 * DAG), 'te-weinig');
  assert.equal(archiefBesluit({ films: 2 }, { films: 2 }, AT + 31 * DAG), 'onbekend');
  assert.equal(archiefBesluit(null, {}, AT), 'onbekend');
});

test('omzetten bewaart datum en aantallen, en zet oude cijfers om naar sterren', async () => {
  const s = sinds();
  assert.deepEqual({ films: s.films, logs: s.logs, lists: s.lists }, { films: 2, logs: 2, lists: 1 });
  assert.ok(Math.abs(Date.now() - s.at) < 5000);
  const f = (await local.alleRecords('films_v3')).find(x => x.key === 'm1');
  assert.equal(f.rating, 86, '85 → 86 (stappen van 2, naar boven)');
  assert.deepEqual((await local.alleRecords('logs')).map(l => l.r).sort(), [60, 74]);
});

test('binnen 30 dagen: archief blijft staan', async () => {
  assert.equal(await local.onderhoudArchief(Date.now() + 29 * DAG), 'wachten');
  assert.equal((await rauw('films')).length, 2);
  for (const k of Object.keys(ARCHIEF)) assert.ok(mem.has(k), k);
});

test('na 30 dagen: archief weg, eigen gegevens en andere sleutels onaangeroerd', async () => {
  const voor = await eigen();
  assert.equal(await local.onderhoudArchief(Date.now() + 31 * DAG), 'opruimen');
  assert.equal((await rauw('films')).length, 0, 'oude store leeg');
  for (const k of [...Object.keys(ARCHIEF), 'kb-voor-v3', 'kb-v3-sinds']) assert.equal(mem.has(k), false, k + ' weg');
  for (const [k, v] of Object.entries(BLIJFT)) assert.equal(mem.get(k), v, k + ' blijft');
  assert.deepEqual(await eigen(), voor, 'films_v3, logs, lists en prefs onaangeroerd');
  assert.equal(await local.onderhoudArchief(Date.now() + 40 * DAG), 'geen', 'daarna niets meer te doen');
});

test('zacht verwijderde records tellen mee', async () => {
  const f = (await local.alleRecords('films_v3'))[0];
  await local.schrijf({ films_v3: [{ ...f, deleted_at: new Date().toISOString(), dirty: 1 }] });
  assert.equal(await local.onderhoudArchief(Date.now() + 31 * DAG), 'opruimen');
});

test('minder records in v3 dan omgezet: niet opruimen, wel een waarschuwing', async () => {
  const db = await req(indexedDB.open('kijkboek'));
  const log = (await req(db.transaction('logs').objectStore('logs').getAll()))[0];
  await new Promise(res => { const t = db.transaction('logs', 'readwrite'); t.objectStore('logs').delete(log.id); t.oncomplete = res });
  db.close();
  await local.open({ user_id: 'lokaal' });
  const oud = console.warn, meldingen = []; console.warn = (...a) => meldingen.push(a.join(' '));
  try { assert.equal(await local.onderhoudArchief(Date.now() + 31 * DAG), 'te-weinig') } finally { console.warn = oud }
  assert.equal(meldingen.length, 1); assert.match(meldingen[0], /niet opgeruimd/);
  assert.equal((await rauw('films')).length, 2, 'archief blijft');
  assert.ok(mem.has('kb-voor-v3') && mem.has('kb-v3-sinds') && mem.has('kb-lijsten'));
});

test('al omgezet zonder kb-v3-sinds: krijgt hem met de aantallen van een proef-omzetting', async () => {
  mem.delete('kb-v3-sinds');
  const nu = Date.now();
  assert.equal(await local.onderhoudArchief(nu), 'wachten');
  const s = sinds(), proef = migreerV2({ films: V2_FILMS, lijsten: JSON.parse(ARCHIEF['kb-lijsten']) }, { user_id: 'x', ts: 'x' });
  assert.deepEqual(s, { at: nu, films: proef.films_v3.length, logs: proef.logs.length, lists: proef.lists.length });
  assert.equal(await local.onderhoudArchief(nu + 29 * DAG), 'wachten', 'de 30 dagen tellen vanaf nu');
});

test('nieuw toestel zonder archief: niets te doen', async () => {
  await local.wisAlles(); mem.clear();
  assert.equal(await local.onderhoudArchief(Date.now() + 99 * DAG), 'geen');
  assert.equal(mem.has('kb-v3-sinds'), false);
});
