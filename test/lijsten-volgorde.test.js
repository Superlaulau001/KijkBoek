// De volgorde van films in een lijst, slepen en 'Kies er een' (features/lijsten/volgorde.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
const V = await import('../src/features/lijsten/volgorde.js');
const films = [{ id: 1, at: 10 }, { id: 2, at: 40 }, { id: 3, at: 20 }, { id: 4, at: 40 }];
const w = { 1: { cijfer: 80, jaar: '1999', titel: 'De Zon' }, 2: { cijfer: null, jaar: '', titel: 'Één keer' }, 3: { cijfer: 60, jaar: '2020', titel: 'The Appel' }, 4: { cijfer: 80, jaar: '1954', titel: 'Boot' } };
const op = v => V.opVolgorde(films, v, it => w[it.id]).map(x => x.id);

test('volgorde: eerst of laatst toegevoegd, je cijfer, jaar, titel en je eigen', () => {
  assert.deepEqual(op('eerst'), [1, 3, 4, 2], 'precies andersom dan laatst toegevoegd');
  assert.deepEqual(op('laatst'), [2, 4, 3, 1], 'gelijk toegevoegd: zoals ze al stonden');
  assert.deepEqual(op('cijfer'), [1, 4, 3, 2], 'zonder cijfer achteraan'); assert.deepEqual(op('jaar'), [3, 1, 4, 2], 'zonder jaar achteraan');
  assert.deepEqual(op('titel'), [3, 4, 2, 1], 'zonder lidwoord, en een accent telt niet mee'); assert.deepEqual(op('eigen'), [1, 2, 3, 4]);
  assert.deepEqual(films.map(x => x.id), [1, 2, 3, 4], 'de lijst zelf verandert niet');
});
test('volgorde: koos je niets, of kent deze app hem niet, dan is het eerst toegevoegd', () => {
  assert.deepEqual([{}, { volg: 'jaar' }, { volg: 'kleur' }, undefined].map(V.volgVan), ['eerst', 'jaar', 'eerst', 'eerst']);
  assert.deepEqual(['eerst', 'laatst', 'eigen'].map(V.volgVeld), [undefined, 'laatst', 'eigen'], 'alleen wat je koos komt in de lijst te staan');
});
test('een nieuwe film: vooraan in items, maar achteraan als je de lijst zelf op volgorde zette', () => {
  const nieuw = { id: 9, at: 50 }, erbij = (items, volg) => V.metErbij(items, volg, nieuw).map(x => x.id), gewoon = [{ id: 2, at: 40 }, { id: 1, at: 10 }];
  assert.deepEqual([erbij(gewoon, 'eerst'), erbij(gewoon, 'titel'), erbij(gewoon, 'eigen'), erbij([...gewoon].reverse(), 'jaar'), erbij([], 'eerst')], [[9, 2, 1], [9, 2, 1], [2, 1, 9], [1, 2, 9], [9]]);
  assert.deepEqual(V.opVolgorde(V.metErbij(gewoon, 'eerst', nieuw), 'eerst').map(x => x.id), [1, 2, 9], 'op je scherm staat hij hoe dan ook achteraan');
  const later = V.metErbij([{ id: 2, at: 90 }, { id: 1, at: 10 }], 'eerst', nieuw); assert.deepEqual([later[0], V.opVolgorde(later, 'eerst').map(x => x.id)], [{ id: 9, at: 91 }, [1, 2, 9]], 'ook als de klok van je andere apparaat voorloopt');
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
test('slepen: versleept is een lijst pas als de volgorde niet meer die van het toevoegen is', () => {
  const L = (...at) => at.map((a, i) => ({ id: i, at: a }));
  assert.deepEqual([[], L(5), L(9, 7, 7, 1), L(undefined, undefined), L(3, undefined), L(1, 9), L(9, 1, 7)].map(V.isVersleept), [false, false, false, false, false, true, true]);
});
test('weghalen: een film blijft op zijn plek staan, zonder nummer, en de rest telt door', () => {
  const f = (...ids) => ids.map(id => ({ id })), zo = (films, weg) => V.metWeg(films, weg).map(r => (r.nr ? `${r.nr}:${r.it.id}` : `-:${r.it.id}`)).join(' '), w = (id, na) => ({ it: { id }, na });
  assert.equal(zo(f(1, 3), [w(2, 1)]), '1:1 -:2 2:3'); assert.equal(zo(f(2, 3), [w(1, null)]), '-:1 1:2 2:3'); assert.equal(zo(f(1, 4), [w(2, 1), w(3, 2)]), '1:1 -:2 -:3 2:4', 'twee naast elkaar, in dezelfde volgorde');
  assert.equal(zo([], [w(1, null), w(2, 1)]), '-:1 -:2'); assert.equal(zo(f('a'), [w('eigen-1', 'a')]), '1:a -:eigen-1'); assert.equal(zo(f(5), [w(2, 9)]), '-:2 1:5', 'de film erboven is er zelf ook niet meer');
});
test('weghalen: terugzetten kan, ook als er intussen iets bij kwam of ook iets anders weg is', () => {
  const f = (...ids) => ids.map(id => ({ id })), ids = l => l.map(x => x.id), terug = (nu, id, toen) => ids(V.terugIn(f(...nu), { id }, toen));
  assert.deepEqual(terug([1, 3, 4], 2, [1, 2, 3, 4]), [1, 2, 3, 4]); assert.deepEqual(terug([2, 3], 1, [1, 2, 3]), [1, 2, 3]); assert.deepEqual(terug([9, 1, 3], 2, [1, 2, 3]), [9, 1, 2, 3], 'een nieuwe film vooraan');
  assert.deepEqual(terug([1, 4], 3, [1, 2, 3, 4]), [1, 3, 4], 'die ervoor is ook weg: dan achter die daar weer voor'); assert.deepEqual(terug([4], 3, [1, 2, 3, 4]), [3, 4]); assert.deepEqual(terug([1], 7, []), [7, 1]);
});
test('kies er een: het liefst een film die je nog niet zag, en niet twee keer dezelfde achter elkaar', () => {
  const f = [{ id: 1, gezien: true }, { id: 2, gezien: false }, { id: 3, gezien: false }];
  for (let i = 0, vorige = null; i < 60; i++) { const id = V.kiesEen(f, vorige); assert.ok([2, 3].includes(id)); assert.notEqual(id, vorige); vorige = id }
  assert.equal(V.kiesEen([f[0], f[1]], 2), 1, 'de enige nieuwe was het net al: dan een die je al zag'); assert.equal(V.kiesEen([f[1]], 2), 2, 'één film: dan die'); assert.equal(V.kiesEen([]), null);
  assert.equal(V.kiesEen(f, null, () => .999), 3);
});
