// Een lijst zelf op volgorde slepen en films eruit halen: wat er bewaard wordt (features/lijsten/rijen-logic.js). Het gebaar zelf staat in tools/rooktest/lijsten.mjs.
import './hulp/browser.js';
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {} });
const { store } = await import('../src/core/store/index.js');
const { META } = await import('../src/core/tmdb/meta.js');
const L = await import('../src/features/lijsten/logic.js'), R = await import('../src/features/lijsten/rijen-logic.js');
await import('../src/features/lijsten/index.js');
const it = (id, at) => ({ id, t: 'Film ' + id, at }), ids = l => l.map(x => x.id);
/** Een lijst op 'laatst toegevoegd' met deze films en het scherm ervan, zoals rijen-screen.js het tekent. */
const maak = (...films) => { const A = L.createList({ name: 'Proef', items: films.map((f, i) => it(f, 100 - i)) }), d = { lid: A.id }; L.wijzigLijst(A, { volg: 'laatst' }); teken(d); return d };
const teken = d => { const rs = R.rijen(d); d.op = rs.map(r => r.it.id); return rs.map(r => (r.nr ? r.it.id : -r.it.id)) }, lijst = d => L.listOf(d.lid), doe = (d, ...x) => { const r = R.sleep(d, ...x); teken(d); return r };
const weg = (d, id) => { R.weg(d, id); return teken(d) };

before(() => store.init());
beforeEach(async () => { await store.wisAlles(); META.clear() });

test('slepen bewaart meteen, en de lijst staat vanaf dan op je eigen volgorde', () => {
  const d = maak(1, 2, 3, 4); assert.equal(doe(d, 3, 0), true); assert.deepEqual([ids(lijst(d).items), lijst(d).volg], [[4, 1, 2, 3], 'eigen']); assert.deepEqual(ids(L.filmsVan(lijst(d))), [4, 1, 2, 3]);
  assert.equal(doe(d, 0, Infinity), true); assert.deepEqual(ids(lijst(d).items), [1, 2, 3, 4], 'voorbij de laatste is de laatste');
  assert.deepEqual(lijst(d).items.map(x => x.at), [100, 99, 98, 97], 'wanneer je hem toevoegde blijft staan');
});
test('een lijst zoals vanzelf (eerst toegevoegd bovenaan): slepen begint bij wat je ziet', () => {
  const { id } = L.createList({ name: 'Gewoon', items: [it(3, 30), it(2, 20), it(1, 10)] }), d = { lid: id }; assert.deepEqual(teken(d), [1, 2, 3]);
  assert.deepEqual(weg(d, 2), [1, -2, 3]); assert.deepEqual(weg(d, 2), [1, 2, 3]); assert.deepEqual([ids(lijst(d).items), lijst(d).volg], [[3, 2, 1], undefined], 'precies terug');
  assert.equal(doe(d, 2, 0), true); assert.deepEqual([teken(d), ids(lijst(d).items), lijst(d).volg], [[3, 1, 2], [3, 1, 2], 'eigen']);
});
test('losgelaten waar hij stond: er verandert niets, ook je volgorde niet', () => {
  const d = maak(1, 2, 3); const upd = lijst(d).upd; assert.equal(doe(d, 1, 1), false); assert.deepEqual([lijst(d).volg, lijst(d).upd], ['laatst', upd]);
});
test('je begint met hoe de lijst nu staat; versleepte je hem al eens, dan met die volgorde', () => {
  const d = maak(1, 2, 3); for (const [id, y] of [[1, '1990'], [2, '2020'], [3, '2005']]) META.set(id, { id, t: 'Film ' + id, y, at: Date.now() });
  L.wijzigLijst(lijst(d), { volg: 'jaar' }); assert.deepEqual(teken(d), [2, 3, 1]); R.beginSlepen(lijst(d)); assert.equal(lijst(d).volg, 'jaar', 'nog nooit versleept');
  doe(d, 2, 0); assert.deepEqual([ids(lijst(d).items), lijst(d).volg], [[1, 2, 3], 'eigen']); doe(d, 0, 2); assert.deepEqual(ids(lijst(d).items), [2, 3, 1]);
  L.wijzigLijst(lijst(d), { volg: 'jaar' }); R.beginSlepen(lijst(d)); assert.deepEqual([lijst(d).volg, ids(L.filmsVan(lijst(d)))], ['eigen', [2, 3, 1]], 'terug bij je eigen volgorde');
});
test('weghalen is meteen bewaard, en terugzetten zet hem precies terug', () => {
  const d = maak(1, 2, 3, 4); assert.deepEqual(weg(d, 2), [1, -2, 3, 4]); assert.deepEqual(ids(lijst(d).items), [1, 3, 4]); assert.deepEqual(weg(d, 3), [1, -2, -3, 4]);
  assert.deepEqual(weg(d, 3), [1, -2, 3, 4]); assert.deepEqual(weg(d, 2), [1, 2, 3, 4]); assert.deepEqual([ids(lijst(d).items), lijst(d).volg], [[1, 2, 3, 4], 'laatst']); assert.equal(lijst(d).items[1].at, 99);
});
test('weghalen in een andere volgorde: je eigen volgorde eronder blijft kloppen', () => {
  const d = maak(1, 2, 3, 4); for (const id of [1, 2, 3, 4]) META.set(id, { id, t: 'Film ' + id, y: String(2000 + id), at: Date.now() });
  L.wijzigLijst(lijst(d), { volg: 'jaar' }); assert.deepEqual(teken(d), [4, 3, 2, 1]); assert.deepEqual(weg(d, 3), [4, -3, 2, 1]); weg(d, 2); weg(d, 3); assert.deepEqual(ids(lijst(d).items), [1, 3, 4]); weg(d, 2); assert.deepEqual(ids(lijst(d).items), [1, 2, 3, 4]);
});
test('slepen langs een film die je net weghaalde', () => {
  const d = maak(1, 2, 3, 4); weg(d, 2); assert.equal(doe(d, 0, 1), false, 'alleen langs de lege plek: de lijst zelf is hetzelfde'); assert.deepEqual(teken(d), [-2, 1, 3, 4]);
  assert.equal(doe(d, 3, 0), true); assert.deepEqual(teken(d), [4, -2, 1, 3]); assert.deepEqual(weg(d, 2), [4, 2, 1, 3]); assert.deepEqual(ids(lijst(d).items), [4, 2, 1, 3]);
});
test('tijdens het slepen komt er iets binnen van een ander apparaat: dan verhuist toch de film die je vasthield', () => {
  const d = maak(1, 2, 3); L.wijzigLijst(lijst(d), { items: [it(9, 200), ...lijst(d).items] });   // het scherm toont nog 1 2 3
  assert.equal(R.sleep(d, 2, 0), true); assert.deepEqual(ids(lijst(d).items), [9, 3, 1, 2]); teken(d);
  L.wijzigLijst(lijst(d), { items: lijst(d).items.filter(x => x.id !== 3) }); assert.equal(R.sleep(d, 1, 0), false, 'die film is er niet meer'); assert.deepEqual(ids(lijst(d).items), [9, 1, 2]);
});
test('de lijst is ergens anders verwijderd: er gaat niets stuk', async () => {
  const d = maak(1, 2); await store.lists.remove(d.lid); assert.equal(R.rijen(d), null); assert.equal(R.sleep(d, 0, 1), false); R.weg(d, 1);
});
