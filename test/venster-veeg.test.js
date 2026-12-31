// Een venster omlaag vegen sluit het (core/sheet-veeg.js), maar niet als je vinger in een lijst staat die zelf rolt: dan rolt die lijst terug. Zo sloot de hele
// lijstpagina als je omlaag veegde door de films die je onderin zocht (keuring 29 december 2026, nummer 37).
import './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const op = {}, p = document.querySelector('#panel'); p.addEventListener = (n, f) => { op[n] = f }; p.offsetHeight = 800;
let beeldje = null; globalThis.requestAnimationFrame = f => { beeldje = f; return 1 }; globalThis.cancelAnimationFrame = () => { beeldje = null };
const { initSheetSwipe } = await import('../src/core/sheet-veeg.js'); initSheetSwipe();
/** Een vinger die `dy` beweegt, begonnen in een vak met deze selectors. → hoe ver het venster meebewoog, en of de pagina zelf mocht rollen */
function veeg(vakken, dy, rol = 0) {
  p.scrollTop = rol; p.style.transform = ''; beeldje = null; let gestopt = 0; const target = { closest: s => (s.split(',').some(x => vakken.includes(x)) ? target : null) }, vinger = y => ({ target, touches: [{ clientX: 100, clientY: y }], preventDefault: () => { gestopt++ } });
  op.touchstart(vinger(300)); for (let i = 1; i <= 10; i++) op.touchmove(vinger(300 + dy * i / 10)); beeldje?.(); const ver = +(/,(-?[\d.]+)px,/.exec(p.style.transform)?.[1] || 0);
  op.touchend({}); return [Math.round(ver), gestopt > 0];
}
test('omlaag vegen op de pagina: het venster gaat mee', () => { assert.equal(veeg([], 90)[1], true); assert.ok(veeg([], 90)[0] > 60); });
test('in de gevonden films onderin een lijst: het venster blijft staan en de films rollen gewoon', () => { assert.deepEqual(veeg(['#lvond'], 90), [0, false]); assert.deepEqual(veeg(['#lvond'], -90), [0, false]) });
test('in de andere lijstjes die zelf rollen ook niet, en niet als de pagina zelf naar beneden gerold is', () => { for (const s of ['.hscroll', '.zaal', '.lrijen', 'input']) assert.deepEqual(veeg([s], 90), [0, false], s); assert.deepEqual(veeg([], 90, 200), [0, false]) });
