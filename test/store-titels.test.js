// Titels, namen en foto's van TMDB staan alleen op het toestel (servervorm.js). Komen ze binnen, dan is dat geen wijziging van jou: de lijst
// of je favoriete makers gaan niet opnieuw naar de server. Anders ging een oude lijst over die van je andere toestel heen (dec 2026).
import 'fake-indexeddb/auto';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size } };
const { store } = await import('../src/core/store/index.js');
const { syncNow } = await import('../src/core/store/sync.js');
const { lijstTitels } = await import('../src/features/lijsten/titels.js');

const server = nepServer({ user_id: 'acc-1' }), LID = '00000000-0000-4000-8000-000000000001', EIGEN = 1.7e12;
const opServer = (tabel, pred = () => true) => [...server.tabellen[tabel].values()].find(pred);
const lijst = () => store.lists.get(LID), makers = () => store.prefs.get('mensen', []);
/** Een ander toestel past iets op de server aan, zonder dat dit toestel het al weet. */
const elders = async (tabel, rij, o) => server.stuur(tabel, [{ ...rij, ...o }]);
const metas = (...l) => new Map(l.map(m => [String(m.id), m]));
let stop, gestuurd = 0; const stuur = server.stuur; server.stuur = (...a) => { gestuurd++; return stuur(...a) };

before(async () => {
  await store.init(); await store.wisselNaar('acc-1');
  await store.lists.put({ id: LID, name: 'Mooi', items: [{ id: 1, at: 1 }], at: 1, upd: 1 });
  await store.prefs.set('mensen', [{ id: 7, name: 'Aino', ph: '/a.jpg', at: 1 }]);
  stop = store.koppelSync(server); await syncNow();
});
after(() => stop());

test('een titel voor je lijst: wel op het toestel, niet als wijziging', async () => {
  gestuurd = 0; const ch = lijstTitels(store.lists.all(), metas({ id: 1, t: 'Titel van TMDB' })); assert.equal(ch.length, 1);
  await store.lists.putMany(ch);
  assert.equal(lijst().items[0].t, 'Titel van TMDB'); assert.equal(store.status().nietVerstuurd, 0);
  await syncNow(); assert.equal(gestuurd, 0);
  await store.wisselNaar('acc-1'); assert.equal(lijst().items[0].t, 'Titel van TMDB', 'na opnieuw openen');
});

test('je andere toestel zette er net een film bij: die blijft staan als hier een titel binnenkomt', async () => {
  const r = opServer('lijsten'); await elders('lijsten', r, { items: [{ id: 2, at: 2 }, ...r.items] });
  await store.lists.putMany(lijstTitels(store.lists.all(), metas({ id: 1, t: 'Andere titel' })));   // vóór de volgende sync
  await syncNow();
  assert.deepEqual(opServer('lijsten').items.map(i => i.id), [2, 1], 'op de server');
  assert.deepEqual(lijst().items.map(i => i.id), [2, 1], 'en hier');
});

test('favoriete makers: net zo', async () => {
  const r = opServer('voorkeuren', p => p.name === 'mensen'); assert.deepEqual(r.value, [{ id: 7, at: 1 }], 'geen naam op de server');
  await elders('voorkeuren', r, { value: [{ id: 8, at: 2 }, ...r.value] });
  await store.prefs.set('mensen', makers().map(p => ({ ...p, name: 'Aino Laine', opgehaald: 5 })));
  assert.equal(store.status().nietVerstuurd, 0); await syncNow();
  assert.deepEqual(opServer('voorkeuren', p => p.name === 'mensen').value.map(p => p.id), [8, 7]);
  assert.deepEqual(makers().map(p => p.id), [8, 7]); assert.equal(makers()[1].name, 'Aino Laine');
});

test('wat je zelf doet gaat wel mee: een film erbij, een andere naam, en de titel van een eigen film', async () => {
  const L = lijst(); L.items.unshift({ id: 3, at: 3 }); await store.lists.put(L); assert.equal(store.status().nietVerstuurd, 1);
  await store.lists.putMany(lijstTitels(store.lists.all(), metas({ id: 3, t: 'Titel drie' })));
  assert.equal(store.status().nietVerstuurd, 1, 'een titel erbij: hij moest al verstuurd worden, en dat blijft zo'); await syncNow();
  assert.deepEqual(opServer('lijsten').items.map(i => i.id), [3, 2, 1]);
  const M = lijst(); M.name = 'Heel mooi'; await store.lists.put(M); await syncNow(); assert.equal(opServer('lijsten').name, 'Heel mooi');
  const E = lijst(); E.items.unshift({ id: EIGEN, t: 'Vakantiefilm', at: 4 }); await store.lists.put(E); await syncNow();
  const F = lijst(); F.items[0].t = 'Vakantiefilm 2026'; await store.lists.put(F); assert.equal(store.status().nietVerstuurd, 1); await syncNow();
  assert.equal(opServer('lijsten').items[0].t, 'Vakantiefilm 2026');
});
