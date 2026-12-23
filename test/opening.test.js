// Het openingsscherm (core/opening.js): iOS laat zijn opstartscherm pas los als de spoel van de pagina er staat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OPENING, meldSpoel, sluitOpening } from '../src/core/opening.js';

const tel = () => new Promise(r => setTimeout(r));
const nepIos = (berichten, beelden) => ({
  webkit: { messageHandlers: { opening: { postMessage: m => berichten.push(m) } } },
  requestAnimationFrame: f => beelden.push(f)
});
const metSpoel = img => { globalThis.document = { querySelector: s => (s === '#intro img' ? img : null) } };

test('meldSpoel: één bericht, twee beelden nadat de spoel klaar is', async () => {
  const berichten = [], beelden = []; let klaar;
  metSpoel({ decode: () => new Promise(r => { klaar = r }) });
  meldSpoel(nepIos(berichten, beelden));
  await tel(); assert.equal(beelden.length, 0, 'het plaatje is nog niet klaar');
  klaar(); await tel();
  beelden.shift()(); assert.deepEqual(berichten, [], 'na één beeld is hij nog niet zeker getekend');
  beelden.shift()(); assert.deepEqual(berichten, ['spoel']);
  assert.equal(beelden.length, 0);
});

test('meldSpoel: ook als het plaatje mislukt of er niet is, anders blijft het opstartscherm staan', async () => {
  for (const img of [{ decode: () => Promise.reject(new Error('stuk')) }, {}, null]) {
    const berichten = [], beelden = [];
    metSpoel(img); meldSpoel(nepIos(berichten, beelden)); await tel();
    while (beelden.length) beelden.shift()();
    assert.deepEqual(berichten, ['spoel']);
  }
});

test('meldSpoel: buiten de iOS-app gebeurt er niets', async () => {
  const beelden = [];
  metSpoel({ decode: () => Promise.resolve() });
  meldSpoel({ requestAnimationFrame: f => beelden.push(f) });
  meldSpoel({ webkit: { messageHandlers: {} }, requestAnimationFrame: f => beelden.push(f) });
  await tel(); assert.equal(beelden.length, 0);
});

test('#intro verdwijnt pas als de overgang klaar is', () => {
  const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
  assert.ok(OPENING.weg > parseFloat(css.match(/--duur-opening:\s*([\d.]+)s/)[1]) * 1000);
  assert.ok(OPENING.wegKort > parseFloat(css.match(/--duur-opening-kort:\s*([\d.]+)s/)[1]) * 1000);
});

/** Een nagebootste #intro; geeft de klassen terug die hij krijgt. */
function metIntro() {
  const klassen = []; globalThis.document = { querySelector: s => (s === '#intro' ? { classList: { add: k => klassen.push(k) }, remove() {} } : null) }; return klassen;
}
test('website: de spoel gaat weg zodra het eerste scherm er staat, of het inlogscherm; niet pas na een vaste tijd', async () => {
  const direct = metIntro(); await sluitOpening(null); assert.deepEqual(direct, ['kort', 'weg']);
  let poort; const wacht = metIntro(), klaar = sluitOpening(new Promise(r => { poort = r }));
  await tel(); assert.deepEqual(wacht, ['kort'], 'je moet inloggen: eerst dat scherm'); poort(); await klaar; assert.deepEqual(wacht, ['kort', 'weg']);
});
test('website: komt het inlogscherm maar niet, dan toch weg na OPENING.staat', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const k = metIntro(), klaar = sluitOpening(new Promise(() => {}));
  t.mock.timers.tick(OPENING.staat); await klaar; assert.deepEqual(k, ['kort', 'weg']);
});
test('iOS-app: de spoel blijft gewoon even staan', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); globalThis.Capacitor = { isNativePlatform: () => true };
  const k = metIntro(), klaar = sluitOpening(null); await Promise.resolve(); assert.deepEqual(k, []); t.mock.timers.tick(OPENING.staat); await klaar; assert.deepEqual(k, ['weg']); delete globalThis.Capacitor;
});
