// Bewaren mislukt (de opslag is vol, of doet het even niet). Vol: eerst de bewaarde posters weg en nog een keer, want je eigen films gaan voor.
// Lukt het echt niet, dan laat de app weer zien wat er op het toestel staat, en geen film die na opnieuw openen weg is.
import 'fake-indexeddb/auto';
import { test, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size } };
const bakken = new Set(); globalThis.caches = { keys: async () => [...bakken], delete: async k => bakken.delete(k) };
const { store } = await import('../src/core/store/index.js');

const proto = IDBObjectStore.prototype, echt = proto.put; let naam = '', gevraagd = 0, vrijNa = Infinity;
/** Vanaf nu mislukt elke put met deze fout. vrij: zodra er geen posters meer zijn, lukt het weer. */
const stuk = (fout, { vrij = false } = {}) => { naam = fout; vrijNa = vrij ? 0 : -1 };
proto.put = function (...a) { gevraagd++; if (naam && !(vrijNa === 0 && !bakken.has('kijkboek-posters-1'))) throw new DOMException('nagedaan', naam); return echt.apply(this, a) };

const film = (id, o = {}) => ({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: 70, watch: false, logs: [{ d: '2026-12-01', r: 70, rev: '', at: id }], ...o });
const LID = '00000000-0000-4000-8000-000000000001', seinen = [];
const beeld = () => ({ films: store.films.all().map(d => [d.key, d.rating, d.watch, d.logs.length]).sort(), lijsten: store.lists.all().map(L => [L.name, L.items.map(i => i.id)]), diensten: store.prefs.get('diensten', null) });

before(async () => { await store.init(); store.subscribe(e => seinen.push(e)); });
beforeEach(async () => {
  naam = ''; await store.wisAlles(); bakken.clear(); ['kijkboek-posters-1', 'kijkboek-posters-2', 'kijkboek-abc'].forEach(k => bakken.add(k));
  await store.films.putMany([film(1), film(2), film(4)]); await store.lists.put({ id: LID, name: 'Mooi', items: [{ id: 1, at: 1 }], at: 1, upd: 1 }); await store.prefs.set('diensten', [8]);
  gevraagd = 0; seinen.length = 0;
});
afterEach(() => { naam = '' });

test('vol: posters weg en dan lukt het, ook voor een lijst en een voorkeur; de app zelf blijft bewaard', async () => {
  for (const doe of [() => store.films.put(film(3)), () => store.lists.put({ ...store.lists.get(LID), name: 'Nieuw' }), () => store.prefs.set('diensten', [8, 9]), () => store.films.putMany([film(4), film(5)])]) {
    bakken.add('kijkboek-posters-1'); stuk('QuotaExceededError', { vrij: true }); await doe();
    assert.deepEqual([...bakken], ['kijkboek-abc']); naam = '';
  }
  const b = beeld(); await store.init(); assert.deepEqual(beeld(), b, 'het staat echt op het toestel'); assert.equal(b.films.length, 5);
});

test('vol zonder posters: één poging, dan de fout', async () => {
  bakken.clear(); stuk('QuotaExceededError');
  await assert.rejects(store.films.put(film(3)), { name: 'QuotaExceededError' }); assert.equal(gevraagd, 1);
});

test('een andere fout: de posters blijven staan', async () => {
  stuk('ConstraintError'); await assert.rejects(store.films.put(film(3)), { name: 'ConstraintError' }); assert.equal(bakken.size, 3);
});

test('mislukt: films, lijst en voorkeur laten weer zien wat er op het toestel staat, en de schermen krijgen een seintje', async () => {
  const voor = beeld(); stuk('ConstraintError');
  const d = store.films.get('m1'); d.watch = true; d.rating = 100; d.logs.push({ d: '2026-12-02', r: 100, rev: 'Wow', at: 9 });
  const L = store.lists.get(LID); L.items.unshift({ id: 2, at: 2 });
  const leeg = store.films.get('m4'); leeg.rating = null; leeg.logs = [];
  for (const p of [store.films.put(d), store.films.put(film(9)), store.films.remove('m2'), store.films.put(leeg, { leegWeg: true }), store.films.putMany([film(3)]),
    store.lists.put(L), store.lists.put({ id: '00000000-0000-4000-8000-000000000002', name: 'Tweede', items: [], at: 1, upd: 1 }), store.prefs.set('diensten', [1, 2])]) await assert.rejects(p);
  assert.deepEqual(beeld(), voor);
  await assert.rejects(store.lists.remove(LID)); assert.deepEqual(beeld(), voor);
  await new Promise(r => setTimeout(r, 5)); assert.ok(seinen.some(e => e.type === 'sync' && e.tabblad));
  naam = ''; await store.films.put({ ...store.films.get('m1'), watch: true }); await store.init();
  assert.deepEqual(beeld().films[0], ['m1', 70, true, 1], 'daarna gaat bewaren gewoon door');
});

test('je werkte intussen verder aan dezelfde film: dan beslist de volgende keer', async () => {
  const d = store.films.get('m1'); let eerste = true; const nu = proto.put;
  proto.put = function (...a) { if (eerste) { eerste = false; throw new DOMException('één keer', 'ConstraintError') } return echt.apply(this, a) };
  try {
    d.rating = 80; d.logs[0].r = 80; const a = store.films.put(d); d.watch = true; const b = store.films.put(d);
    await assert.rejects(a); await b;
  } finally { proto.put = nu }
  await store.init(); assert.deepEqual(beeld().films[0], ['m1', 80, true, 1]);
});

test('reserve-opslag vol: alles of niets, en eerst de filmgegevens van TMDB weg', async () => {
  const { bewaarSamen } = await import('../src/core/store/ruimte.js'), echteSet = localStorage.setItem; let max = Infinity;
  localStorage.setItem = (k, v) => { let n = v.length; for (const [x, y] of mem) if (x !== k) n += y.length; if (n > max) throw new DOMException('vol', 'QuotaExceededError'); mem.set(k, v) };
  try {
    mem.clear(); mem.set('a', 'x'.repeat(40)); mem.set('b', 'y'.repeat(10)); mem.set('kb-meta', 'z'.repeat(30)); max = 80;
    bewaarSamen([['a', 'x'.repeat(50)], ['b', 'y'.repeat(20)]]);
    assert.deepEqual([mem.get('a').length, mem.get('b').length, mem.has('kb-meta')], [50, 20, false], 'je eigen films gaan voor');
    const voor = JSON.stringify([...mem]);
    assert.throws(() => bewaarSamen([['a', 'x'.repeat(5)], ['c', 'nieuw'], ['b', 'y'.repeat(90)]]), { name: 'QuotaExceededError' });
    assert.equal(JSON.stringify([...mem].sort()), JSON.stringify(JSON.parse(voor).sort()), 'alles weer zoals het was');
    // keuring 29 december 2026, nummer 92: de lijsten van TMDB (kb-t-…) bleven staan, en dan paste je film er niet bij
    mem.clear(); mem.set('a', 'x'.repeat(10)); mem.set('kb-meta', 'z'.repeat(5)); for (const l of ['top', 'vel']) mem.set('kb-t-' + l, 'z'.repeat(30)); mem.set('kb-instellingen', 'i'.repeat(5)); max = 80;
    bewaarSamen([['a', 'x'.repeat(60)]]); assert.deepEqual([...mem.keys()].sort(), ['a', 'kb-instellingen'], 'je instellingen blijven'); assert.equal(mem.get('a').length, 60);
  } finally { localStorage.setItem = echteSet }
});
