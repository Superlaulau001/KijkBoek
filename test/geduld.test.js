// Steeds langer wachten na een misser (core/geduld.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maakGeduld } from '../src/core/geduld.js';

test('steeds twee keer zo lang, hooguit vijf minuten; na een goed antwoord weer bij het begin', () => {
  const g = maakGeduld(); assert.deepEqual([g.nog(), g.stuk()], [0, false]);
  assert.deepEqual(Array.from({ length: 6 }, () => g.mis(1000) / 1000), [30, 60, 120, 240, 300, 300]); assert.equal(g.stuk(), true);
  assert.deepEqual([g.nog(1000), g.nog(300e3), g.nog(301e3), g.nog(9e9)], [300e3, 1000, 0, 0]);
  g.goed(); assert.deepEqual([g.nog(1000), g.stuk()], [0, false]); assert.equal(g.mis(0), 30e3);
});
test('terug in de app: één keer meteen, en gaat dat mis, dan daarna gewoon langer', () => {
  const g = maakGeduld(1000); g.mis(0); g.mis(0); g.meteen(); assert.deepEqual([g.nog(0), g.stuk()], [0, true]); assert.equal(g.mis(0), 4000);
});
