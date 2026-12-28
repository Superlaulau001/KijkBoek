// Steeds langer wachten na een misser (core/geduld.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gespreid, maakGeduld } from '../src/core/geduld.js';
import { maakPlanner, OPNIEUW } from '../src/core/store/planner.js';

test('steeds twee keer zo lang, hooguit vijf minuten; na een goed antwoord weer bij het begin', () => {
  const g = maakGeduld(30e3, 5 * 60e3, 0); assert.deepEqual([g.nog(), g.stuk()], [0, false]);
  assert.deepEqual(Array.from({ length: 6 }, () => g.mis(1000) / 1000), [30, 60, 120, 240, 300, 300]); assert.equal(g.stuk(), true);
  assert.deepEqual([g.nog(1000), g.nog(300e3), g.nog(301e3), g.nog(9e9)], [300e3, 1000, 0, 0]);
  g.goed(); assert.deepEqual([g.nog(1000), g.stuk()], [0, false]); assert.equal(g.mis(0), 30e3);
});
test('terug in de app: één keer meteen, en gaat dat mis, dan daarna gewoon langer', () => {
  const g = maakGeduld(1000, 5 * 60e3, 0); g.mis(0); g.mis(0); g.meteen(); assert.deepEqual([g.nog(0), g.stuk()], [0, true]); assert.equal(g.mis(0), 4000);
});
test('gespreid: elk toestel wacht een ander stukje langer, nooit korter en hooguit anderhalf keer zo lang', () => {
  const l = Array.from({ length: 200 }, () => gespreid(1000)); assert.ok(l.every(ms => ms >= 1000 && ms <= 1500)); assert.ok(Math.max(...l) - Math.min(...l) > 250);
  const g = maakGeduld(1000), ms = g.mis(0); assert.ok(ms >= 1000 && ms <= 1500); assert.equal(g.nog(0), ms, 'wat hij zegt, is ook wat hij wacht');
});
test('de sync van elk toestel wacht na een misser ook een ander stukje langer', async () => {
  const keren = []; await Promise.all(Array.from({ length: 50 }, async () => { const p = maakPlanner(async () => false, { timer: (fn, ms) => { keren.push(ms) }, stopTimer() {} }); await p.nu(); p.stop() }));
  assert.equal(keren.length, 50); assert.ok(keren.every(ms => ms >= OPNIEUW[0] && ms <= OPNIEUW[0] * 1.5)); assert.ok(new Set(keren.map(Math.round)).size > 40);
});
