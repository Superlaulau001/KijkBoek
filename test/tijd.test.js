import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appWeek, dayRng, shuffle } from '../src/core/tijd.js';
import { seasonNow } from '../src/core/seizoenen.js';
import { setSetting } from '../src/core/settings.js';
setSetting('taal', 'nl');

test('appWeek geeft de maandag van de NL-week', () => {
  assert.equal(appWeek(Date.UTC(2026, 11, 9, 12)), '2026-12-07');        // woensdag
  assert.equal(appWeek(Date.UTC(2026, 11, 6, 22, 30)), '2026-11-30');    // zondag 23:30 NL: nog de oude week
  assert.equal(appWeek(Date.UTC(2026, 11, 6, 23, 30)), '2026-12-07');    // maandag 00:30 NL: nieuwe week
});

test('dayRng: zelfde seed geeft dezelfde reeks', () => {
  const a = dayRng('voorjou-2026-12-09'), b = dayRng('voorjou-2026-12-09'), c = dayRng('voorjou-2026-12-10');
  const ra = [a(), a(), a()], rb = [b(), b(), b()];
  assert.deepEqual(ra, rb);
  assert.notDeepEqual(ra, [c(), c(), c()]);
  ra.forEach(x => assert.ok(x >= 0 && x < 1));
  assert.deepEqual(shuffle([1, 2, 3, 4, 5], dayRng('x')).sort(), [1, 2, 3, 4, 5]);
});

test('seasonNow kiest het seizoen bij de datum', () => {
  assert.equal(seasonNow(new Date(2026, 11, 20)).k, 'kerst');
  assert.equal(seasonNow(new Date(2026, 11, 27)), null);
  assert.equal(seasonNow(new Date(2026, 9, 15)).k, 'halloween');
  assert.equal(seasonNow(new Date(2026, 1, 10)).k, 'date');
  assert.equal(seasonNow(new Date(2026, 6, 1)).kw, 'summer');
  assert.equal(seasonNow(new Date(2026, 6, 1)).t, 'Zomer');
});
