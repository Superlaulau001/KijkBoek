// Vensters openen en sluiten (core/sheets.js), ook vlak na elkaar. Nagespeeld in Chrome (dec 2026): kwam er een nieuw scherm terwijl
// het vorige nog wegglijdt, dan verdween het meteen en bleef de pagina eronder uit staan: de app reageerde niet meer.
import { test, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const klassen = () => { const s = new Set(); return { add: k => s.add(k), remove: k => s.delete(k), contains: k => s.has(k), toggle: (k, aan = !s.has(k)) => (aan ? s.add(k) : s.delete(k), aan) } };
const element = () => ({ innerHTML: '', childNodes: [], firstChild: null, hidden: false, inert: false, scrollTop: 0, style: {}, classList: klassen(), addEventListener() {}, setAttribute() {}, removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [], contains: () => false, prepend() {} });
const elementen = new Map(), el = s => elementen.get(s) || elementen.set(s, element()).get(s);
globalThis.document = { querySelector: el, createElement: () => ({ ...element(), append() {}, remove() {} }), querySelectorAll: () => [], addEventListener() {}, body: element(), activeElement: null };
globalThis.matchMedia = () => ({ matches: false });
let beelden = []; globalThis.requestAnimationFrame = f => beelden.push(f);
const beeld = () => { const b = beelden; beelden = []; b.forEach(f => f()) };
mock.timers.enable({ apis: ['setTimeout'] });

const { registerSheet } = await import('../src/core/router.js');
const V = await import('../src/core/sheets.js');
for (const k of ['a', 'b']) registerSheet(k, d => V.openSheet('<p>' + k + '</p>', { tabs: d.tabs }));
const stand = () => ({ zichtbaar: !el('#sheet').hidden, open: el('#sheet').classList.contains('open'), pagina: !el('#scroller').inert, balk: !el('#tabs').inert });
const DICHT = { zichtbaar: false, open: false, pagina: true, balk: true }, OPEN = { zichtbaar: true, open: true, pagina: false, balk: false };

beforeEach(() => { V.closeSheet(); mock.timers.tick(1000); beeld(); beeld(); el('#sheet').hidden = true });

test('openen en sluiten: de pagina eronder gaat uit en weer aan', () => {
  V.show({ k: 'a' }); beeld(); beeld(); assert.deepEqual(stand(), OPEN);
  V.closeSheet(); assert.equal(stand().pagina, true); assert.equal(stand().zichtbaar, true, 'glijdt nog weg');
  mock.timers.tick(340); assert.deepEqual(stand(), DICHT);
});

test('een nieuw scherm terwijl het vorige nog wegglijdt: het staat er gewoon, en sluiten werkt daarna ook', () => {
  V.show({ k: 'a' }); beeld(); beeld(); el('#panel').style.transform = 'translate3d(0,300px,0)';   // omlaag geveegd
  V.closeSheet(); mock.timers.tick(100);
  V.show({ k: 'b' }); beeld(); beeld();
  assert.deepEqual(stand(), OPEN); assert.equal(el('#panel').style.transform, '', 'niet blijven hangen waar je hem losliet');
  mock.timers.tick(1000); assert.deepEqual(stand(), OPEN, 'het oude sluiten verbergt het nieuwe scherm niet');
  assert.equal(V.stackSize(), 1);
  V.closeSheet(); mock.timers.tick(340); assert.deepEqual(stand(), DICHT);
});

test('sluiten nog voor het venster in beeld kwam: dan komt het ook niet meer', () => {
  V.show({ k: 'a' }); V.closeSheet(); beeld(); beeld();
  assert.equal(stand().open, false); mock.timers.tick(340); assert.deepEqual(stand(), DICHT);
});

test('een antwoord dat pas komt als het venster al dicht is: opnieuw tekenen doet dan niets', () => {
  V.show({ k: 'a' }); beeld(); beeld(); V.closeSheet(); mock.timers.tick(340);
  assert.doesNotThrow(() => { V.drawTop(); V.keepTop() }); assert.deepEqual(stand(), DICHT);
});

test('na het sluiten blijft er niets van het scherm in de pagina, ook niet als je het meteen weer opent', () => {
  V.show({ k: 'a' }); beeld(); beeld(); assert.match(el('#panel').innerHTML, /<p>a/);
  V.closeSheet(); assert.match(el('#panel').innerHTML, /<p>a/, 'nog in beeld terwijl het wegglijdt'); mock.timers.tick(340); assert.equal(el('#panel').innerHTML, '');
  V.show({ k: 'a' }); beeld(); beeld(); assert.match(el('#panel').innerHTML, /<p>a/);
  V.closeSheet(); mock.timers.tick(100); V.show({ k: 'b' }); mock.timers.tick(1000); assert.match(el('#panel').innerHTML, /<p>b/);
});

test('twee keer sluiten telt één keer', () => {
  let n = 0; V.onSheetClose(() => n++);
  V.show({ k: 'a' }); beeld(); beeld(); V.closeSheet(); V.closeSheet(); mock.timers.tick(340); V.closeSheet();
  assert.equal(n, 1);
});

test('een klein venster over een pagina wegvegen: de waas is de volgende keer weer helemaal donker', () => {
  registerSheet('pagina', () => V.openSheet('<p>pagina</p>', { kaal: true }));
  V.show({ k: 'pagina' }); beeld(); beeld(); V.show({ k: 'b', over: true }); beeld(); beeld();
  Object.assign(el('.scrim').style, { opacity: '0.32', transition: 'opacity 200ms ease-out' });   // zo laat het vegen hem achter (core/sheet-veeg.js)
  Object.assign(el('#panel'), { cloneNode: () => document.createElement(), after() {}, replaceChildren() {} });
  V.sluit(); assert.equal(V.topS().k, 'pagina', 'de pagina eronder blijft'); assert.deepEqual([el('.scrim').style.opacity, el('.scrim').style.transition], ['', '']);
});

test('een laag boven alles (losse zegel): gaat het venster eronder intussen dicht, dan werkt de pagina daarna weer', () => {
  V.show({ k: 'a' }); beeld(); beeld(); V.bovenlaag(true, 'zegel');
  assert.equal(el('#sheet').inert, true); V.closeSheet(); mock.timers.tick(340);
  assert.equal(stand().pagina, false, 'zolang de laag er is, blijft alles eronder uit');
  V.bovenlaag(false, 'zegel'); assert.deepEqual(stand(), DICHT); assert.equal(el('#sheet').inert, false);
});

test('de inlogpoort komt over een losse zegel boven een venster: die gaan dicht, en na het inloggen werkt de pagina weer', () => {
  let zegel = 0; V.show({ k: 'a' }); beeld(); beeld();
  V.bovenlaag(true, 'zegel', () => { zegel++; V.bovenlaag(false, 'zegel') });
  V.sluitLagen(); V.closeSheet(); V.bovenlaag(true, 'poort'); mock.timers.tick(340);
  assert.equal(zegel, 1); assert.deepEqual([stand().pagina, stand().balk], [false, false], 'achter de poort is alles uit');
  V.sluitLagen(); assert.equal(stand().pagina, false, 'de poort zelf blijft');
  V.bovenlaag(false, 'poort'); assert.deepEqual(stand(), DICHT);
});

test('een venster met de tabbalk erbij: de balk blijft werken, ook na de losse zegel', () => {
  V.show({ k: 'a', tabs: true }); beeld(); beeld(); assert.deepEqual(stand(), { ...OPEN, balk: true });
  V.bovenlaag(true, 'zegel'); assert.equal(stand().balk, false); V.bovenlaag(false, 'zegel'); assert.deepEqual(stand(), { ...OPEN, balk: true });
});

test('een scherm dat niet getekend kan worden: een melding, en wat er stond blijft staan', t => {
  t.mock.method(console, 'error', () => {});
  registerSheet('kapot', () => { throw new Error('raar gegeven') });
  V.show({ k: 'kapot' }); beeld(); beeld();
  assert.deepEqual(stand(), DICHT); assert.ok(el('#toast').textContent, 'je ziet dat er iets misging');
  V.show({ k: 'a' }); beeld(); beeld(); V.show({ k: 'kapot' });
  assert.equal(V.stackSize(), 1); assert.equal(V.topS().k, 'a'); assert.deepEqual(stand(), OPEN);
  V.closeSheet(); mock.timers.tick(340); assert.deepEqual(stand(), DICHT);
});

test('misgaan nadat het venster al getekend is: het blijft gewoon open', t => {
  t.mock.method(console, 'error', () => {});
  registerSheet('half', () => { V.openSheet('<p>half</p>'); throw new Error('bij het koppelen') });
  V.show({ k: 'half' }); beeld(); beeld();
  assert.deepEqual(stand(), OPEN); assert.equal(V.stackSize(), 1);
});

test('terug naar een scherm dat niet meer getekend kan worden: het venster gaat dicht', t => {
  t.mock.method(console, 'error', () => {}); let stuk = false;
  registerSheet('soms', () => { if (stuk) throw new Error('nu wel'); V.openSheet('<p>soms</p>') });
  V.show({ k: 'soms' }); beeld(); beeld(); V.show({ k: 'a' }); stuk = true;
  V.back(); mock.timers.tick(340); assert.deepEqual(stand(), DICHT);
});

test('met VoiceOver of een toetsenbord sta je na het sluiten weer waar je begon, ook als het scherm intussen opnieuw getekend werd onder een eigen laag', () => {
  const maak = naam => ({ naam, tagName: 'BUTTON', id: naam, attributes: [], isConnected: true, matches: s => s.startsWith('button'), closest: () => null, blur() { document.activeElement = document.body }, focus() { document.activeElement = this } });
  const kaart = maak('kaart'), inLaag = maak('laag'), op = [kaart, inLaag]; Object.assign(document.body, { blur() {}, contains: k => op.includes(k), querySelectorAll: () => op.filter(k => k.isConnected) });
  for (const laag of [false, true]) {
    kaart.focus(); V.show({ k: 'a' }); beeld(); beeld(); document.activeElement = document.body;
    if (laag) { V.bovenlaag(true, 'snelraten'); inLaag.focus(); V.keepTop(); V.bovenlaag(false, 'snelraten'); inLaag.isConnected = false; document.activeElement = document.body }
    V.closeSheet(); mock.timers.tick(340); beeld(); beeld(); assert.equal(document.activeElement.naam, 'kaart', laag ? 'met een laag' : 'zonder laag');
  }
});

test('een knop die even uitgaat omdat er iets loopt: je gaat niet naar de titel. Is hij echt weg, dan wel', () => {
  const maak = (naam, uit) => ({ naam, disabled: uit, tagName: 'BUTTON', id: naam, attributes: [], isConnected: true, matches: s => s.startsWith('button'), blur() {}, focus() { if (!this.disabled) document.activeElement = this } });
  const p = el('#panel'), was = { ...p }, titel = { ...maak('titel'), tagName: 'H3', textContent: 'Titel' }; V.show({ k: 'a' }); beeld(); beeld();
  for (const [nieuw, wil] of [[[maak('opslaan', true)], undefined], [[], 'titel'], [[maak('opslaan')], 'opslaan']]) {
    const knop = maak('opslaan'); Object.assign(p, { __kbHtml: null, contains: k => k === knop || nieuw.includes(k), querySelector: s => (s.includes('h3') ? titel : null), querySelectorAll: () => nieuw });
    document.activeElement = knop; Object.defineProperty(p, 'innerHTML', { configurable: true, get: () => '', set() { knop.isConnected = false; document.activeElement = document.body } });
    V.keepTop(); assert.equal(document.activeElement.naam, wil);
  }
  delete p.innerHTML; Object.assign(p, was); document.activeElement = document.body;
});
