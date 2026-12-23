// Opnieuw laden mag je nooit storen (core/rust.js, zodraVrij): niet terwijl je typt of een venster open hebt, en niet midden in een import.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

const sheet = { hidden: true }, doc = globalThis.document = Object.assign(new EventTarget(), { querySelector: () => sheet });
mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1e12 });
const { zodraVrij, bezigMet, opKomtTerug, VRIJ } = await import('../src/core/rust.js'), { registerLaag } = await import('../src/core/router.js');
const doe = soort => doc.dispatchEvent(new Event(soort)), tel = opties => { const uit = { n: 0 }; zodraVrij(() => { uit.n++ }, opties); return uit };
const wacht = ms => mock.timers.tick(ms);

test('doe je niets, dan meteen', () => { assert.equal(tel().n, 1) });

test('je typt: pas als je even stopt, en dan maar één keer', () => {
  doe('input'); const a = tel(), haast = tel({ haast: true });
  wacht(VRIJ.letter - 1000); doe('input'); wacht(VRIJ.letter - 1000); assert.deepEqual([a.n, haast.n], [0, 0], 'ook met haast: anders is weg wat je typte');
  wacht(2000); assert.deepEqual([a.n, haast.n], [1, 1]); wacht(60e3); assert.equal(a.n, 1);
});

test('er staat nog iets half getypt, en je denkt na of zoekt je code op: wachten, behalve met haast', () => {
  doc.activeElement = { tagName: 'TEXTAREA', value: 'Mooi, maar' }; const a = tel(); assert.equal(tel({ haast: true }).n, 1); wacht(60 * 60e3); assert.equal(a.n, 0);
  doc.activeElement.value = ''; wacht(1000); assert.equal(a.n, 1); doc.activeElement = { tagName: 'BUTTON', value: 'x' }; assert.equal(tel().n, 1, 'een knop is geen tekst');
  doc.activeElement = { tagName: 'INPUT', type: 'search', value: 'jaws' }; assert.equal(tel().n, 1, 'een zoekwoord staat er na het laden weer');
});

test('een film staat open: die komt na het laden vanzelf terug, dus wachten hoeft niet. Wel als je er iets in invulde', () => {
  const veld = { value: '', defaultValue: '' }; let terug = false; doc.querySelectorAll = () => [veld]; opKomtTerug(() => terug); sheet.hidden = false;
  const a = tel(); wacht(1000); assert.equal(a.n, 0, 'een venster dat niet terugkomt'); terug = true; veld.value = 'half'; wacht(1000); assert.equal(a.n, 0); veld.value = ''; wacht(1000); assert.equal(a.n, 1); sheet.hidden = true; terug = false;
});

test('een tik, een toets of scrollen: heel even wachten, dan staat wat je deed ook op het toestel', () => {
  for (const soort of ['pointerdown', 'keydown', 'wheel']) { doe(soort); const a = tel({ haast: true }); assert.equal(a.n, 0, soort); wacht(VRIJ.tik + 1000); assert.equal(a.n, 1, soort) }
});

test('een venster, een laag of een import: wachten tot dat klaar is, behalve met haast', () => {
  let laag = false, import_ = false; registerLaag('snelraten', { open: () => laag, sluit() {} }); bezigMet(() => import_);
  for (const zet of [aan => { sheet.hidden = !aan }, aan => { laag = aan }, aan => { import_ = aan }]) {
    zet(true); const a = tel(); assert.equal(tel({ haast: true }).n, 1); wacht(60 * 60e3); assert.equal(a.n, 0);
    zet(false); wacht(1000); assert.equal(a.n, 1);
  }
});
