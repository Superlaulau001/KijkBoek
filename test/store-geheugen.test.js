// core/store met IndexedDB (fake-indexeddb) en de sync tegen een nep-server: na elke sync is het geheugen van de store
// precies gelijk aan wat er op het toestel staat (alsof alles opnieuw gelezen is), en een sync-ronde leest niet meer
// alles van het toestel. Ook: opstarten met een account laadt niet twee keer en tekent niet onnodig opnieuw.
import 'fake-indexeddb/auto';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};

// tellen hoe vaak een hele store van het toestel gelezen wordt (getAll zonder index)
const gelezen = new Map();
const echtGetAll = IDBObjectStore.prototype.getAll;
IDBObjectStore.prototype.getAll = function (...a) { gelezen.set(this.name, (gelezen.get(this.name) || 0) + 1); return echtGetAll.apply(this, a) };
const leesTeller = () => Object.fromEntries([...gelezen].filter(([s]) => s !== 'meta'));

const { store } = await import('../src/core/store/index.js');
const { syncNow } = await import('../src/core/store/sync.js');

const server = nepServer({ user_id: 'acc-1' });
let n = 0;
const uuid = () => `00000000-0000-4000-8000-${String(900 + ++n).padStart(12, '0')}`;
const film = (id, o = {}) => ({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: 70, watch: false, logs: [{ d: '2026-12-01', r: 70, rev: '', at: id }], ...o });
const rij = o => ({ extra: {}, created_at: '2026-12-01T00:00:00Z', deleted_at: null, ...o });
const vanElders = (tabel, o) => server.stuur(tabel, [rij(o)]);
const opServer = (tabel, pred) => [...server.tabellen[tabel].values()].find(pred);

/** Alles wat schermen van de store kunnen lezen, in een vaste volgorde (ook de velden: die volgorde zegt niets). */
const opVolgorde = (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x);
const foto = () => JSON.stringify({
  films: store.films.all().slice().sort((a, b) => (a.key < b.key ? -1 : 1)),
  lijsten: store.lists.all(),
  prefs: ['mensen', 'diensten', 'swipeNee', 'mascotte', 'import', 'profielfoto', 'profielnaam', 'profielzin'].map(p => store.prefs.get(p, null)),
  nietVerstuurd: store.status().nietVerstuurd
}, opVolgorde);
/** Het geheugen moet gelijk zijn aan opnieuw alles van het toestel lezen (wisselNaar naar hetzelfde account doet dat). */
async function klopt(wat) {
  const voor = foto();
  await store.wisselNaar('acc-1');
  assert.equal(foto(), voor, 'geheugen = toestel na: ' + wat);
}

let stop;
before(async () => {
  await store.init();
  await store.wisselNaar('acc-1');
  await store.films.putMany([film(1), film(2), film(3, { watch: true, watchAt: 5, logs: [] }), film(4)]);
  await store.lists.put({ id: 'oud', name: 'Lijst', items: [{ id: 1, at: 1 }], at: 1, upd: 1 });
  await store.prefs.set('diensten', [8]);
  stop = store.koppelSync(server);
  await syncNow();
});
after(() => stop && stop());

test('na het versturen: alles schoon, en het geheugen klopt', async () => {
  assert.equal(store.status().nietVerstuurd, 0);
  assert.equal(server.tabellen.films.size, 4); assert.equal(server.tabellen.kijkbeurten.size, 3);
  await klopt('versturen');
});

test('wijzigingen van een ander toestel: nieuw, gewijzigd, verwijderd, nieuwe en weggehaalde kijkbeurt, lijst en voorkeur', async () => {
  const f2 = opServer('films', r => r.key === 'm2'), f4 = opServer('films', r => r.key === 'm4');
  const l1 = opServer('kijkbeurten', r => r.film_key === 'm1');
  await vanElders('films', { id: f2.id, key: 'm2', film_id: 2, custom: false, rating: 100, watch: false, upd: 9 });
  await vanElders('films', { id: f4.id, key: 'm4', film_id: 4, custom: false, rating: 70, watch: false, upd: 9, deleted_at: '2026-12-10T00:00:00Z' });
  await vanElders('kijkbeurten', { ...opServer('kijkbeurten', r => r.film_key === 'm4'), deleted_at: '2026-12-10T00:00:00Z' });   // die gaan altijd mee
  await vanElders('films', { id: uuid(), key: 'm5', film_id: 5, custom: false, rating: 50, watch: false, upd: 9 });
  await vanElders('kijkbeurten', { id: uuid(), film_key: 'm5', d: '2026-12-09', r: 50, rev: 'nieuw', at: 9 });
  await vanElders('films', { ...opServer('films', r => r.key === 'm1'), rating: null, watch: true, watch_at: 9, upd: 9 });   // de kijkbeurt weg en op de kijklijst
  await vanElders('kijkbeurten', { ...l1, deleted_at: '2026-12-10T00:00:00Z' });
  await vanElders('kijkbeurten', { id: uuid(), film_key: 'm2', d: '2026-12-08', r: 100, rev: '', at: 8 });
  const L = opServer('lijsten', () => true);
  await vanElders('lijsten', { id: L.id, name: 'Andere naam', items: [{ id: 2, at: 2 }], at: 1, upd: 9 });
  await vanElders('voorkeuren', { id: uuid(), name: 'swipeNee', value: [77] });
  await syncNow();
  assert.equal(store.films.get('m2').rating, 100); assert.equal(store.films.get('m2').t, 'Film 2', 'titel blijft');
  assert.equal(store.films.get('m2').logs.length, 2);
  assert.equal(store.films.has('m4'), false, 'verwijderd op het andere toestel');
  assert.equal(store.films.get('m5').logs[0].rev, 'nieuw');
  assert.deepEqual([store.films.get('m1').logs.length, store.films.get('m1').rating, store.films.get('m1').watch], [0, null, true], 'kijkbeurt weggehaald op het andere toestel');
  assert.equal(store.lists.all()[0].name, 'Andere naam');
  assert.deepEqual(store.prefs.get('swipeNee'), [77]);
  await klopt('ophalen');
});

test('zelfde film met een ander id op de server: het toestel neemt dat id over, zonder dubbele film', async () => {
  const id = uuid();
  await vanElders('films', { id, key: 'm6', film_id: 6, custom: false, rating: 60, watch: false, upd: 1 });
  await store.films.put(film(6, { rating: 80, logs: [{ d: '2026-12-01', r: 80, rev: '', at: 6 }] }));   // hier ook bewaard, met een eigen id, nog niet verstuurd
  await syncNow();
  assert.equal([...server.tabellen.films.values()].filter(r => r.key === 'm6').length, 1);
  assert.equal(opServer('films', r => r.key === 'm6').rating, 80);
  await klopt('ander id');
});

test('een sync-ronde leest niet meer alles van het toestel (ook niet als er iets veranderde)', async () => {
  gelezen.clear();
  await store.films.put({ ...store.films.get('m1'), fav: 3 });
  await syncNow();
  await vanElders('films', { id: opServer('films', r => r.key === 'm2').id, key: 'm2', film_id: 2, custom: false, rating: 40, watch: false, upd: 10 });
  await vanElders('kijkbeurten', { ...opServer('kijkbeurten', l => l.film_key === 'm2' && l.r === 100), r: 40 });   // een cijfer verandert altijd op allebei
  await syncNow();
  assert.equal(store.films.get('m2').rating, 40);
  assert.deepEqual(leesTeller(), {}, 'geen enkele store helemaal gelezen');
  await klopt('na rondes zonder lezen');
});

test('een lijst ter plekke aanvullen (zoals samenvoegen bij het terugzetten van een backup) wordt echt bewaard', async () => {
  const L = store.lists.all()[0], voor = L.items.length;
  L.items.push({ id: 9, t: 'Film 9', at: 9 });   // zelfde object als in de store, en geen nieuwe upd
  await store.lists.putMany([L]);
  assert.equal(store.status().nietVerstuurd, 1, 'de lijst gaat mee met de volgende sync');
  await klopt('lijst aangevuld');
  assert.equal(store.lists.get(L.id).items.length, voor + 1);
  await syncNow();
  assert.equal(opServer('lijsten', r => r.id === L.id).items.length, voor + 1);
});

test('opstarten met een account en niets om over te zetten: niet nog eens laden of opnieuw tekenen', async () => {
  const seinen = []; const af = store.subscribe(e => seinen.push(e.type));
  gelezen.clear();
  const uit = await store.zetOverNaar('acc-1', server);
  af();
  assert.deepEqual(uit, { overgezet: 0, samengevoegd: false });
  assert.deepEqual(seinen, [], 'geen seintje: er veranderde niets');
  assert.deepEqual(leesTeller(), {}, 'de lokale films zoeken via de index, niet alles lezen');
});
