// Bewaren vanaf het filmscherm (features/film/logic.js, core/films.js). Mislukt het, dan staat alles weer precies zoals het was: in de opslag én op het scherm.
import './hulp/browser.js';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

const { store } = await import('../src/core/store/index.js');
const L = await import('../src/features/film/logic.js'), F = await import('../src/core/films.js');
const film = (id, o = {}) => ({ key: 'm' + id, id, t: 'Film ' + id, custom: true, rating: 80, watch: false, logs: [{ d: '2024-01-01', r: 80, rev: '', at: 1 }], ...o });
// zonder upd (het moment van bewaren) en zonder op de volgorde van de velden te letten; een leeg veld telt als geen veld
const plat = o => JSON.parse(JSON.stringify(o, (k, v) => (k === 'upd' ? undefined : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)));
const staat = id => plat(store.films.get('m' + id) || null);

before(async () => {
  await store.init();
  for (const f of [film(1), film(2, { fav: 5 }), film(3, { logs: [], rating: null, watch: true, watchAt: 7 })]) await store.films.put(f);
});

/** Alles wat er intussen bewaard moet worden, mislukt (het toestel weigert te schrijven). */
async function stuk(fn) {
  const proto = IDBObjectStore.prototype, put = proto.put, weg = proto.delete, set = localStorage.setItem, warn = console.warn;
  proto.put = proto.delete = () => { throw new DOMException('nagedaan', 'UnknownError') };
  localStorage.setItem = () => { throw new DOMException('nagedaan', 'QuotaExceededError') }; console.warn = () => {};
  try { return await fn() } finally { proto.put = put; proto.delete = weg; localStorage.setItem = set; console.warn = warn }
}

const ACTIES = [
  ['favoriet aan', 1, c => L.toggleFav(c.d), null], ['favoriet uit', 2, c => L.toggleFav(c.d), null],
  ['op de kijklijst', 1, c => L.toggleWatch(c.d), false], ['van de kijklijst af', 3, c => L.toggleWatch(c.d), false], ['via de knop op een kaart', 3, () => L.toggleWatchId(3), null],
  ['kijkbeurt weg', 1, c => L.deleteLog(c, 0), false], ['film weg', 1, c => F.verwijderFilm(c.d), false],
  ['nieuwe kijkbeurt', 1, c => { L.openInvoer(c); c.rt = 90; return L.bewaar(c) }, null],
  ['een film van je kijklijst gezien', 3, c => { L.openInvoer(c); c.rt = 90; return L.bewaar(c) }, null],
  ['kijkbeurt aanpassen', 1, c => { L.openInvoer(c, c.d.logs[0]); Object.assign(c, { rt: 20, rev: 'x', date: '2023-02-02' }); return L.bewaar(c) }, null]
];
for (const [naam, id, doe, uitkomst] of ACTIES) test(`bewaren mislukt, ${naam}: alles staat weer zoals het was`, async () => {
  const c = L.filmState(id), opslag = staat(id), scherm = plat(c.d);
  assert.deepEqual(await stuk(() => doe(c)), uitkomst, 'de knop hoort dat het niet lukte');
  assert.deepEqual(staat(id), opslag, 'de opslag'); assert.deepEqual(plat(c.d), scherm, 'het scherm');
  L.sluitInvoer(c);
});

test('hooguit 4 favorieten; er een weghalen kan altijd', async () => {
  for (const id of [11, 12, 13]) await store.films.put(film(id, { fav: id }));
  const vijf = L.filmState(1); assert.equal(await L.toggleFav(vijf.d), 'vol'); assert.equal(staat(1).fav, undefined);
  assert.equal(await L.toggleFav(L.filmState(11).d), 'uit'); assert.equal(await L.toggleFav(vijf.d), 'aan');
  assert.deepEqual(F.favs().map(d => d.id), [2, 12, 13, 1], 'op volgorde van toevoegen');
});

test('een film gezien: van de kijklijst af, met het cijfer van die kijkbeurt', async () => {
  const c = L.filmState(3); L.openInvoer(c); c.rt = 90;
  assert.equal((await L.bewaar(c)).soort, 'vanKijklijst');
  assert.deepEqual([staat(3).watch, staat(3).rating, staat(3).logs.length], [false, 90, 1]);
});

test('film verwijderen: echt weg uit de opslag, en wie luistert hoort het', async () => {
  const weg = []; F.onFilmWeg(id => weg.push(id));
  assert.equal(await F.verwijderFilm(store.films.get('m1')), true); assert.deepEqual(weg, [1]); assert.ok(!store.films.get('m1'));
  await store.init(); assert.ok(!store.films.get('m1'), 'ook na opnieuw openen'); assert.ok(store.films.get('m2'), 'de rest blijft');
});
