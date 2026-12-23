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
const online = []; globalThis.addEventListener = (soort, fn) => { if (soort === 'online' || soort === 'offline') online.push([soort, fn]) };
const weerOnline = () => { for (const s of ['offline', 'online']) online.filter(x => x[0] === s).forEach(x => x[1]()) };
globalThis.MutationObserver ??= class { observe() {} };
globalThis.requestAnimationFrame ??= () => 0;
mock.timers.enable({ apis: ['setTimeout'] });   // het vooraf tekenen van andere tabs hoort hier niet bij

const { registerTab, getTab } = await import('../src/core/router.js');
const { S, render, onRender } = await import('../src/core/shell.js');
const { dispatch } = await import('../src/core/actions.js');
const { zetHtml } = await import('../src/core/dom.js');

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

test('een tab die niet getekend kan worden: een melding met een knop op die plek, en de rest werkt gewoon door', t => {
  const fouten = t.mock.method(console, 'error', () => {}); let kapot = true, haken = 0, ververst = 0;
  onRender(() => { haken++; throw new Error('haak stuk') });
  registerTab({ id: 'ontdek', view(sec) { if (kapot) throw new Error('raar gegeven'); zetHtml(sec, 'goed') }, refresh() { ververst++; if (kapot) throw new Error('ook hier') } });
  S.tab = 'ontdek'; render();
  assert.match(el('#v-ontdek').innerHTML, /data-act="hertekenen"/); assert.equal(haken, 1);
  S.tab = 'profiel'; assert.doesNotThrow(() => render(false));   // de andere tabs doen het nog
  kapot = false; S.tab = 'ontdek'; dispatch('hertekenen');
  assert.equal(el('#v-ontdek').innerHTML, 'goed');
  // alleen het bijwerken gaat mis: dan helemaal opnieuw tekenen
  kapot = true; const n = fouten.mock.callCount();
  weerOnline(); assert.equal(ververst, 1); assert.match(el('#v-ontdek').innerHTML, /hertekenen/); assert.ok(fouten.mock.callCount() > n);
  // nieuwe gegevens: weer proberen, en dan helemaal (de losse onderdelen om bij te werken staan er niet)
  kapot = false; weerOnline(); assert.equal(ververst, 1); assert.equal(el('#v-ontdek').innerHTML, 'goed');
  weerOnline(); assert.equal(ververst, 2, 'en daarna gewoon weer alleen bijwerken');
});

test('uitgelogd of alles gewist: elke tab begint opnieuw en er blijft niets van de vorige in de pagina staan', async t => {
  t.mock.method(console, 'error', () => {}); const { store } = await import('../src/core/store/index.js'); await store.init(); const gereset = [];
  for (const id of ['zoek', 'profiel']) Object.assign(getTab(id), { view: sec => zetHtml(sec, store.films.all().map(d => d.t).join() || 'leeg'), reset: () => gereset.push(id) });
  await store.films.put({ key: 'm1', id: 1, t: 'Film van Anna', custom: false, rating: 80, watch: false, logs: [] });
  S.tab = 'profiel'; render(); S.tab = 'zoek'; render(); assert.equal(el('#v-profiel').innerHTML, 'Film van Anna');
  await store.wisAlles();
  assert.deepEqual([el('#v-zoek').innerHTML, el('#v-profiel').innerHTML], ['leeg', ''], 'de open tab meteen, de andere als je erheen gaat');
  assert.deepEqual(gereset.sort(), ['profiel', 'zoek']);
});
