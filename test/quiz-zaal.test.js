// De gedeelde delen van de zaal van de filmquiz (features/quiz/zaal.js): je punten op het doek, en de voorste rij.
import './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {} });
await import('../src/features/quiz/index.js');
const { puntenDoek, voorsteRij } = await import('../src/features/quiz/zaal.js');
const tel = (html, stuk) => html.split(stuk).length - 1;

test('je punten: het getal groot, een streepje per vraag, en in woorden hoeveel er goed waren', () => {
  const h = puntenDoek({ punten: 1486, goed: 12, van: 15 });
  assert.match(h, /<b>1\.486<\/b> punten/); assert.match(h, /12 van de 15 vragen goed/);
  assert.equal(tel(h, '<i></i>'), 12); assert.equal(tel(h, 'class="leeg"'), 3); assert.match(h, /class="qstreep" aria-hidden="true"/);
  const nul = puntenDoek({ punten: 0, goed: 0, van: 15 }); assert.match(nul, /<b>0<\/b> punten/); assert.equal(tel(nul, 'class="leeg"'), 15);
  assert.match(puntenDoek({ punten: 1, goed: 1, van: 1 }), /<b>1<\/b> punt</);
});
test('de voorste rij: jij in het midden, en naast je zit alleen iemand als er iemand is', () => {
  assert.equal(tel(voorsteRij(), 'qst '), 3); assert.equal(tel(voorsteRij({ ik: false, buren: 0 }), 'class="av'), 0);
  assert.equal(tel(voorsteRij({ buren: 1 }), 'av m64'), 2); assert.match(voorsteRij(), /^<div class="qrij" aria-hidden="true">/);
});
