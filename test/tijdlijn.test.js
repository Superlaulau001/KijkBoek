// De tijdlijn op het filmscherm: volgorde van de kijkbeurten en wat het maatje zegt.
import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size } };
const { opVolgorde, zinVan } = await import('../src/features/film/tijdlijn.js');

test('nieuwste kijkbeurt bovenaan, met de plek in het record; zonder datum onderaan', () => {
  assert.deepEqual(opVolgorde([{ d: '2025-03-03' }, { d: '' }, { d: '2026-12-19' }, { d: '2025-03-03', at: 5 }]).map(x => x.i), [2, 3, 0, 1]);
});

test('het maatje: hoger, lager, net bewaard, vijf sterren of niets', () => {
  const a = { d: '2025-01-01', r: 76 }, b = r => ({ d: '2026-01-01', r });
  assert.deepEqual(zinVan([a, b(84)]), { soort: 'hoger', n: 2, verschil: 8 });
  assert.deepEqual(zinVan([a, b(64)], true), { soort: 'lager', n: 2, verschil: 12 });
  assert.equal(zinVan([a, b(76)], true).soort, 'net');
  assert.equal(zinVan([b(100)]).soort, 'vijf');
  assert.equal(zinVan([a, b(null)]), null);
  assert.equal(zinVan([]), null);
});
