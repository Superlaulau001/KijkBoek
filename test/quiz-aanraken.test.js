// Een antwoord van de filmquiz aanraken (aanraken.js): elke vinger telt apart. De seintjes hieronder komen in de volgorde waarin een iPhone ze geeft, nagemeten in
// de simulator: van twee vingers tegelijk komt er één klik, precies ertussenin, en van lang drukken geen. Met echte vingers in een browser: quizscherm.mjs.
import './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { volgVingers } = await import('../src/features/quiz/aanraken.js');

let tijd = 0; performance.now = () => tijd;
/** Een nep-laag: vier rijen van 54 pixels hoog, met 8 ertussen. Vinger v (1, 2, …) gaat ergens neer en weer omhoog; y = waar. vraag: waar een aanraking nu bij hoort. */
function laag() {
  const rijen = [1, 2, 3, 4].map(nr => ({ dataset: { quizKies: String(nr) }, closest: s => (s === '.qantw' ? rijen[nr - 1] : null) })), leeg = { closest: () => null };
  const op = y => (y >= 0 && y % 62 < 54 && rijen[Math.floor(y / 62)]) || leeg, oren = {}, l = { vraag: ['a', 'b', 'c', 'd'], gekozen: [], doorgelaten: [] };
  document.elementFromPoint = (x, y) => op(y);
  volgVingers({ addEventListener: (soort, fn) => { (oren[soort] ??= []).push(fn) } }, () => l.vraag, nr => l.gekozen.push(nr));
  const seintje = (soort, v, y, x, extra) => { let gestopt = false; for (const f of oren[soort]) f({ pointerId: v, clientX: x, clientY: y, button: 0, detail: 1, target: op(y), stopPropagation() { gestopt = true }, ...extra }); return gestopt };
  return Object.assign(l, {
    neer: (v, y, x = 100, extra) => seintje('pointerdown', v, y, x, extra), op: (v, y, x = 100) => seintje('pointerup', v, y, x), weg: (v, y) => seintje('pointercancel', v, y, 100),
    klik: (y, detail = 1) => { if (!seintje('click', 0, y, 100, { detail })) l.doorgelaten.push(op(y).dataset?.quizKies ?? '-') }
  });
}
const RIJ = [0, 27, 89, 151, 213];   // het midden van elke rij

test('een tik telt één keer, op het moment dat je loslaat, ook als de klik pas een seconde later komt', () => {
  const l = laag(); l.neer(1, RIJ[2]); assert.deepEqual(l.gekozen, [], 'nog niet bij het neerkomen'); tijd += 60; l.op(1, RIJ[2]); assert.deepEqual(l.gekozen, [2]);
  tijd += 880; l.klik(RIJ[2]); assert.deepEqual(l.doorgelaten, [], 'de klik hoort bij dezelfde vinger');
});
test('twee vingers tegelijk: nooit het antwoord ertussenin, waar de iPhone klikt', () => {
  const l = laag(); l.neer(1, RIJ[1]); l.neer(2, RIJ[3]); tijd += 60; l.op(1, RIJ[1]); l.op(2, RIJ[3]); l.klik(RIJ[2]);
  assert.deepEqual(l.gekozen, [1, 3], 'elke vinger zijn eigen antwoord; het spel neemt het eerste'); assert.deepEqual(l.doorgelaten, []);
});
test('lang drukken telt gewoon, al geeft de iPhone dan geen klik', () => {
  const l = laag(); l.neer(1, RIJ[4]); tijd += 5000; l.op(1, RIJ[4]); assert.deepEqual(l.gekozen, [4]);
});
test('een vinger die er al lag toen de vraag kwam telt niet, hoe lang ook, en een andere vinger intussen wel', () => {
  const l = laag(), eerste = l.vraag; l.vraag = null; l.neer(1, RIJ[1]); tijd += 4000; l.vraag = eerste; l.neer(2, RIJ[3]); tijd += 50; l.op(2, RIJ[3]); assert.deepEqual(l.gekozen, [3]);
  l.op(1, RIJ[1]); l.klik(RIJ[1]); assert.deepEqual([l.gekozen, l.doorgelaten], [[3], []]);
  l.neer(1, RIJ[2]); l.vraag = ['e', 'f', 'g', 'h']; l.op(1, RIJ[2]); assert.deepEqual(l.gekozen, [3], 'neer bij de vorige vraag, los bij deze'); l.neer(1, RIJ[2]); l.op(1, RIJ[2]); assert.deepEqual(l.gekozen, [3, 2]);
});
test('een duim die een stukje verschuift telt, en van het antwoord af geveegd niet', () => {
  const l = laag(); l.neer(1, 50); l.op(1, 58); assert.deepEqual(l.gekozen, [1], 'net naast de rand losgelaten'); l.neer(1, RIJ[2], 40); l.op(1, RIJ[2], 260); assert.deepEqual(l.gekozen, [1, 2], 'opzij, maar nog op dezelfde rij');
  l.neer(1, RIJ[3]); l.op(1, RIJ[4]); l.neer(1, RIJ[3]); l.op(1, 400); l.neer(1, RIJ[3]); l.weg(1, RIJ[3]); l.op(1, RIJ[3]); assert.deepEqual(l.gekozen, [1, 2], 'naar een andere rij, van de rijen af, of overgenomen door de telefoon');
  l.neer(1, 400); l.op(1, RIJ[1]); assert.deepEqual(l.gekozen, [1, 2], 'ergens anders neergekomen');
});
test('VoiceOver en het toetsenbord geven alleen een klik, en die gaat door. De rechter muisknop is geen antwoord', () => {
  const l = laag(); tijd += 5000; l.klik(RIJ[2]); l.neer(1, 400); l.op(1, 400); tijd += 100; l.klik(RIJ[3], 0); l.klik(400); assert.deepEqual(l.doorgelaten, ['2', '3', '-'], 'Enter telt ook vlak na de muis, en een klik naast de antwoorden houden we nooit tegen');
  l.neer(1, RIJ[1], 100, { button: 2 }); l.op(1, RIJ[1]); assert.deepEqual(l.gekozen, []);
});

test('lang drukken kiest geen tekst: een iPhone biedt dan aan om het antwoord op te zoeken', () => {
  const css = readFileSync(new URL('../src/features/quiz/spel.css', import.meta.url), 'utf8'), laag = css.match(/^\.qspel \{([^}]*)\}/m)[1];
  for (const regel of ['-webkit-user-select: none', '-webkit-touch-callout: none']) assert.ok(laag.includes(regel), regel);
});
