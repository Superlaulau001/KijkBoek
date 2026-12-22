import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appDay, appWeek, weekNr, kalenderWeek, dayRng, shuffle } from '../src/core/tijd.js';
import { setSetting } from '../src/core/settings.js';
import { flags } from '../src/flags.js';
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

test('kalenderWeek: het gewone weeknummer, ook rond de jaarwisseling', () => {
  const op = (j, m, d) => kalenderWeek(weekNr(Date.UTC(j, m - 1, d, 12)));
  assert.equal(op(2026, 1, 5), 2);
  assert.equal(op(2026, 12, 21), 52); assert.equal(op(2026, 12, 27), 52, 'zondag hoort bij de week die maandag begon');
  assert.equal(op(2026, 12, 28), 53); assert.equal(op(2027, 1, 3), 53);
  assert.equal(op(2027, 1, 4), 1); assert.equal(op(2027, 12, 27), 52);
  assert.equal(op(2025, 12, 29), 1); assert.equal(op(2025, 12, 28), 52);
});

test('appDay: in Nederland de Nederlandse dag, in de VS die van het toestel, ook als je op reis van tijdzone wisselt', () => {
  const D = globalThis.Date, tz = process.env.TZ, vast = Date.UTC(2026, 11, 6, 23, 30);   // in Nederland al 7 december, in New York nog de 6e
  globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [vast])) } static now() { return vast } };
  flags.regioUS = true;
  try {
    process.env.TZ = 'America/New_York';
    setSetting('regio', 'NL'); assert.equal(appDay(), '2026-12-07');
    setSetting('regio', 'US'); assert.equal(appDay(), '2026-12-06');
    process.env.TZ = 'Asia/Tokyo'; assert.equal(appDay(), '2026-12-07', 'de opmaak wordt bewaard, maar niet die van het toestel');
    setSetting('regio', 'NL'); assert.equal(appDay(), '2026-12-07');
  } finally { globalThis.Date = D; if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz; setSetting('regio', 'NL'); flags.regioUS = false }
});
