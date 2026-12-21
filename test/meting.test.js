// Opstartmeting: het rekenwerk (core/meting/reken.js) en het meten zelf (core/meting/index.js), met een nepklok.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { binnen, toeschrijven, haperStat, samenvatten } from '../src/core/meting/reken.js';

test('binnen: hoeveel van een stuk tijd in andere stukken valt, overlap één keer', () => {
  assert.equal(binnen(0, 100, [[10, 30], [20, 40], [90, 150]]), 40);   // 10–40 en 90–100
  assert.equal(binnen(50, 60, [[10, 30]]), 0);
});

test('toeschrijven: overlap per naam; wat tegelijk liep, telt bij gemeten één keer', () => {
  const stukken = [[0, 50, 'a'], [40, 120, 'b'], [60, 80, 'c'], [300, 400, 'd']];
  const w = toeschrijven(30, 130, stukken);
  assert.deepEqual(w.namen, [['b', 80], ['a', 20], ['c', 20]]);
  assert.equal(w.gemeten, 90);   // 30–120
  assert.deepEqual(toeschrijven(130, 290, stukken), { namen: [], gemeten: 0 });
  assert.equal(toeschrijven(0, 500, stukken, 2).namen.length, 2);
});

test('haperStat: aantal, boven 100 en 250 ms, langste en totaal', () => {
  assert.deepEqual(haperStat([[0, 60], [100, 120], [300, 300]]), { n: 3, b100: 2, b250: 1, max: 300, totaal: 480 });
  assert.deepEqual(haperStat([]), { n: 0, b100: 0, b250: 0, max: 0, totaal: 0 });
});

test('samenvatten: haperingen vóór en na het openingsscherm, werk en wachten per naam', () => {
  const r = {
    punten: new Map([['intro weg', ['intro weg', 2000.4, 1]], ['modules', ['modules', 99.6, 1]], ['groet', ['groet', 2600, 1]]]),
    per: new Map([
      ['werk:tab zoek', { soort: 'werk', naam: 'tab zoek', totaal: 290.4, keer: 1, max: 290.4, eerste: 290.4, begin: 3010 }],
      ['werk:maatje', { soort: 'werk', naam: 'maatje', totaal: 30, keer: 60, max: 1.5, eerste: 0.5, begin: 2600 }],
      ['wacht:token', { soort: 'wacht', naam: 'token', totaal: 800, keer: 2, max: 600, eerste: 600, begin: 2100 }]
    ]),
    stukken: [[3010, 3300.4, 'tab zoek'], [3100, 3200, 'tmdb verwerken']],
    haperingen: [[500, 200], [2500, 80], [3000, 400]],
    bezet: [[600, 650], [3050, 3250]],
    acties: [[2900.2, 'tik', 'tab:browse', 12.4, 3, 140.6]],
    tel: { posters: 4 }, achtergrond: false
  };
  const s = samenvatten(r, { versie: '1.0', stand: { films: 3 }, duur: 30000.2, at: 5 });
  assert.deepEqual(s.punten, [['modules', 100, 1], ['intro weg', 2000, 1], ['groet', 2600, 1]]);
  assert.deepEqual(s.haper.opening, { n: 1, b100: 1, b250: 0, max: 200, totaal: 200 });
  assert.deepEqual(s.haper.daarna, { n: 2, b100: 1, b250: 1, max: 400, totaal: 480 });
  // [begin, duur, gemeten werk, namen, app bezet]: de hapering van 2500 was niet de app zelf
  assert.deepEqual(s.haper.ergste, [[500, 200, 0, [], 50], [2500, 80, 0, [], 0], [3000, 400, 290, [['tab zoek', 290], ['tmdb verwerken', 100]], 200]]);
  assert.deepEqual(s.bezet, { opening: { n: 1, b100: 0, b250: 0, max: 50, totaal: 50 }, daarna: { n: 1, b100: 1, b250: 0, max: 200, totaal: 200 } });
  assert.deepEqual(s.werk, [['tab zoek', 290, 1, 290], ['maatje', 30, 60, 2]]);
  assert.deepEqual(s.wacht, [['token', 2100, 600, 2, 600]]);
  assert.deepEqual(s.acties, [[2900, 'tik', 'tab:browse', 12, 3, 141]]);
  assert.deepEqual([s.versie, s.duur, s.at, s.loopt, s.achtergrond, s.tel, s.stand], ['1.0', 30000, 5, false, false, { posters: 4 }, { films: 3 }]);
});

// Nepomgeving voor core/meting/index.js: klok, beelden (requestAnimationFrame), luisteraars, localStorage, zichtbaarheid.
const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
let klok = 0, zicht = null;
const beelden = [], luister = [];
Object.defineProperty(globalThis, 'performance', { value: { now: () => klok }, configurable: true, writable: true });
globalThis.requestAnimationFrame = fn => beelden.push(fn);
globalThis.addEventListener = (type, fn, opt) => luister.push({ type, fn, capture: !!opt?.capture });
globalThis.document = { visibilityState: 'visible', addEventListener: (type, fn) => { if (type === 'visibilitychange') zicht = fn } };
const beeld = ms => { klok = ms; beelden.splice(0).forEach(f => f()) };
const stuur = (type, capture, ev) => luister.filter(l => l.type === type && l.capture === capture).forEach(l => l.fn(ev));

test('meten staat uit: alles doet niets', async () => {
  const { flags } = await import('../src/flags.js');
  const m = await import('../src/core/meting/index.js');
  flags.meten = false;
  m.punt('x'); m.tel('y'); m.werk('z')(); m.startMeting();
  assert.deepEqual(m.metingen(), []);
  assert.equal(beelden.length, 0);
  flags.meten = true;
});

test('meten: momenten, werk, haperingen en een tik; bewaard als de app naar de achtergrond gaat', async () => {
  const m = await import('../src/core/meting/index.js');
  const { VERSION } = await import('../src/app.config.js');
  // de hartslag (setInterval) zelf besturen
  let hartslag = null;
  const echt = [globalThis.setInterval, globalThis.clearInterval];
  globalThis.setInterval = fn => { hartslag = fn; return 1 };
  globalThis.clearInterval = () => { hartslag = null };
  klok = 10; m.punt('modules');
  m.startMeting({ standVan: () => ({ films: 3 }) });
  beeld(16); beeld(33);
  klok = 36; hartslag();                            // op tijd
  klok = 40; const klaar = m.werk('tab zoek'); klok = 240; klaar();
  klok = 245; hartslag();                           // 189 ms te laat: de app was bezet van 56 tot 245
  beeld(250);                                       // 217 ms na het vorige beeld: een hapering
  klok = 260; m.punt('eerste scherm'); m.punt('eerste scherm');
  m.tel('posters', 2); m.tel('posters');
  beeld(290);
  const doel = { closest: () => ({ dataset: { tab: 'browse' } }) };
  klok = 305; stuur('pointerup', true, { timeStamp: 300, target: doel });
  klok = 320; stuur('click', true, { timeStamp: 301, target: doel });
  klok = 330; stuur('click', false, { timeStamp: 301, target: doel });
  beeld(335);
  await new Promise(r => setTimeout(r, 5));         // het beeld na de tik
  assert.equal(m.metingen()[0].loopt, true);
  klok = 400; document.visibilityState = 'hidden'; zicht();
  assert.equal(m.metingKlaar(), true);
  const [s, ...rest] = m.metingen();
  assert.equal(rest.length, 0);
  assert.deepEqual([s.versie, s.loopt, s.achtergrond, s.duur, s.stand], [VERSION, false, true, 400, { films: 3 }]);
  assert.deepEqual(s.punten, [['modules', 10, 1], ['eerste scherm', 260, 2]]);
  assert.deepEqual(s.haper.opening, { n: 1, b100: 1, b250: 0, max: 217, totaal: 217 });
  assert.deepEqual(s.haper.ergste, [[33, 217, 200, [['tab zoek', 200]], 189]]);
  assert.deepEqual(s.bezet.opening, { n: 1, b100: 1, b250: 0, max: 189, totaal: 189 });
  assert.equal(hartslag, null);                     // hartslag gestopt
  assert.deepEqual(s.werk, [['tab zoek', 200, 1, 200]]);
  assert.deepEqual(s.tel, { posters: 3 });
  assert.deepEqual(s.acties, [[300, 'tik', 'tab:browse', 20, 10, 35]]);
  // daarna meet hij niets meer
  m.punt('later'); m.tel('posters'); m.werk('later')();
  assert.deepEqual(m.metingen(), [s]);
  [globalThis.setInterval, globalThis.clearInterval] = echt;
});
