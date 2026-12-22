// Zoeken in je eigen films (core/eigenzoeken.js): meteen en offline, precies eerst, ook zonder spaties, eigen films erbij.
// Sinds deel C3 (11 december) zonder films.json; films van TMDB zoekt features/zoeken/titels.js via de server.
import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
const { store } = await import('../src/core/store/index.js');
await store.init();
const { search } = await import('../src/core/eigenzoeken.js');
const film = (id, t, extra = {}) => store.films.put({ key: (extra.custom ? 'c' : 'm') + id, id, t, custom: false, rating: null, watch: false, logs: [], ...extra });
await film(1, 'Pulp Fiction'); await film(2, 'Fight Club'); await film(3, 'Club Zero'); await film(4, 'The Fighter');
await film(9, 'Mijn eigen rookfilm', { custom: true });

test('leeg zoekwoord: niets', () => { assert.deepEqual(search(''), []); assert.deepEqual(search('  '), []) });

test('precies eerst, dan "begint met", dan de rest', () => {
  assert.deepEqual(search('club').map(f => f.t), ['Club Zero', 'Fight Club']);
  assert.deepEqual(search('fight club').map(f => f.t), ['Fight Club']);
  assert.equal(search('fight')[0].t, 'Fight Club');
});

test('ook zonder spaties en zonder hoofdletters of accenten', () => {
  assert.equal(search('pulpfiction')[0].id, 1);
  assert.equal(search('PÚLP')[0].id, 1);
});

test('eigen films (custom) doen gewoon mee', () => {
  assert.deepEqual(search('rookfilm'), [{ id: 9, t: 'Mijn eigen rookfilm', custom: true }]);
});

test('niets gevonden: lege lijst', () => assert.deepEqual(search('bestaat niet'), []));

test('een nieuwe titel wordt meteen gevonden, de oude niet meer', async () => {
  await film(5, 'Oude naam'); assert.equal(search('oude naam')[0].id, 5);
  await film(5, 'Nieuwe naam');
  assert.deepEqual(search('oude naam'), []);
  assert.equal(search('nieuwe naam')[0].id, 5);
});
