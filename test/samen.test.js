// 'Samen gezien' op Vrienden: welke film wordt gekozen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { samenFilm } from '../src/features/vrienden/samen.js';

const a = (filmId, naam, r) => ({ filmId, naam, r });
test('een film die jij ook een cijfer gaf gaat voor', () => {
  const s = samenFilm([a(1, 'A', 80), a(1, 'B', 60), a(2, 'A', 40)], id => (id === 2 ? 90 : null));
  assert.deepEqual(s, { id: 2, mijn: 90, vrienden: [{ naam: 'A', r: 40 }] });
});
test('anders de film met de meeste vrienden, en van iedereen alleen het laatste cijfer', () => {
  const s = samenFilm([a(3, 'A', 80), a(4, 'A', 70), a(4, 'A', 20), a(4, 'B', 60)], () => null);
  assert.equal(s.id, 4); assert.deepEqual(s.vrienden, [{ naam: 'A', r: 70 }, { naam: 'B', r: 60 }]);
});
test('zonder cijfers van vrienden: niets; en hooguit drie vrienden', () => {
  assert.equal(samenFilm([a(1, 'A', null), a(null, 'B', 50)], () => 80), null);
  assert.equal(samenFilm(['A', 'B', 'C', 'D'].map(n => a(1, n, 50)), () => null).vrienden.length, 3);
});
