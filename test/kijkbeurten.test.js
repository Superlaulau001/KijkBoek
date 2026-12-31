// Kijkbeurten bewaren vanaf het filmscherm: aanpassen raakt alleen de kijkbeurt die je aanpast, en er gaat niets verloren.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size } };
globalThis.document = { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], documentElement: { lang: 'nl', dataset: {}, style: {} } };
const { store, REVIEW_MAX } = await import('../src/core/store/index.js');
const { filmState, openInvoer, sluitInvoer, automatisch, bewaar, deleteLog, revMax, REV_TYP } = await import('../src/features/film/logic.js');
const { kijkbeurtenHtml } = await import('../src/features/film/kijkbeurten.js');
const logs = () => store.films.get('m7').logs.map(l => [l.d, l.r, l.rev]);

before(async () => {
  await store.init();
  await store.films.put({ key: 'm7', id: 7, t: 'Proef', custom: true, rating: 80, watch: false, logs: [{ d: '2024-01-01', r: 60, rev: 'oud', at: 1 }, { d: '', r: null, rev: '', at: 2 }, { d: '2026-01-01', r: 80, rev: 'nieuw', at: 3 }] });
});

test('de laatste kijkbeurt een vroegere datum geven raakt de andere niet, ook niet als je daarna verder typt', async () => {
  const c = filmState(7), l = c.d.logs.find(x => x.rev === 'nieuw'); assert.equal(c.invoer, null);
  openInvoer(c, l); assert.ok(automatisch(c));
  c.date = '2023-05-05'; await bewaar(c); c.rev = 'nieuw en langer'; await bewaar(c);
  assert.deepEqual(logs().sort(), [['', null, ''], ['2023-05-05', 80, 'nieuw en langer'], ['2024-01-01', 60, 'oud']]);
  assert.equal(store.films.get('m7').rating, 60);   // het cijfer van de film is dat van de laatste kijkbeurt
});

test('een kijkbeurt zonder cijfer of datum aanpassen verzint er geen', async () => {
  const c = filmState(7); openInvoer(c, c.d.logs.find(x => !x.d)); assert.equal(c.rt, null);
  c.rev = 'ooit gezien'; await bewaar(c);
  assert.ok(logs().some(l => l[0] === '' && l[1] === null && l[2] === 'ooit gezien'));
});

test('nieuwe kijkbeurt: pas bewaard bij bewaar(), en verwijderen haalt alleen die weg', async () => {
  const c = filmState(7); openInvoer(c); c.rt = 90; c.rev = 'weer'; assert.equal(automatisch(c), false); assert.equal(logs().length, 3);
  assert.ok(await bewaar(c)); sluitInvoer(c); assert.equal(logs().length, 4);
  await deleteLog(c, c.d.logs.findIndex(l => l.rev === 'weer')); assert.deepEqual(logs().map(l => l[2]).sort(), ['nieuw en langer', 'ooit gezien', 'oud']);
});

test('een eigen film die je nog niet zag: op je kijklijst staat er nog niets; anders staat de invoer open, met Annuleren', async () => {
  const eigen = (id, watch) => store.films.put({ key: 'm' + id, id, t: 'Eigen ' + id, custom: true, rating: null, watch, logs: [] }), html = c => kijkbeurtenHtml(c, () => {});
  await eigen(1766000000001, true); const c = filmState(1766000000001); assert.equal(c.invoer, null); assert.equal(html(c), '', 'ook geen kopje');
  await eigen(1766000000002, false); const d = filmState(1766000000002); assert.equal(d.invoer, 'nieuw'); assert.match(html(d), /data-act="save"[\s\S]*data-act="kbDicht"/);
  sluitInvoer(d); assert.equal(html(d), '');
});

// Keuring 29 december 2026, nummer 79: hij schoof onder 'Toon alle', met het vak waarin je bezig was
test('zes keer gezien, en je zet de laatste ver terug: het vak waarin je bezig bent blijft staan, en die kijkbeurt daarna ook', async () => {
  const dag = i => ({ d: `2026-0${i}-01`, r: 60, rev: 'keer ' + i, at: i });
  await store.films.put({ key: 'm70', id: 70, t: 'Vaak gezien', custom: true, rating: 60, watch: false, logs: [1, 2, 3, 4, 5, 6].map(dag) });
  const c = filmState(70), html = () => kijkbeurtenHtml(c, () => {}), hoeveel = () => html().split('<li>').length - 1;
  assert.equal(hoeveel(), 4); assert.match(html(), /data-act="kbAlle"/);
  openInvoer(c, c.d.logs.find(l => l.rev === 'keer 6')); assert.equal(hoeveel(), 4); c.date = '2020-05-05'; assert.ok(await bewaar(c));
  assert.match(html(), /class="finvoer"/, 'het invulvak staat er nog'); assert.equal(hoeveel(), 6);
  sluitInvoer(c); assert.match(html(), /keer 6/, 'en na Klaar zie je waar hij gebleven is');
});

test('een lange review uit een import kun je gewoon aanpassen; een nieuwe houdt 1.000 tekens aan', () => {
  assert.equal(revMax({ rev: '' }), REV_TYP); assert.equal(revMax({ rev: 'a'.repeat(REV_TYP) }), REV_TYP);
  const c = { rev: 'a'.repeat(1400) }; assert.equal(revMax(c), REVIEW_MAX, 'anders doet typen niets, en haalt een woord vervangen alleen het oude woord weg');
  c.rev = 'kort'; assert.equal(revMax(c), REVIEW_MAX, 'blijft zo zolang de film openstaat');
});
