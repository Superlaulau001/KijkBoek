// De volgorde van films in een lijst, slepen en 'Kies er een' (features/lijsten/volgorde.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
const V = await import('../src/features/lijsten/volgorde.js');
const films = [{ id: 1, at: 10 }, { id: 2, at: 40 }, { id: 3, at: 20 }, { id: 4, at: 40 }];
const w = { 1: { cijfer: 80, jaar: '1999', titel: 'De Zon' }, 2: { cijfer: null, jaar: '', titel: 'Één keer' }, 3: { cijfer: 60, jaar: '2020', titel: 'The Appel' }, 4: { cijfer: 80, jaar: '1954', titel: 'Boot' } };
const op = v => V.opVolgorde(films, v, it => w[it.id]).map(x => x.id);

test('volgorde: laatst toegevoegd, je cijfer, jaar, titel en je eigen', () => {
  assert.deepEqual(op('laatst'), [2, 4, 3, 1], 'gelijk toegevoegd: zoals ze al stonden');
  assert.deepEqual(op('cijfer'), [1, 4, 3, 2], 'zonder cijfer achteraan'); assert.deepEqual(op('jaar'), [3, 1, 4, 2], 'zonder jaar achteraan');
  assert.deepEqual(op('titel'), [3, 4, 2, 1], 'zonder lidwoord, en een accent telt niet mee'); assert.deepEqual(op('eigen'), [1, 2, 3, 4]);
  assert.deepEqual(films.map(x => x.id), [1, 2, 3, 4], 'de lijst zelf verandert niet');
});
test('volgorde: wat deze app niet kent is laatst toegevoegd', () => {
  assert.deepEqual([{}, { volg: 'jaar' }, { volg: 'kleur' }, undefined].map(V.volgVan), ['laatst', 'jaar', 'laatst', 'laatst']);
});
test('slepen: een film naar een andere plek, nooit buiten de lijst', () => {
  assert.deepEqual(V.verplaats([1, 2, 3, 4], 0, 2), [2, 3, 1, 4]); assert.deepEqual(V.verplaats([1, 2, 3, 4], 3, 0), [4, 1, 2, 3]);
  assert.deepEqual(V.verplaats([1, 2, 3], 1, 99), [1, 3, 2]); assert.deepEqual(V.verplaats([1, 2, 3], 1, -5), [2, 1, 3]); assert.deepEqual(V.verplaats([1, 2], 7, 0), [1, 2]);
  assert.deepEqual([-20, 0, 63, 64, 200, 9999].map(y => V.plekBij(y, 64, 5)), [0, 0, 0, 1, 3, 4]);
});
test('slepen: de rijen ertussen schuiven precies zo op dat de volgorde daarna klopt', () => {
  const n = 7; for (let van = 0; van < n; van++) for (let naar = 0; naar < n; naar++) {
    const plek = i => (i === van ? naar : i + V.schuift(i, van, naar)), na = V.verplaats([...Array(n).keys()], van, naar);
    for (let i = 0; i < n; i++) assert.equal(na[plek(i)], i, `${van} → ${naar}`);
  }
});
test('slepen: tegen de rand rolt het scherm mee, hoe dichterbij hoe harder', () => {
  assert.equal(V.rolt(400, 0, 800), 0); assert.ok(V.rolt(40, 0, 800) < 0 && V.rolt(10, 0, 800) < V.rolt(40, 0, 800)); assert.ok(V.rolt(790, 0, 800) > V.rolt(730, 0, 800)); assert.ok(V.rolt(730, 0, 800) > 0);
  assert.equal(V.rolt(-500, 0, 800), -14); assert.equal(V.rolt(5000, 0, 800), 14);
});
test('kies er een: het liefst een film die je nog niet zag, en niet twee keer dezelfde achter elkaar', () => {
  const f = [{ id: 1, gezien: true }, { id: 2, gezien: false }, { id: 3, gezien: false }];
  for (let i = 0, vorige = null; i < 60; i++) { const id = V.kiesEen(f, vorige); assert.ok([2, 3].includes(id)); assert.notEqual(id, vorige); vorige = id }
  assert.equal(V.kiesEen([f[0], f[1]], 2), 1, 'de enige nieuwe was het net al: dan een die je al zag'); assert.equal(V.kiesEen([f[1]], 2), 2, 'één film: dan die'); assert.equal(V.kiesEen([]), null);
  assert.equal(V.kiesEen(f, null, () => .999), 3);
});
