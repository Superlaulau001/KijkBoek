// De losse zegel op Start: de tekst eronder, en je cijfer en kijklijst veranderen (features/start/zegel-logic.js).
import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size } };
const melding = { textContent: '', classList: { add() {}, remove() {}, toggle() {}, contains: () => false } };   // elk element, ook #toast
Object.defineProperty(navigator, 'vibrate', { value: () => true, configurable: true });
globalThis.document ??= { querySelector: () => melding, querySelectorAll: () => [], addEventListener() {}, visibilityState: 'visible' };

const { setSetting } = await import('../src/core/settings.js'); setSetting('taal', 'nl');
const { addTexts } = await import('../src/core/i18n/index.js');
for (const f of ['start', 'film']) for (const l of ['nl', 'en']) addTexts(l, (await import(`../src/features/${f}/${l}.json`, { with: { type: 'json' } })).default, f);
const { store } = await import('../src/core/store/index.js');
const { META } = await import('../src/core/tmdb/meta.js');
const { docOf } = await import('../src/core/films.js');
const { eersteZin, regelVan, geefCijfer, wisselKijklijst, vergeetEerder } = await import('../src/features/start/zegel-logic.js'), { maakSterren } = await import('../src/features/start/zegel-sterren.js');
await store.init();

let nr = 1000;
/** Een nieuwe film, met eventueel al een record. */
async function film(rec) { const id = ++nr; META.set(id, { id, t: 'Film ' + id, y: 1990, p: '/a.jpg' }); if (rec) await store.films.put({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: null, watch: false, logs: [], ...rec }); return id }
const kern = id => { const d = docOf(id); return d && { r: d.rating, watch: d.watch, watchAt: d.watchAt, logs: d.logs.map(l => [l.d, l.r, l.rev]) } };

test('de eerste zin: niet afgebroken op een afkorting, en een heel korte krijgt de volgende erbij', () => {
  assert.equal(eersteZin('Een oude man zet elke avond het licht aan voor een vos. Daarna is niets meer hetzelfde.', 'nl'), 'Een oude man zet elke avond het licht aan voor een vos.');
  assert.equal(eersteZin('In het dorp van dr. Jansen gebeurt nooit iets. Tot nu.', 'nl'), 'In het dorp van dr. Jansen gebeurt nooit iets.');
  assert.equal(eersteZin('After the war Mr. Smith walks home. He is late.', 'en'), 'After the war Mr. Smith walks home.');
  assert.equal(eersteZin('Parijs, 1962. Een meisje wacht op de trein. Die komt niet.', 'nl'), 'Parijs, 1962. Een meisje wacht op de trein.');
  assert.equal(eersteZin('Wie heeft het gedaan?\n\nNiemand weet het zeker.', 'nl'), 'Wie heeft het gedaan? Niemand weet het zeker.');
  assert.equal(eersteZin('  Zonder punt aan het eind  ', 'nl'), 'Zonder punt aan het eind');
  assert.equal(eersteZin('', 'nl'), ''); assert.equal(eersteZin(undefined, 'nl'), '');
});

test('de regel eronder: soort, maker en duur, en wat ontbreekt valt weg', () => {
  const m = { g: ['Drama', 'Crime'], dir: [[1, 'Aino Laine', null]], rt: 96 };
  assert.equal(regelVan(m), 'Drama van Aino Laine, 1 uur en 36 minuten');
  assert.equal(regelVan({ ...m, g: ['TV Movie', 'Crime'] }), 'Misdaadfilm van Aino Laine, 1 uur en 36 minuten');
  assert.equal(regelVan({ ...m, rt: 0 }), 'Drama van Aino Laine');
  assert.equal(regelVan({ ...m, dir: [] }), 'Drama, 1 uur en 36 minuten');
  assert.equal(regelVan({ ...m, g: [] }), 'Van Aino Laine, 1 uur en 36 minuten');
  assert.equal(regelVan({ ...m, dir: [[1, 'A'], [2, 'B']] }), 'Drama van A en B, 1 uur en 36 minuten');
  assert.equal(regelVan({ id: 5, t: 'Nog niets bekend' }), ''); assert.equal(regelVan(undefined), '');
});

test('pijltjes op de sterren onder een zegel: een halve ster, maar met Alt, Ctrl of Cmd zijn ze van de browser', () => {
  const luister = {}, gekozen = []; let tegen = 0;
  const rij = { style: { setProperty() {} }, classList: { toggle() {}, add() {}, remove() {} }, querySelector: () => null, querySelectorAll: () => [], setAttribute() {}, addEventListener: (s, f) => { luister[s] = f } };
  const zet = maakSterren(rij, { kies: r => gekozen.push(r), bijVegen() {} }), toets = (key, extra) => luister.keydown({ key, preventDefault() { tegen++ }, ...extra });
  zet(60); for (const k of ['altKey', 'ctrlKey', 'metaKey']) toets('ArrowLeft', { [k]: true }); assert.deepEqual([gekozen, tegen], [[], 0]);
  toets('ArrowLeft'); toets('ArrowUp'); assert.deepEqual([gekozen, tegen], [[50, 70], 2]);
});

test('een nieuw cijfer is een kijkbeurt zonder datum, en de film gaat van je kijklijst', async () => {
  const id = await film({ watch: true, watchAt: 5 });
  assert.equal(await geefCijfer(id, 80, true), 'nieuw');
  assert.deepEqual(kern(id), { r: 80, watch: false, watchAt: undefined, logs: [['', 80, '']] });
  const l = docOf(id).logs[0]; assert.ok(l.id && Date.now() - l.at < 5000);
});

test('hetzelfde cijfer nog eens aantikken haalt het weg, en zet de film terug op je kijklijst als hij daar stond', async () => {
  const id = await film({ watch: true, watchAt: 5 });
  await geefCijfer(id, 80, true); assert.equal(await geefCijfer(id, 80, true), 'weg');
  assert.deepEqual(kern(id), { r: null, watch: true, watchAt: 5, logs: [] });
  const nieuw = await film(); await geefCijfer(nieuw, 60, true); await geefCijfer(nieuw, 60, true);
  assert.equal(docOf(nieuw), undefined, 'stond nergens: er blijft geen record over');
  const zelf = await film({ watch: true, watchAt: 5 }); await geefCijfer(zelf, 60, true); await wisselKijklijst(zelf); await wisselKijklijst(zelf); await geefCijfer(zelf, 60, true);
  assert.equal(docOf(zelf), undefined, 'intussen zelf van de kijklijst gehaald: hij komt niet terug');
});

test('vegen naar hetzelfde cijfer haalt niets weg', async () => {
  const id = await film(); await geefCijfer(id, 80, true);
  assert.equal(await geefCijfer(id, 80, false), ''); assert.equal(docOf(id).rating, 80);
});

test('een bestaand cijfer wijzigen: datum, review en de andere kijkbeurten blijven staan', async () => {
  const id = await film({ rating: 60, logs: [{ d: '2024-01-01', r: 40, rev: 'Eerst', at: 1 }, { d: '2025-01-01', r: 60, rev: 'Toen', at: 2 }] });
  assert.equal(await geefCijfer(id, 90, true), 'gewijzigd');
  assert.deepEqual(kern(id).logs, [['2024-01-01', 40, 'Eerst'], ['2025-01-01', 90, 'Toen']]); assert.equal(docOf(id).rating, 90);
  assert.equal(await geefCijfer(id, 90, true), '', 'nog eens aantikken gooit geen kijkbeurt met datum of review weg');
  assert.equal(docOf(id).logs.length, 2);
  for (const l of [{ d: '2025-01-01', rev: '' }, { d: '', rev: 'Mooi' }]) { const een = await film({ rating: 60, logs: [{ r: 60, at: 1, ...l }] }); assert.equal(await geefCijfer(een, 60, true), ''); assert.equal(docOf(een).logs.length, 1) }
});

test('gezien zonder cijfer: het cijfer komt erbij, en weer weg blijft de film gezien', async () => {
  const id = await film({ logs: [{ d: '', r: null, rev: '', at: 1 }] });
  assert.equal(await geefCijfer(id, 70, true), 'gewijzigd'); assert.equal(docOf(id).logs.length, 1);
  assert.equal(await geefCijfer(id, 70, true), 'weg'); assert.deepEqual(kern(id).logs, [['', null, '']]);
});

test('mislukt bewaren: alles staat weer zoals het was, ook in het geheugen', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });   // de melding gaat na een paar tellen vanzelf weg: daar niet op wachten
  const oud = IDBObjectStore.prototype.put;
  const op = await film({ watch: true, watchAt: 5 }), met = await film({ rating: 60, logs: [{ d: '2025-01-01', r: 60, rev: 'Toen', at: 2 }] }), zonder = await film();
  const voor = [op, met, zonder].map(kern), direct = [];
  let echt = 0;   // de echte opslag, die vol zit: de store zet het geheugen dan zelf terug
  IDBObjectStore.prototype.put = () => { echt++; throw new DOMException('vol', 'QuotaExceededError') };
  try {
    assert.equal(await geefCijfer(op, 80, true, w => direct.push(w, docOf(op).rating)), null);
    assert.equal(await geefCijfer(met, 90, true), null); assert.equal(await geefCijfer(zonder, 80, true), null); assert.equal(await wisselKijklijst(op), null);
    assert.deepEqual([op, met, zonder].map(kern), voor); assert.deepEqual(direct, ['nieuw', 80], 'de nieuwe stand stond er wel meteen'); assert.ok(echt > 3); assert.equal(melding.textContent, 'Opslaan is niet gelukt. Probeer het opnieuw.');
  } finally { IDBObjectStore.prototype.put = oud; t.mock.timers.reset() }
  assert.equal(await geefCijfer(op, 80, true), 'nieuw', 'daarna lukt het gewoon'); assert.equal(docOf(op).logs.length, 1);
  assert.equal(await geefCijfer(op, 80, true), 'weg'); assert.equal(docOf(op).watchAt, 5);
});

test('snel achter elkaar tikken: nooit twee kijkbeurten, de laatste tik telt', async () => {
  const id = await film();
  await Promise.all([geefCijfer(id, 60, true), geefCijfer(id, 70, true), wisselKijklijst(id), geefCijfer(id, 80, true)]);
  assert.deepEqual(kern(id).logs, [['', 80, '']]); assert.equal(docOf(id).watch, true);
});

test('de losse zegel pak je overal op de poster vast, en net erboven, maar niet ernaast of eronder', async () => {
  const { opGreep } = await import('../src/features/start/zegel-veeg.js'), vak = { left: 70, right: 320, top: 100, bottom: 500, height: 400 };
  for (const y of [80, 100, 300, 500]) assert.equal(opGreep(195, y, vak), true, 'y = ' + y);
  for (const [x, y] of [[195, 70], [195, 510], [60, 300], [330, 300]]) assert.equal(opGreep(x, y, vak), false, `${x}, ${y}`);
});

test('na uitloggen weet de zegel niets meer van de vorige gebruiker', async () => {
  const id = await film({ watch: true, watchAt: 111 }); await geefCijfer(id, 80, true);
  vergeetEerder();   // uitgelogd; de volgende heeft toevallig een kijkbeurt van dezelfde film met hetzelfde cijfer
  await geefCijfer(id, 80, true); assert.equal(kern(id)?.watch ?? false, false, 'niet op zijn kijklijst');
});
