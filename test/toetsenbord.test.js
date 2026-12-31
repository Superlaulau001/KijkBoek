// Het vak waarin je typt boven het toetsenbord (core/dom.js, rolNodig; gebruikt in core/viewport.js). Op een iPhone sprong een venster op en neer zolang
// het toetsenbord open was, omdat het rollen nooit klaar was. Daarom hier ook: na één keer rollen is het altijd goed.
import './hulp/browser.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rolNodig } from '../src/core/dom.js';

/** Een iPhone van 874 punten hoog, met een schrijfvak onderin een venster. core/viewport.js meldt zich hierop aan (onderaan dit bestand). */
const oren = {}, maten = {}, hoor = (soort, fn) => { (oren[soort] ||= []).push(fn) }, vv = { height: 874, offsetTop: 0, scale: 1, oren: {}, addEventListener(soort, fn) { (this.oren[soort] ||= []).push(fn) } };
document.addEventListener = hoor; document.body.getBoundingClientRect = () => ({ height: 874 });
document.documentElement.style.setProperty = (naam, waarde) => { maten[naam] = waarde };
const paneel = document.querySelector('#panel'); paneel.parentElement = { getBoundingClientRect: () => ({ top: 0 }) }; paneel.offsetTop = 0;
Object.assign(globalThis, { window: globalThis, screen: { width: 402, height: 874 }, innerWidth: 402, innerHeight: 874, scrollX: 0, scrollY: 0, scrollTo() {}, addEventListener() {}, visualViewport: vv });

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

// ---------- meten hoe hoog het toetsenbord is (core/viewport.js) ----------
let rol = '#panel';   // waar je in typt: een venster, of (.pmrol) een account maken met je filmpas
const schrijfvak = { tagName: 'TEXTAREA', closest: s => (s.split(',').includes(rol) ? paneel : null), getBoundingClientRect: () => ({ top: 430, bottom: 474 }) };
const TOETSEN = 328, BALK = 58;   // het toetsenbord zelf, en de balk met de pijltjes en het vinkje erboven

test('komt de balk boven het toetsenbord er later bij zonder dat iOS dat meldt, dan ligt het schrijfvak er toch niet achter', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); await import('../src/core/viewport.js');
  const sein = () => vv.oren.resize.forEach(f => f({ type: 'resize' })), focus = wat => { document.activeElement = wat; oren[wat ? 'focusin' : 'focusout'].forEach(f => f({ target: wat || schrijfvak })) };
  focus(schrijfvak); vv.height = 874 - TOETSEN; sein(); assert.equal(maten['--kbd'], TOETSEN + 'px');
  t.mock.timers.tick(100); vv.height = 874 - TOETSEN - BALK; t.mock.timers.tick(1500); assert.equal(maten['--kbd'], TOETSEN + BALK + 'px', 'vanzelf, binnen anderhalve seconde');
  vv.height = 874 - TOETSEN; t.mock.timers.tick(5000); oren.input.forEach(f => f({ target: schrijfvak })); assert.equal(maten['--kbd'], TOETSEN + 'px', 'en later bij de eerste letter die je typt');

  // klopt het al, dan gebeurt er niets: wie in het venster rolt terwijl het toetsenbord open is, springt niet terug naar het schrijfvak
  t.mock.timers.tick(5000); paneel.scrollTop = 900; schrijfvak.getBoundingClientRect = () => ({ top: -300, bottom: -256 }); oren.input.forEach(f => f({ target: schrijfvak })); t.mock.timers.tick(5000); assert.equal(paneel.scrollTop, 900);
  focus(null); vv.height = 874; t.mock.timers.tick(5000); assert.equal(maten['--kbd'], '0px', 'dicht');
  rol = '.pmrol'; focus(schrijfvak); vv.height = 874 - TOETSEN; sein(); assert.equal(maten['--kbd'], TOETSEN + 'px', 'een account maken met je filmpas kent het toetsenbord ook'); focus(null); vv.height = 874; t.mock.timers.tick(5000);
  document.activeElement = { tagName: 'INPUT', closest: () => null }; vv.height = 874 - TOETSEN; oren.input.forEach(f => f({ target: document.activeElement })); assert.equal(maten['--kbd'], '0px', 'een veld buiten een venster schuift niets op');
  document.activeElement = null;
});
