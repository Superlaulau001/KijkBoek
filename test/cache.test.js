// core/cache.js: bij een volle opslag gaan alleen de oudste TMDB-caches (kb-t-…) weg, nooit andere sleutels.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// nep-localStorage met een grens (zoals Safari: ±5 MB), hier in tekens
function nepOpslag(grens) {
  const m = new Map(), grootte = () => [...m].reduce((s, [k, v]) => s + k.length + v.length, 0);
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem(k, v) { const oud = m.get(k); m.set(k, String(v)); if (grootte() > grens) { if (oud == null) m.delete(k); else m.set(k, oud); const e = new Error('vol'); e.name = 'QuotaExceededError'; throw e } },
    removeItem: k => { m.delete(k) },
    key: i => [...m.keys()][i] ?? null,
    get length() { return m.size }
  };
}

let cache;
beforeEach(async () => {
  globalThis.localStorage = nepOpslag(400);
  cache = await import('../src/core/cache.js');
});

test('opslag vol: de oudste TMDB-caches gaan weg en het bewaren lukt alsnog', () => {
  const { cacheSet, cacheGet } = cache;
  assert.ok(cacheSet('kb-instellingen', { taal: 'nl' }));
  for (let i = 0; i < 4; i++) assert.ok(cacheSet('kb-t-lijst' + i, { at: 1000 + i, l: 'x'.repeat(50) }));
  assert.ok(cacheSet('kb-t-nieuw', { at: 5000, l: 'y'.repeat(120) }), 'bewaren lukt na ruimte maken');
  assert.equal(cacheGet('kb-t-lijst0'), null, 'oudste weg');
  assert.equal(cacheGet('kb-t-lijst1'), null);
  assert.ok(cacheGet('kb-t-lijst3'), 'nieuwere blijven');
  assert.deepEqual(cacheGet('kb-instellingen'), { taal: 'nl' }, 'instellingen blijven altijd staan');
});

test('zonder TMDB-caches om weg te halen: gewoon false, niets anders weg', () => {
  const { cacheSet, cacheGet } = cache;
  assert.ok(cacheSet('kb-instellingen', { taal: 'en' }));
  assert.equal(cacheSet('kb-groot', 'z'.repeat(500)), false);
  assert.deepEqual(cacheGet('kb-instellingen'), { taal: 'en' });
});
