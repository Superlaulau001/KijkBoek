// Het venster rolt vanzelf naar wat je moet zien (een foutmelding, of de knop waar je verder kunt). Wordt het intussen opnieuw getekend, dan bleef dat halverwege
// steken, en stond die melding buiten beeld. Een browser stopt namelijk met rollen zodra je de plek zelf zet (core/sheets.js en features/quizbeheer/plek.js).
import './hulp/browser.js';
import test from 'node:test';
import assert from 'node:assert/strict';
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {} });
document.body.getBoundingClientRect = () => ({ top: 0, bottom: 844 });   // er is geen toetsenbord: dan telt het hele venster (core/toetsenbord.js, zichtTot)

const paneel = document.querySelector('#panel'), luister = {}; let y = 0, gezet = 0, duw = 0, erbij = 0, gerold = [], beeldjes = [];
/** Iets in het venster. duw = zoveel is er boven bij gekomen. */
const iets = (tagName, top, textContent = '') => ({
  tagName, id: '', dataset: {}, textContent, isConnected: true, matches: () => false, getClientRects: () => [1], getBoundingClientRect: () => ({ top: top + duw - y, bottom: top + duw + 40 - y })
});
const kop = iets('H2', 300, 'Kaartjes'), fout = iets('P', 1000);
Object.defineProperty(paneel, 'scrollTop', { get: () => y, set: v => { y = v; gezet++ } });
Object.assign(paneel, {
  addEventListener: (naam, f) => { (luister[naam] ||= []).push(f) }, getBoundingClientRect: () => ({ top: 0, bottom: 800 }), scrollTo: o => gerold.push(o.top), contains: () => true,
  querySelector: s => (s === '[data-fout]' ? fout : null), querySelectorAll: () => [kop, fout]
});
globalThis.requestAnimationFrame = f => beeldjes.push(f);
const { laatZien, opPlek } = await import('../src/features/quizbeheer/plek.js');
const { show } = await import('../src/core/sheets.js'), { registerSheet } = await import('../src/core/router.js');
registerSheet('proef', () => { duw += erbij }); show({ k: 'proef' });
/** Het rolt naar de fout toe (252), en is op 100. Dan wordt het venster opnieuw getekend, en komt er `n` boven bij. */
function halverwege(n, wat = '[data-fout]') { y = duw = 0; erbij = n; gerold = []; laatZien(wat); assert.deepEqual(gerold, [252]); y = 100; gezet = 0; beeldjes = [] }
const volgendBeeldje = () => beeldjes.splice(0).forEach(f => f());

test('er verandert niets van plek: dan rolt de browser gewoon door', () => {
  halverwege(0); opPlek(); volgendBeeldje(); assert.deepEqual([gezet, gerold], [0, [252]]);
});
test('er komt boven iets bij: je plek schuift mee, en daarna rolt het verder', () => {
  halverwege(60); opPlek(); assert.deepEqual([y, gerold], [160, [252]], 'nog niet meteen: dan telt het in Chrome niet'); volgendBeeldje(); assert.deepEqual(gerold, [252, 312]);
});
test('ook naar de knop waar je op staat, al is dat na het tekenen een nieuwe', () => {
  const oud = iets('BUTTON', 1000); halverwege(60, oud); oud.getBoundingClientRect = () => ({ top: 0, bottom: 0 }); document.activeElement = fout;
  opPlek(); volgendBeeldje(); document.activeElement = null; assert.deepEqual(gerold, [252, 312]);
});
test('raak je zelf iets aan, dan rolt het nergens meer heen', () => {
  for (const naam of ['pointerdown', 'wheel', 'keydown']) {
    const raak = () => luister[naam].forEach(f => f({}));
    halverwege(60); raak(); opPlek(); volgendBeeldje(); assert.deepEqual([y, gerold], [160, [252]], naam);
    halverwege(60); opPlek(); raak(); volgendBeeldje(); assert.deepEqual(gerold, [252], naam + ' net daarna');
  }
});
test('komt er later iets bij, dan haalt het je niet terug', t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() }); halverwege(60); t.mock.timers.tick(1500); opPlek(); volgendBeeldje(); assert.deepEqual([y, gerold], [160, [252]]);
});
