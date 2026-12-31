// Loopt er iets dat niet halverwege mag stoppen, dan laadt de website zichzelf niet opnieuw (core/rust.js, zodraVrij): je gegevens downloaden of wissen, en een import.
import './hulp/browser.js';
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(globalThis, { screen: { width: 390, height: 844 }, window: globalThis, addEventListener() {}, innerWidth: 390, innerHeight: 844 });
let kies = null; document.querySelector('#lbfile').addEventListener = (soort, fn) => { kies = fn }; document.querySelector('#sheet').hidden = true;
const { zodraVrij } = await import('../src/core/rust.js'), { metBezig } = await import('../src/features/instellingen/logic.js'); await import('../src/features/import/index.js');
mock.timers.enable({ apis: ['setInterval'] });
const tel = () => { const uit = { n: 0 }; zodraVrij(() => { uit.n++ }); return uit }, tot = async f => { for (let i = 0; i < 400 && !f(); i++) await new Promise(r => setTimeout(r, 5)); assert.ok(f(), String(f)) };

test('je gegevens downloaden: wachten tot het klaar is', async () => {
  let klaar; const loopt = metBezig('downloaden', () => {}, () => new Promise(r => { klaar = r })), a = tel();
  mock.timers.tick(60e3); assert.equal(a.n, 0); klaar(); await loopt; mock.timers.tick(1000); assert.equal(a.n, 1);
});

test('een import: wachten, ook als je het venster intussen dichtdoet', async () => {
  let lees; kies({ target: { files: [{ name: 'ratings.csv', type: 'text/csv', arrayBuffer: () => new Promise(r => { lees = r }) }] } }); await tot(() => lees);
  document.querySelector('#sheet').hidden = true; const a = tel(); mock.timers.tick(60e3); assert.equal(a.n, 0);
  lees(new ArrayBuffer(0)); await tot(() => { mock.timers.tick(1000); return a.n === 1 });   // een leeg bestand: dan is hij meteen klaar
});
