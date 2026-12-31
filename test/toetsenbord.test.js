// Het toetsenbord (core/toetsenbord.js): de pagina blijft staan, en alleen wat erachter zou verdwijnen gaat omhoog, gelijk met het toetsenbord. Hier in een nagebootst gesprek
// in de iOS-app: de schil kondigt het toetsenbord aan, en zegt daarna hoe laat het echt vertrok. Op echte schermen: tools/rooktest/README.md, 'het toetsenbord'.
// En hoe ver een venster rolt om je veld te laten zien (core/dom.js, rolNodig). Op een iPhone sprong een venster op en neer omdat dat rollen nooit klaar was.
import './hulp/browser.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rolNodig } from '../src/core/dom.js';

const HOOG = 800, oren = {}, html = document.documentElement, klassen = new Set();
let klok = 1000, toets = 0, onderweg = [];
performance.now = () => klok; Date.now = () => 5e12 + klok;
/** Een vak op het scherm. waar() → [boven, onder]. onderweg = wat er nu glijdt: [waarvandaan, waarheen, hoelang het eerst nog wacht, de beweging]. */
function vakje(id, waar, kinderen = []) {
  const vak = { id, tagName: id === 'veld' ? 'TEXTAREA' : 'DIV', style: { setProperty() {}, removeProperty() {} }, children: kinderen, lastElementChild: kinderen.at(-1) ?? null, isConnected: true, scrollTop: 0, scrollHeight: HOOG, clientHeight: HOOG, offsetTop: 0,
    getBoundingClientRect() { const [top, bottom] = waar(); return { top, bottom, height: bottom - top, left: 0, right: 390, width: 390 } }, querySelector: () => null, matches: () => false, setAttribute() {},
    contains: el => el === vak || kinderen.some(k => k.contains(el)), closest: s => (s.includes('#panel') ? paneel : null), animate(stappen, { duration }) {
      const a = { playState: 'running', startTime: klok, currentTime: 0, effect: { target: vak, getTiming: () => ({ duration }) }, cancel() { a.playState = 'idle'; onderweg = onderweg.filter(x => x[3] !== a) }, finished: new Promise(() => {}) };
      const y = s => +s.transform.match(/-?[\d.]+/)[0]; onderweg.push([y(stappen[0]), y(stappen.at(-1)), Math.round(duration - 383), a, id]); return a;
    } };
  return vak;
}
// een gesprek: een kop die blijft staan, de berichten, en het typvak onderaan. De app zet --toets, en dan staat het typvak daar meteen boven.
const veld = vakje('veld', () => [HOOG - 50 - toets, HOOG - 10 - toets]), typvak = vakje('typvak', () => [HOOG - 60 - toets, HOOG - toets], [veld]);
const bericht = vakje('bericht', () => [HOOG - 110 - toets, HOOG - 70 - toets]), berichten = vakje('berichten', () => [60, HOOG - 60 - toets], [bericht]), kop = vakje('kop', () => [0, 60]);
const paneel = vakje('panel', () => [0, HOOG], [kop, berichten, typvak]); paneel.parentElement = vakje('sheet', () => [0, HOOG]);
Object.assign(html, { animate() {}, style: { setProperty: (naam, w) => { if (naam === '--toets') toets = parseFloat(w) } }, classList: { add: k => klassen.add(k), remove: k => klassen.delete(k), contains: k => klassen.has(k) } });
Object.assign(document.querySelector('#sheet').classList, { contains: k => k === 'open' }); document.querySelector('#sheet').style.removeProperty = () => {};
Object.assign(document, { timeline: { get currentTime() { return klok } }, addEventListener: (soort, fn) => { (oren[soort] ||= []).push(fn) }, createElement: () => vakje('vloer', () => [HOOG, HOOG]) });
Object.assign(document.body, { append() {}, getBoundingClientRect: () => ({ top: 0, bottom: HOOG, height: HOOG }) });
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: HOOG }, innerWidth: 390, innerHeight: HOOG, getComputedStyle: () => ({}), addEventListener: (soort, fn) => { (oren[soort] ||= []).push(fn) }, Capacitor: { isNativePlatform: () => true } });
const { beginWeer, naarVeld, toonVeld } = await import('../src/core/toetsenbord.js');

/** Wat de schil zegt. vertrok = zo laat vertrok het echt (ms op onze klok), of leeg: het gaat zo komen. */
const schil = (hoog, vertrok) => oren.toetsenbord.forEach(f => f({ detail: { hoog, duur: .38, begin: vertrok === undefined ? 0 : 5e12 + vertrok } }));
const glijdt = id => onderweg.find(x => x[4] === id)?.slice(0, 3), beweging = id => onderweg.find(x => x[4] === id)[3];
/** Je tikt in het veld, of ergens anders. */
const tik = el => { document.activeElement = el; if (el) oren.focusin.forEach(f => f({ target: el })) };

test('het toetsenbord komt eraan: alles staat meteen goed, maar je ziet nog niets veranderen', () => {
  tik(veld); schil(396); assert.deepEqual([toets, klassen.has('kbd')], [396, true]);
  assert.deepEqual([glijdt('typvak'), glijdt('berichten')], [[396, 0, 3000], [396, 0, 3000]], 'samen, van waar ze stonden naar hun nieuwe plek, en de eerste keer wachten ze op het bericht');
  assert.deepEqual([glijdt('kop'), glijdt('panel'), glijdt('veld')], [undefined, undefined, undefined], 'de kop en het venster blijven staan, en het veld gaat met het typvak mee');
});

test('het vertrok echt: vanaf dan loopt alles gelijk, ook als we dat iets later horen', () => {
  klok += 60; schil(396, klok - 8); for (const id of ['typvak', 'berichten', 'vloer']) assert.equal(beweging(id).currentTime, 3000 + 8, id);
  schil(396); assert.equal(onderweg.length, 3, 'iOS zegt het soms dubbel: dan begint er niets opnieuw');
  assert.equal(veld.style.caretColor, 'transparent', 'het streepje komt pas terug als het veld er is');
});

test('het toetsenbord gaat weg: alles zakt terug naar waar het stond', () => {
  klok += 1000; tik(null); schil(0); assert.deepEqual([toets, klassen.has('kbd')], [0, false]);
  assert.deepEqual([glijdt('typvak'), glijdt('berichten'), glijdt('kop')], [[-396, 0, 3000], [-396, 0, 3000], undefined]);
});

test('we rekenen op net zo lang als de vorige keer. Vertrekt het dan later, dan gaat niets terug', () => {
  klok += 1000; tik(veld); schil(396); assert.equal(glijdt('typvak')[2], 52, 'de vorige keer zat er 52 ms tussen');
  klok += 90; const was = beweging('typvak').currentTime; schil(396, klok - 5); assert.equal(beweging('typvak').currentTime, was);
  klok += 1000; tik(null); schil(0); klok += 1000; tik(veld); schil(396); assert.equal(glijdt('typvak')[2], 85, 'maar de keer erna weten we het');
  klok += 1000; schil(396, klok); klok += 1000; tik(null); schil(0); klok += 1000; tik(veld); schil(396); assert.equal(glijdt('typvak')[2], 150, 'een keer heel lang telt niet als gewoon');
});

// een account maken met je filmpas: de pas, en daaronder een stap met een vraag, een veld, en een knop die onderaan het scherm hangt. Dat rolt als geheel.
const r = () => rolvak.scrollTop, pas = vakje('pas', () => [116 - r(), 328 - r()]), vraag = vakje('vraag', () => [348 - r(), 378 - r()]), naam = vakje('naam', () => [plekNaam - r(), plekNaam + 50 - r()]);
const knop = vakje('knop', () => (toets ? [620 - r(), 672 - r()] : [720, 772])), stap = vakje('stap', () => [328 - r(), toets ? 692 - r() : HOOG], [vraag, naam, knop]), rolvak = vakje('rolvak', () => [110, HOOG], [pas, stap]);
let plekNaam = 513; Object.assign(naam, { tagName: 'INPUT', closest: () => rolvak }); stap.matches = s => s === '[data-los]';

test('hangt er een knop onderaan, dan gaat die een ander stuk omhoog dan de velden', () => {
  klok += 1000; tik(null); schil(0); klok += 1000; onderweg = []; tik(naam); schil(396); const rolt = 563 + 12 - (HOOG - 396); assert.equal(r(), rolt, 'zover dat het veld net boven het toetsenbord staat');
  assert.deepEqual(['pas', 'vraag', 'naam'].map(id => glijdt(id).slice(0, 2)), Array(3).fill([rolt, 0])); assert.deepEqual(glijdt('knop').slice(0, 2), [100 + rolt, 0]); assert.equal(glijdt('stap'), undefined);
});

test('een volgende stap terwijl je typt: die begint bovenaan, en de pas glijdt naar zijn nieuwe plek', () => {
  klok += 1000; const was = r(); plekNaam = 371; beginWeer(rolvak, was); assert.equal(r(), 371 + 50 + 12 - (HOOG - 396));
  assert.deepEqual([glijdt('pas').slice(0, 2), glijdt('stap').slice(0, 2), glijdt('vraag'), glijdt('knop')], [[r() - was, 0], [r() - was, 0], undefined, undefined], 'als één geheel');
  klok += 1000; tik(null); schil(0); assert.equal(r(), 0, 'gaat het toetsenbord weg, dan staat alles weer zoals het begon');
});

test('hoort bij het nieuwe veld een lager toetsenbord (cijfers), dan rolt de pagina net zoveel minder. Wordt het later een keer lager, dan blijft ze staan', () => {
  klok += 1000; plekNaam = 513; tik(naam); schil(396); klok += 1000; plekNaam = 453; beginWeer(rolvak, r()); const letters = r(); assert.equal(letters, 453 + 50 + 12 - (HOOG - 396));
  klok += 30; schil(370); assert.equal(r(), letters - 26, 'je veld staat weer net boven het toetsenbord'); klok += 1000; schil(396); assert.equal(r(), letters, 'weer letters: iets verder');
  klok += 1500; schil(370); assert.equal(r(), letters, 'je veld was al te zien, dus er hoeft niets te veranderen'); klok += 1000; tik(null); schil(0); assert.equal(r(), 0, 'en daarna staat alles weer zoals het begon');
});

test('de app gaat zelf naar het volgende veld: met het toetsenbord open rolt alleen onze eigen code, anders de browser', () => {
  const hoe = [], ander = { focus: o => hoe.push(o.preventScroll) }; naarVeld(ander); tik(veld); schil(396); naarVeld(ander); klok += 1000; tik(null); schil(0); naarVeld(ander); assert.deepEqual(hoe, [false, true, false]);
});

test('een zoekveld wil ook zien wat het vindt: het komt net onder de kop, ook als de browser het al te ver rolde', () => {
  const stijl = globalThis.getComputedStyle; globalThis.getComputedStyle = () => ({ scrollMarginBottom: '900px' });
  try {
    klok += 1000; tik(naam); schil(396); assert.equal(plekNaam - r(), 110 + 12);
    rolvak.scrollTop = plekNaam; toonVeld(); assert.equal(plekNaam - r(), 110 + 12, 'het stond achter de kop');
  } finally { globalThis.getComputedStyle = stijl; klok += 1000; tik(null); schil(0) }
});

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
