// Tests voor de 'nee'-lijst van snel raten bij het inlezen van een backup.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { neeSamen, MAX_NEE } from '../src/features/snelraten/nee.js';

test('neeSamen: oude backup zonder lijst laat alles zoals het was', () => {
  assert.deepEqual(neeSamen([5, 6], undefined), [5, 6]);
  assert.deepEqual(neeSamen([5, 6], null), [5, 6]);
  assert.deepEqual(neeSamen([5, 6], 'kapot'), [5, 6]);
});

test('neeSamen: voegt samen zonder dubbele, alleen geldige film-id\'s', () => {
  assert.deepEqual(neeSamen([5, 6], [6, 7, '8', -1, 0, 1.5, null, 9]), [5, 6, 7, 9]);
});

test('neeSamen: houdt de nieuwste MAX_NEE', () => {
  const veel = Array.from({ length: MAX_NEE + 10 }, (_, i) => i + 1);
  const r = neeSamen([], veel);
  assert.equal(r.length, MAX_NEE);
  assert.equal(r[0], 11);
  assert.equal(r.at(-1), MAX_NEE + 10);
});
