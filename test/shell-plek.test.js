// Opnieuw tekenen terwijl je naar beneden gescrold bent: je blijft waar je was (render in core/shell.js). Een iPhone zet de pagina
// op 0 als alles erin vervangen wordt; dat doet de nagemaakte tab hier ook.
import 'fake-indexeddb/auto';
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size } };
const element = () => ({ textContent: '', innerHTML: '', childNodes: [], firstChild: null, hidden: false, inert: false, style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, querySelectorAll: () => [] });
const elementen = new Map(), el = s => elementen.get(s) || elementen.set(s, element()).get(s);
globalThis.document ??= { querySelector: el, querySelectorAll: () => [], addEventListener() {}, body: element(), visibilityState: 'visible' };
globalThis.MutationObserver ??= class { observe() {} };
globalThis.requestAnimationFrame ??= () => 0;
mock.timers.enable({ apis: ['setTimeout'] });   // het vooraf tekenen van andere tabs hoort hier niet bij

const { registerTab } = await import('../src/core/router.js');
const { S, render } = await import('../src/core/shell.js');

// de pagina: hoogte min scherm = zo ver kun je scrollen. Net als in een browser wordt een te grote waarde het einde.
let einde = 1000, y = 0, opnieuw = true;
Object.defineProperty(el('#scroller'), 'scrollTop', { get: () => y, set: v => { y = Math.max(0, Math.min(v, einde)) } });
for (const id of ['zoek', 'profiel']) registerTab({ id, view() { if (opnieuw) y = 0 } });

test('opnieuw tekenen: je blijft waar je was', () => {
  render(); y = 700; render();
  assert.equal(y, 700);
});

test('de pagina is korter geworden: naar het nieuwe einde, niet naar boven', () => {
  y = 700; einde = 623; render();
  assert.equal(y, 623); einde = 1000;
});

test('bovenaan blijf je bovenaan, en een plek die al goed is blijft', () => {
  y = 0; render(); assert.equal(y, 0);
  opnieuw = false; y = 300; render(); assert.equal(y, 300); opnieuw = true;
});

test('naar een andere tab: niet de plek van de vorige', () => {
  y = 700; S.tab = 'profiel'; render(false);
  assert.equal(y, 0);
});
