// Het toetsenbord op de website, zoals op een iPad (core/toetsenbord.js). Daar is geen schil die iets vertelt, dus meten we zelf hoe hoog het is, en geven we een veld zelf de
// focus: dan schuift Safari niet de hele pagina omhoog. In de iOS-app: test/toetsenbord.test.js.
import './hulp/browser.js';
import test from 'node:test';
import assert from 'node:assert/strict';

/** Een scherm van 874 punten hoog, met een venster en onderin een schrijfvak. */
const oren = {}, maten = {}, klassen = new Set(), hoor = (soort, fn) => { (oren[soort] ||= []).push(fn) }, meld = (soort, e = {}) => (oren[soort] || []).forEach(f => f(e));
const vv = { height: 874, offsetTop: 0, scale: 1, oren: [], addEventListener(soort, fn) { this.oren.push(fn) } }, paneel = document.querySelector('#panel');
Object.assign(document, { addEventListener: hoor, createElement: () => ({ ...paneel }), timeline: { currentTime: 0 } });
Object.assign(document.body, { append() {}, getBoundingClientRect: () => ({ top: 0, bottom: 874, height: 874 }) });
Object.assign(document.documentElement.style, { setProperty: (naam, waarde) => { maten[naam] = waarde } });
document.documentElement.classList = { add: k => klassen.add(k), remove: k => klassen.delete(k), contains: k => klassen.has(k) };
document.querySelector('#sheet').style.removeProperty = () => {};
Object.assign(paneel, { children: [], isConnected: true, offsetTop: 0, scrollHeight: 2000, clientHeight: 874, parentElement: { getBoundingClientRect: () => ({ top: 0 }) }, getBoundingClientRect: () => ({ top: 0, bottom: 874, height: 874, right: 402 }) });
Object.assign(globalThis, { window: globalThis, screen: { width: 402, height: 874 }, innerWidth: 402, innerHeight: 874, scrollX: 0, scrollY: 0, scrollTo() {}, addEventListener: hoor, getComputedStyle: () => ({}), visualViewport: vv });
globalThis.matchMedia = () => ({ matches: true });   // rustig: dan staat alles er meteen, zonder te glijden
await import('../src/core/toetsenbord.js');

let plek = { top: 430, bottom: 474 };
const veld = { tagName: 'TEXTAREA', value: 'Wat een film', style: {}, selectionStart: 0, closest: s => (s.includes('#panel') ? paneel : null), getBoundingClientRect: () => plek,
  focus(opties) { this.met = opties; naar(veld) }, setSelectionRange(van) { this.streepje = van } };
const naar = el => { document.activeElement = el; meld(el ? 'focusin' : 'focusout', { target: el || veld }) }, TOETSEN = 328, BALK = 58;   // het toetsenbord, en de balk met de pijltjes en het vinkje erboven
const hoog = (h, stil) => { vv.height = 874 - h; if (!stil) vv.oren.forEach(f => f()) };

test('komt de balk boven het toetsenbord er later bij zonder dat Safari dat meldt, dan ligt het schrijfvak er toch niet achter', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); const later = ms => t.mock.timers.tick(ms);
  naar(veld); hoog(TOETSEN); assert.deepEqual([maten['--toets'], klassen.has('kbd')], [TOETSEN + 'px', true]);
  later(100); hoog(TOETSEN + BALK, true); later(1500); assert.equal(maten['--toets'], TOETSEN + BALK + 'px', 'vanzelf, binnen anderhalve seconde');
  hoog(TOETSEN, true); later(5000); meld('input', { target: veld }); assert.equal(maten['--toets'], TOETSEN + 'px', 'en later bij de eerste letter die je typt');

  // klopt het al, dan gebeurt er niets: wie in het venster rolt terwijl het toetsenbord open is, springt niet terug naar het schrijfvak
  later(5000); paneel.scrollTop = 900; plek = { top: -300, bottom: -256 }; meld('input', { target: veld }); later(5000); assert.equal(paneel.scrollTop, 900);
  naar(null); hoog(0); assert.deepEqual([maten['--toets'], klassen.has('kbd')], ['0px', false], 'dicht'); plek = { top: 430, bottom: 474 };
  naar({ tagName: 'INPUT', closest: () => null }); hoog(TOETSEN); assert.equal(klassen.has('kbd'), false, 'typ je niet in een venster, dan schuift er niets op'); naar(null); hoog(0);
});

test('tik je met je vinger op een veld, dan geven we het zelf de focus, met het streepje waar je tikte', () => {
  const tik = soort => { let tegen = false; meld('pointerdown', { pointerType: soort }); meld('mousedown', { target: { closest: () => veld }, clientX: 90, clientY: 450, preventDefault: () => { tegen = true } }); return tegen };
  document.caretPositionFromPoint = () => ({ offsetNode: veld, offset: 4 }); veld.met = null;
  assert.equal(tik('mouse'), false, 'met een muis komt er geen toetsenbord, dus dat laten we aan de browser'); assert.equal(veld.met, null);
  assert.equal(tik('touch'), true); assert.deepEqual([veld.met, veld.streepje, document.activeElement === veld], [{ preventScroll: true }, 4, true]);
  hoog(TOETSEN); assert.equal(tik('touch'), false, 'je zit er al in: dan zet je tik gewoon het streepje ergens anders'); naar(null); hoog(0);
});
