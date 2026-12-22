// Suggesties onder 'Waar heb je zin in?' (features/zoeken/suggesties.js + feestdagNu in core/seizoenen.js):
// elke week een nieuwe greep, nooit twee weken na elkaar dezelfde, feestdag vooraan, niets over de gebruiker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setSetting } from '../src/core/settings.js';
setSetting('taal', 'nl');
const { weekNr } = await import('../src/core/tijd.js');
const { POT, PER_WEEK, weekKeuze, kprofs } = await import('../src/features/zoeken/suggesties.js');
const { feestdagNu, paaszondag, seasonQuery } = await import('../src/core/seizoenen.js');
const nl = (await import('../src/features/zoeken/nl.json', { with: { type: 'json' } })).default;
const en = (await import('../src/features/zoeken/en.json', { with: { type: 'json' } })).default;

test('nieuwe week op zondagnacht 00:00 (Nederlandse tijd)', () => {
  const zo = weekNr(Date.UTC(2026, 11, 13, 22, 59));   // zondag 13 dec 23:59 NL
  assert.equal(weekNr(Date.UTC(2026, 11, 13, 23, 0)), zo + 1, 'maandag 00:00 NL: volgende week');
  assert.equal(weekNr(Date.UTC(2026, 11, 7, 23, 0)), zo, 'maandag 7 dec 00:00 NL: zelfde week');
  assert.equal(weekNr(Date.UTC(2026, 0, 5, 12)), 0);
  assert.ok(Number.isInteger(weekNr(Date.UTC(2031, 5, 3, 12))));
});

test('elke week PER_WEEK verschillende, nooit dezelfde als vorige week; over 25 weken alles een keer', () => {
  assert.ok(POT.length >= 2 * PER_WEEK, 'pot moet minstens 2× zo groot zijn');
  const gezien = new Set();
  for (let w = -3; w < 60; w++) {
    const nu = weekKeuze(w).map(x => x[0]), vorige = new Set(weekKeuze(w - 1).map(x => x[0]));
    assert.equal(new Set(nu).size, PER_WEEK);
    assert.ok(nu.every(k => !vorige.has(k)), 'week ' + w + ' herhaalt vorige week');
    if (w >= 0 && w < 25) nu.forEach(k => gezien.add(k));
  }
  assert.equal(gezien.size, POT.length);
  assert.deepEqual(weekKeuze(7), weekKeuze(7), 'vaste volgorde binnen een week');
});

test('elke suggestie heeft een titel en uitleg in nl en en, en een thema met een naam', () => {
  for (const [k, f] of POT) {
    for (const taal of [nl, en]) { assert.ok(taal.kp[k], k); assert.ok(taal.kp[k + 'Sub'], k + 'Sub') }
    if (f.theme) { assert.ok(nl.thema[f.theme], f.theme); assert.ok(en.thema[f.theme], f.theme) }
  }
  assert.equal(nl.kp.smaak, undefined, '"Jouw smaak" is weg');
});

test('feestdagen: alleen echte momenten, met een filter erachter', () => {
  const k = (j, m, d) => (feestdagNu(new Date(j, m - 1, d, 12)) || {}).k || null;
  assert.equal(k(2026, 12, 11), 'kerst'); assert.equal(k(2026, 12, 26), 'kerst');
  assert.equal(k(2026, 12, 27), 'oudnieuw'); assert.equal(k(2027, 1, 1), 'oudnieuw'); assert.equal(k(2027, 1, 2), null);
  assert.equal(k(2027, 2, 14), 'date'); assert.equal(k(2027, 2, 15), null);
  assert.deepEqual(paaszondag(2026), [4, 5]); assert.deepEqual(paaszondag(2027), [3, 28]); assert.deepEqual(paaszondag(2025), [4, 20]);
  assert.equal(k(2027, 3, 21), 'pasen'); assert.equal(k(2027, 3, 29), 'pasen'); assert.equal(k(2027, 3, 20), null); assert.equal(k(2027, 3, 30), null);
  assert.equal(k(2026, 10, 31), 'halloween'); assert.equal(k(2026, 11, 2), null);
  assert.equal(k(2026, 7, 15), null, 'zomer is geen feestdag');
  for (const x of ['kerst', 'oudnieuw', 'date', 'pasen', 'halloween']) assert.ok(seasonQuery(x), x);
});

test('kprofs: feestdag vooraan (met eigen kleur), daarna de greep van de week, niets persoonlijks', () => {
  const dec = kprofs(new Date(2026, 11, 11, 12));
  assert.equal(dec.length, PER_WEEK, 'de achtste van de week valt weg');
  assert.deepEqual(dec[0].f, { season: 'kerst' }); assert.equal(dec[0].kleur, 'kerst'); assert.equal(dec[0].t, 'Kerst');
  const maart = kprofs(new Date(2027, 2, 10, 12));
  assert.equal(maart.length, PER_WEEK, 'geen feestdag: alleen de greep');
  const thema = [...Array(30).keys()].flatMap(i => kprofs(new Date(2027, 2, 10 + 7 * i, 12))).find(p => p.f.theme);
  assert.ok(thema.f.theme.kw && thema.f.theme.name, 'thema als {kw, name}');
});
