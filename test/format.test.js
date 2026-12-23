// Cijfers worden bewaard als 10–100 (stappen van 2) en getoond als sterren 0,5–5,0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fmtR, toStep, parseR, fmtDate, fmtShort, fmtDag, fmtWeekdag, maanden, maandenKort, fmtDuur, norm, esc } from '../src/core/format.js';
import { setSetting } from '../src/core/settings.js';
setSetting('taal', 'nl');   // standaard volgt de taal het toestel; deze tests gaan over het Nederlands

test('fmtR toont sterren met komma', () => {
  assert.equal(fmtR(100), '5,0');
  assert.equal(fmtR(10), '0,5');
  assert.equal(fmtR(72), '3,6');
});

test('toStep rondt naar boven af op stappen van 2, binnen 10–100', () => {
  assert.equal(toStep(71), 72);
  assert.equal(toStep(5), 10);
  assert.equal(toStep(120), 100);
  assert.equal(toStep(0), null);
});

test('parseR leest sterren (≤5) en 100-schaal', () => {
  assert.equal(parseR('3,5'), 70);
  assert.equal(parseR('4.2'), 84);
  assert.equal(parseR('80'), 80);
  assert.equal(parseR('abc'), null);
});

test('datums en duur in het Nederlands', () => {
  assert.equal(fmtDate('2026-12-03'), '3 december 2026');
  assert.equal(fmtDuur(135), '2 uur en 15 minuten');
  assert.equal(fmtDuur(60), '1 uur');
  assert.equal(fmtDuur(45), '45 minuten');
});

test('een datum blijft dezelfde dag als je met de app open naar een andere tijdzone reist', () => {
  const was = process.env.TZ, zones = ['Europe/London', 'Pacific/Auckland', 'America/New_York', 'Pacific/Kiritimati'];
  try { for (const tz of zones) { process.env.TZ = tz; assert.deepEqual([fmtDate('2026-12-22'), fmtShort('2026-12-22'), fmtDag('2026-12-22'), fmtWeekdag('2026-12-22'), maanden()[0], maandenKort()[11]], ['22 december 2026', '22 dec', '22 december', 'dinsdag', 'januari', 'dec'], tz) } }
  finally { if (was === undefined) delete process.env.TZ; else process.env.TZ = was }
});

test('norm en esc', () => {
  assert.equal(norm('Amélie!'), 'amelie');
  assert.equal(esc('<a href="x">'), '&lt;a href=&quot;x&quot;&gt;');
});
