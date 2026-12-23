// Kijkbeurten bewaren vanaf het filmscherm: aanpassen raakt alleen de kijkbeurt die je aanpast, en er gaat niets verloren.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size } };
globalThis.document = { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], documentElement: { lang: 'nl', dataset: {}, style: {} } };
const { store, REVIEW_MAX } = await import('../src/core/store/index.js');
const { filmState, openInvoer, sluitInvoer, automatisch, bewaar, deleteLog, revMax, REV_TYP } = await import('../src/features/film/logic.js');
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

test('een lange review uit een import kun je gewoon aanpassen; een nieuwe houdt 1.000 tekens aan', () => {
  assert.equal(revMax({ rev: '' }), REV_TYP); assert.equal(revMax({ rev: 'a'.repeat(REV_TYP) }), REV_TYP);
  const c = { rev: 'a'.repeat(1400) }; assert.equal(revMax(c), REVIEW_MAX, 'anders doet typen niets, en haalt een woord vervangen alleen het oude woord weg');
  c.rev = 'kort'; assert.equal(revMax(c), REVIEW_MAX, 'blijft zo zolang de film openstaat');
});
