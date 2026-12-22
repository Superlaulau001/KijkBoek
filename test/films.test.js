// Kijkbeurten op volgorde en het 'huidige' cijfer (core/films.js), plus kleine hulpjes uit core/format.js.
import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size } };

const { keyOf, byDate, latest, lastDate, recompute } = await import('../src/core/films.js');
const { iso, toDate, pad, cap, mean, daysAgo } = await import('../src/core/format.js');

test('keyOf: sleutel per film', () => {
  assert.equal(keyOf(550), 'm550');
  assert.equal(keyOf('c-1'), 'mc-1');
});

test('byDate: op kijkdatum, bij dezelfde datum op moment van invoeren; zonder datum eerst', () => {
  const logs = [{ d: '2024-05-01', at: 2 }, { d: '2024-05-01', at: 1 }, { d: '', at: 9 }, { d: '2023-01-01', at: 5 }];
  assert.deepEqual([...logs].sort(byDate).map(l => l.d + '/' + l.at), ['/9', '2023-01-01/5', '2024-05-01/1', '2024-05-01/2']);
});

test('latest en recompute: het cijfer van de laatste kijkbeurt telt', () => {
  const d = { logs: [{ d: '2024-06-01', r: 90, at: 2 }, { d: '2023-01-01', r: 40, at: 5 }], rating: 10 };
  assert.equal(latest(d).r, 90);
  recompute(d); assert.equal(d.rating, 90);
  d.logs.push({ d: '2025-01-01', r: null, at: 6 });
  recompute(d); assert.equal(d.rating, null, 'laatste kijkbeurt zonder cijfer: geen cijfer');
  const leeg = { logs: [], rating: 80 };
  assert.equal(latest(leeg), null);
  recompute(leeg); assert.equal(leeg.rating, null);
});

test('lastDate: laatste kijkdatum, anders de datum van de laatste wijziging, anders leeg', () => {
  assert.equal(lastDate({ logs: [{ d: '2024-01-01' }, { d: '2024-03-01' }] }), '2024-03-01');
  assert.equal(lastDate({ logs: [], upd: new Date(2024, 1, 3, 12).getTime() }), '2024-02-03');
  assert.equal(lastDate({ logs: [] }), '');
  assert.equal(lastDate({ logs: [{ d: null, at: 1 }] }), '', 'een kijkbeurt zonder datum: geen null (sorteren op datum liep daarop vast)');
});

test('format: iso/toDate heen en terug (lokale tijd), pad, cap, mean, daysAgo', () => {
  assert.equal(iso(new Date(2024, 0, 5)), '2024-01-05');
  assert.equal(iso(toDate('2024-12-31')), '2024-12-31');
  assert.equal(iso(toDate('2024')), '2024-01-01', 'alleen een jaar: 1 januari');
  assert.equal(pad(7), '07'); assert.equal(pad(12), '12');
  assert.equal(cap('film'), 'Film'); assert.equal(cap(''), '');
  assert.equal(mean([]), 0); assert.equal(mean([2, 4, 9]), 5);
  assert.equal(daysAgo(Date.now()), 0); assert.equal(daysAgo(Date.now() - 3 * 864e5 - 1000), 3);
});
