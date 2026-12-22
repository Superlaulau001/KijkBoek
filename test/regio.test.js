// Stap 7c: regio (NL, of US achter flags.regioUS). TMDB, tijdzone, streaming-cache, teksten en leeftijdsfilter.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};

const { flags } = await import('../src/flags.js');
const { setSetting, regio } = await import('../src/core/settings.js');
const { tmdbRegion } = await import('../src/core/tmdb/client.js');
const { appTZ, appWeek } = await import('../src/core/tijd.js');
const { isGenoeg } = await import('../src/core/tmdb/map.js');
const { t, inLand, landNaam, landKort } = await import('../src/core/i18n/index.js');
const { certParams } = await import('../src/features/zoeken/cert.js');
const { provList, provKey } = await import('../src/core/diensten.js');

/** Regio US aan (vlag + instelling) voor de duur van fn. */
function metUS(fn) {
  flags.regioUS = true; setSetting('regio', 'US');
  try { fn() } finally { setSetting('regio', 'NL'); flags.regioUS = false }
}

test('regio(): zonder vlag altijd NL, ook als US is gekozen', () => {
  assert.equal(flags.regioUS, false);
  setSetting('regio', 'US');
  assert.equal(regio(), 'NL'); assert.equal(tmdbRegion(), 'NL');
  setSetting('regio', 'NL');
  metUS(() => { assert.equal(regio(), 'US'); assert.equal(tmdbRegion(), 'US') });
});

test('leeftijdsfilter: altijd Kijkwijzer (NL), ook met regio US', () => {
  assert.deepEqual(certParams('12'), { certification_country: 'NL', 'certification.lte': '12' });
  metUS(() => assert.equal(certParams('16').certification_country, 'NL'));
});

test('tijdzone: Amsterdam bij NL, het toestel bij US', () => {
  assert.equal(appTZ(), 'Europe/Amsterdam');
  assert.equal(appWeek(Date.UTC(2026, 11, 6, 23, 30)), '2026-12-07', 'maandag 00:30 NL: nieuwe week');
  metUS(() => assert.equal(appTZ(), undefined));
});

test('streaming-cache: opnieuw ophalen bij een andere regio; oude records gelden als NL', () => {
  const nu = Date.UTC(2026, 11, 9), m = { full: 1, b: '', at: nu, ovt: { en: 'E', nl: 'N' } };
  assert.equal(isGenoeg(m, { full: true, taal: 'nl', regio: 'NL', nu }), true, 'zonder wpr = NL');
  assert.equal(isGenoeg(m, { full: true, taal: 'nl', regio: 'US', nu }), false);
  assert.equal(isGenoeg({ ...m, wpr: 'US' }, { full: true, taal: 'nl', regio: 'US', nu }), true);
  assert.equal(isGenoeg({ ...m, wpr: 'US' }, { full: true, taal: 'nl', regio: 'NL', nu }), false);
});

test('teksten met het land, met lidwoord waar nodig', () => {
  setSetting('taal', 'nl');
  assert.equal(inLand(), 'in Nederland');
  assert.equal(t('ui.inLand.US'), 'in de Verenigde Staten');
  assert.equal(landNaam('NL'), 'Nederland');
  metUS(() => assert.equal(inLand(), 'in de Verenigde Staten'));
  setSetting('taal', 'en');
  assert.equal(inLand(), 'in the Netherlands'); assert.equal(landNaam('US'), 'United States');
  metUS(() => assert.equal(inLand(), 'in the United States'));
  setSetting('taal', 'nl');
});

test('korte landnamen voor op een postzegel, ook van landen die er niet meer zijn', () => {
  setSetting('taal', 'nl');
  assert.deepEqual(['US', 'GB', 'JP', 'SU', 'YU', 'XG', 'XC'].map(landKort), ['VS', 'VK', 'Japan', 'USSR', 'Joegoslavië', 'DDR', 'Tsjecho-Slowakije']);
  setSetting('taal', 'en');
  assert.deepEqual(['US', 'GB', 'JP', 'XC', 'BA'].map(landKort), ['US', 'UK', 'Japan', 'Czechoslovakia', 'Bosnia']);
  assert.deepEqual([undefined, '', 'QQ', 'onzin'].map(landKort), ['', '', '', ''], 'onbekend: niets');
  setSetting('taal', 'nl');
});

test('dienstenlijst per regio, met ophaaldatum; de oude sleutel telt niet meer', () => {
  const nu = Date.now();
  mem.set('kb-provlist', JSON.stringify([[8, 'Netflix', '', 1]]));
  assert.equal(provKey(), 'kb-t-provlist-NL');
  assert.deepEqual(provList(), [], 'oude cache zonder datum wordt niet gelezen (6-maandenregel)');
  mem.set('kb-t-provlist-NL', JSON.stringify({ at: nu, l: [[337, 'Disney Plus', '', 1]] }));
  assert.deepEqual(provList().map(p => p[1]), ['Disney Plus']);
  metUS(() => { assert.equal(provKey(), 'kb-t-provlist-US'); assert.deepEqual(provList(), [], 'US: niet de NL-lijst') });
  mem.set('kb-t-provlist-NL', JSON.stringify({ at: nu - 181 * 864e5, l: [[337, 'Disney Plus', '', 1]] }));
  assert.deepEqual(provList(), [], 'ouder dan 180 dagen: niet meer gebruiken');
});
