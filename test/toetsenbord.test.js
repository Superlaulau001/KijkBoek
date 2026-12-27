// Het vak waarin je typt boven het toetsenbord (core/dom.js, rolNodig; gebruikt in core/viewport.js). Op een iPhone sprong een venster op en neer zolang
// het toetsenbord open was, omdat het rollen nooit klaar was. Daarom hier ook: na één keer rollen is het altijd goed.
import './hulp/browser.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rolNodig } from '../src/core/dom.js';

const vak = (top, hoog) => ({ top, bottom: top + hoog });

test('staat het vak al tussen de rand en het toetsenbord, dan blijft het venster staan', () => {
  assert.equal(rolNodig(vak(200, 48), 86, 478), 0);
  assert.equal(rolNodig(vak(424, 46), 86, 478), 0, 'ook als het er net boven staat, zoals het typvak van een gesprek');
  assert.equal(rolNodig(vak(86, 392), 86, 478), 0, 'precies de hele plek');
});

test('achter het toetsenbord of boven de rand: net ver genoeg, met wat ruimte', () => {
  assert.equal(rolNodig(vak(470, 47), 86, 478), 51, 'de zin op je profiel, op een iPhone 17');
  assert.equal(rolNodig(vak(40, 48), 86, 478), -58, 'erboven: terug naar beneden');
});

test('een te hoog vak begint bovenaan, en vult het de hele plek, dan rolt er niets', () => {
  assert.equal(rolNodig(vak(300, 600), 86, 478), 202);
  assert.equal(rolNodig(vak(20, 600), 86, 478), 0);
});

test('na één keer rollen is het klaar: het venster kan niet heen en weer blijven springen', () => {
  for (let top = -400; top < 1000; top += 13) for (const hoog of [20, 48, 92, 250, 380, 392, 400, 700]) for (const [boven, onder] of [[86, 478], [24, 272], [0, 90], [44, 60]]) {
    const om = rolNodig(vak(top, hoog), boven, onder);
    assert.equal(Math.abs(rolNodig(vak(top - om, hoog), boven, onder)), 0, `vak op ${top}, ${hoog} hoog, plek ${boven}–${onder}`);
  }
});
