// Samenvoegen als twee tabbladen (of een tabblad en je telefoon) dezelfde film, lijst of voorkeur veranderden: core/store/drieweg.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filmDrieweg, filmGelijk, lijstDrieweg, waardeDrieweg } from '../src/core/store/drieweg.js';

const log = (id, r, o = {}) => ({ id, d: '2026-12-01', r, rev: '', at: 1, ...o });
const film = (o = {}) => ({ key: 'm1', id: 1, t: 'Film', custom: false, rating: null, watch: false, logs: [], ...o });
const kopie = o => JSON.parse(JSON.stringify(o));
/** Alle drie de standen bevriezen: samenvoegen mag niets ter plekke veranderen. */
const vast = o => { if (o && typeof o === 'object') { Object.freeze(o); Object.values(o).forEach(vast) } return o };
const samen = (was, mijn, hun) => filmDrieweg(vast(was), vast(mijn), vast(hun));

test('jij zet hem op je kijklijst, daar kreeg hij een ander cijfer: allebei blijven', () => {
  const was = film({ rating: 40, logs: [log('a', 40)] });
  const r = samen(was, { ...kopie(was), watch: true, watchAt: 9 }, { ...kopie(was), rating: 90, logs: [log('a', 90)] });
  assert.deepEqual([r.rating, r.logs[0].r, r.watch, r.watchAt], [90, 90, true, 9]);
});

test('jij schrijft een review, daar veranderde het cijfer van dezelfde kijkbeurt: allebei in één kijkbeurt', () => {
  const was = film({ rating: 40, logs: [log('a', 40)] });
  const r = samen(was, { ...kopie(was), logs: [log('a', 40, { rev: 'Mooi' })] }, { ...kopie(was), rating: 90, logs: [log('a', 90)] });
  assert.deepEqual(r.logs, [log('a', 90, { rev: 'Mooi' })]);
  assert.equal(r.rating, 90);
});

test('allebei een kijkbeurt erbij: allebei blijven, en het cijfer is dat van de laatste', () => {
  const was = film();
  const r = samen(was, { ...film(), rating: 60, logs: [log('a', 60, { d: '2026-12-03' })] }, { ...film(), rating: 80, logs: [log('b', 80, { d: '2026-12-05' })] });
  assert.deepEqual(r.logs.map(l => l.id).sort(), ['a', 'b']);
  assert.equal(r.rating, 80);
});

test('allebei hetzelfde veranderd: jouw wijziging telt (die is de laatste)', () => {
  const was = film({ rating: 40, logs: [log('a', 40)] });
  const r = samen(was, { ...kopie(was), rating: 70, logs: [log('a', 70)] }, { ...kopie(was), rating: 90, logs: [log('a', 90)] });
  assert.deepEqual([r.rating, r.logs[0].r], [70, 70]);
});

test('een kijkbeurt die jij weghaalde of die daar wegging, blijft weg; de rest blijft staan', () => {
  const was = film({ rating: 80, logs: [log('a', 40), log('b', 60, { d: '2026-12-02' }), log('c', 80, { d: '2026-12-03' })] });
  const mijn = { ...kopie(was), logs: was.logs.slice(1).map(kopie) }, hun = { ...kopie(was), rating: 60, logs: was.logs.slice(0, 2).map(kopie) };
  const r = samen(was, mijn, hun);
  assert.deepEqual(r.logs.map(l => l.id), ['b']);
  assert.equal(r.rating, 60, 'cijfer van de kijkbeurt die over is');
});

test('daar weggehaald terwijl jij die kijkbeurt aanpaste: hij komt terug met jouw wijziging', () => {
  const was = film({ rating: 40, logs: [log('a', 40)] });
  const r = samen(was, { ...kopie(was), logs: [log('a', 40, { rev: 'Mijn review' })] }, film({ watch: true }));
  assert.equal(r.logs[0].rev, 'Mijn review');
  assert.equal(r.watch, true, 'wat daar veranderde blijft ook');
});

test('film daar weggehaald: niets veranderd = blijft weg, wel iets veranderd = alleen dat komt terug', () => {
  const was = film({ rating: 40, logs: [log('a', 40)] });
  assert.equal(samen(was, { ...kopie(was), t: 'Andere titel', upd: 99 }, null), null, 'titel en tijdstip veranderen vanzelf');
  const r = samen(was, { ...kopie(was), fav: 5 }, null);
  assert.deepEqual([r.fav, r.rating, r.logs, r.key, r.id, r.t], [5, null, [], 'm1', 1, 'Film']);
});

test('een eigen film die terugkomt, houdt alles wat zegt welke film het is', () => {
  const was = film({ custom: true, jaar: 1999 });
  const r = samen(was, { ...kopie(was), fav: 5 }, null);
  assert.deepEqual([r.custom, r.jaar, r.t, r.fav], [true, 1999, 'Film', 5]);
});

test('kijklijst en het moment daarvan horen bij elkaar', () => {
  const was = film({ watch: true, watchAt: 5, fav: 1 });
  const r = samen(was, { ...kopie(was), watch: false, watchAt: undefined }, { ...kopie(was), fav: 2 });
  assert.deepEqual([r.watch, r.watchAt, r.fav], [false, undefined, 2]);
  assert.ok(!('watchAt' in r), 'geen leeg veld in het record');
});

test('een film die hier nieuw is en daar al bestond: samen, zonder dat er iets wegvalt', () => {
  const r = samen(null, film({ watch: true, watchAt: 3 }), film({ rating: 80, logs: [log('b', 80)], fav: 7 }));
  assert.deepEqual([r.watch, r.rating, r.logs.length, r.fav], [true, 80, 1, 7]);
});

test('een cijfer zonder kijkbeurt (oude gegevens) blijft staan als er aan de kijkbeurten niets verandert', () => {
  const was = film({ rating: 80 });
  assert.equal(samen(was, { ...kopie(was), watch: true }, { ...kopie(was), fav: 3 }).rating, 80);
});

test('velden die deze versie niet kent, blijven bestaan', () => {
  const was = film({ nieuwVeld: 'a' });
  const r = samen(was, { ...kopie(was), watch: true }, { ...kopie(was), nieuwVeld: 'b', nogEen: 1 });
  assert.deepEqual([r.nieuwVeld, r.nogEen, r.watch], ['b', 1, true]);
});

test('filmGelijk: volgorde van kijkbeurten, titel, tijdstip en lege velden tellen niet', () => {
  const a = film({ logs: [log('a', 40), log('b', 60)], upd: 1 }), b = film({ logs: [log('b', 60), log('a', 40)], upd: 2, t: 'Anders', watch: undefined, fav: null });
  assert.ok(filmGelijk(a, b));
  assert.ok(!filmGelijk(a, { ...b, watch: true }));
  assert.ok(!filmGelijk(a, { ...b, logs: [log('a', 40)] }));
});

// ---------- lijsten ----------
const it = id => ({ id, t: 'F' + id, at: id });
const lijst = (ids, o = {}) => ({ id: 'L', name: 'Lijst', items: ids.map(it), at: 1, upd: 1, ...o });
const ids = l => l.items.map(x => x.id);

test('lijst: allebei een film erbij (bovenaan), allebei blijven', () => {
  const r = lijstDrieweg(vast(lijst([1, 2])), vast(lijst([3, 1, 2])), vast(lijst([4, 1, 2])));
  assert.deepEqual(ids(r).slice().sort(), [1, 2, 3, 4]);
  assert.deepEqual(ids(r).slice(2), [1, 2], 'de nieuwe staan bovenaan');
});

test('lijst: hier een film eraf, daar een andere eraf en een erbij', () => {
  const r = lijstDrieweg(lijst([1, 2, 3]), lijst([2, 3]), lijst([1, 2, 5]));
  assert.deepEqual(ids(r), [2, 5]);
});

test('lijst: hier een andere naam, daar een film erbij', () => {
  const r = lijstDrieweg(lijst([1]), lijst([1], { name: 'Nieuw' }), lijst([2, 1]));
  assert.deepEqual([r.name, ids(r)], ['Nieuw', [2, 1]]);
});

test('lijst: jouw volgorde blijft, en een titel die daar bijgewerkt is ook', () => {
  const hun = lijst([1, 2, 3]); hun.items[0].t = 'Vers van TMDB';
  const r = lijstDrieweg(lijst([1, 2, 3]), lijst([3, 1, 2]), hun);
  assert.deepEqual([ids(r), r.items[1].t], [[3, 1, 2], 'Vers van TMDB']);
});

test('lijst: daar versleept en hier een film erbij, eraf of een andere naam: de volgorde van daar blijft', () => {
  const was = lijst([1, 2, 3, 4]), hun = lijst([4, 2, 1, 3], { volg: 'eigen' }), nu = mijn => { const r = lijstDrieweg(was, mijn, hun); return [ids(r), r.volg] };
  assert.deepEqual(nu(lijst([9, 1, 2, 3, 4])), [[9, 4, 2, 1, 3], 'eigen']); assert.deepEqual(nu(lijst([1, 3, 4])), [[4, 1, 3], 'eigen']);
  assert.deepEqual(nu(lijst([1, 2, 3, 4], { name: 'Nieuw' })), [[4, 2, 1, 3], 'eigen']); assert.deepEqual(nu(lijst([3, 2, 1, 4], { volg: 'eigen' })), [[3, 2, 1, 4], 'eigen'], 'allebei versleept: jouw volgorde');
  assert.deepEqual(ids(lijstDrieweg(was, lijst([9, 1, 2, 3, 4]), lijst([8, 4, 3, 2, 1, 7]))), [8, 9, 4, 3, 2, 1, 7], 'ook als er daar films bij kwamen');
});

test('lijst daar weggehaald: niets veranderd = weg, wel iets veranderd = hij komt heel terug', () => {
  assert.equal(lijstDrieweg(lijst([1]), lijst([1], { upd: 9 }), null), null);
  assert.deepEqual(ids(lijstDrieweg(lijst([1, 2]), lijst([3, 1, 2]), null)), [3, 1, 2]);
  assert.deepEqual(ids(lijstDrieweg(null, lijst([1]), null)), [1], 'nieuwe lijst');
});

// ---------- voorkeuren ----------
test('voorkeur: makers en diensten van allebei, en wat je weghaalde blijft weg', () => {
  assert.deepEqual(waardeDrieweg([8, 9], [8, 9, 337], [9]), [9, 337]);
  const p = id => ({ id, at: 1 });
  assert.deepEqual(waardeDrieweg([p(1)], [p(1), p(2)], [p(1), p(3)]).map(x => x.id).sort(), [1, 2, 3]);
  assert.deepEqual(waardeDrieweg([p(1), p(2)], [p(2)], [p(1), p(2)]).map(x => x.id), [2]);
});

test('voorkeur: niets te vergelijken, dan telt wat jij koos', () => {
  const mijn = [1];
  assert.equal(waardeDrieweg(undefined, mijn, undefined), mijn, 'eerste keer');
  assert.equal(waardeDrieweg([1, 2], mijn, [1, 2]), mijn, 'daar niets veranderd: precies jouw rij');
  assert.equal(waardeDrieweg('a', 'b', 'c'), 'b', 'één keuze: de laatste telt');
  assert.deepEqual(waardeDrieweg(undefined, [1], [2]).slice().sort(), [1, 2], 'voor het eerst in twee tabbladen');
});
