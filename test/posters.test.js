// Postercache in de iOS-app (core/posters.js): bewaren in de juiste bak, één keer ophalen, tweede poging bij een
// CORS-fout, oude bakken opruimen en het geheugen begrenzen. Cache API en fetch zijn hier nagebootst.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { posterCacheAan, posterUrl, posterSrc, ruimOp } from '../src/core/posters.js';
import { BAK, bakVan, houdBakken } from '../src/core/posterbakken.js';
import { IMG } from '../src/core/tmdb/images.js';

const bakken = new Map();
globalThis.caches = {
  async open(n) {
    if (!bakken.has(n)) bakken.set(n, new Map());
    const b = bakken.get(n);
    return {
      match: async u => (b.has(u) ? b.get(u).clone() : undefined),
      put: async (u, r) => { b.set(u, r) },
      keys: async () => [...b.keys()].map(url => ({ url })),
      delete: async r => b.delete(typeof r === 'string' ? r : r.url)
    };
  },
  keys: async () => [...bakken.keys()],
  delete: async n => bakken.delete(n)
};
globalThis.MutationObserver ??= class {};

let net = [];                       // alle fetch-aanroepen: [url, cache]
let gedrag = () => 'ok';            // per aanroep: 'ok' | 'cors' (alleen bij cache 'default') | 'offline' | 404
globalThis.fetch = async (url, opt = {}) => {
  net.push([url, opt.cache]);
  const g = gedrag(url, opt);
  if (g === 'offline' || (g === 'cors' && opt.cache !== 'reload')) throw new TypeError('Failed to fetch');
  if (g === 404) return new Response('weg', { status: 404 });
  return new Response(new Blob(['poster ' + url], { type: 'image/jpeg' }));
};
const tick = () => new Promise(r => setTimeout(r, 0));
const inBak = (naam, k) => !!bakken.get(naam)?.has(IMG + k);

test('postercache: alleen in de iOS-app', () => {
  delete globalThis.Capacitor;
  assert.equal(posterCacheAan(), false, 'web: uit (daar doet de service worker het)');
  globalThis.Capacitor = { isNativePlatform: () => true };
  assert.equal(posterCacheAan(), true);
});

test('postercache: eerste keer ophalen en bewaren, daarna uit het geheugen; tegelijk maar één keer', async () => {
  net = []; gedrag = () => 'ok';
  const k = 'w154/een.jpg';
  const [a, b] = await Promise.all([posterUrl(k), posterUrl(k)]);
  assert.match(a, /^blob:/); assert.equal(a, b);
  assert.equal(net.length, 1, 'twee posters tegelijk: één aanvraag');
  await tick();
  assert.ok(inBak(houdBakken(Date.now())[0], k), 'bewaard in de huidige bak');
  assert.equal(await posterUrl(k), a); assert.equal(posterSrc(k), a);
  assert.equal(net.length, 1, 'tweede keer geen aanvraag');
});

test('postercache: uit de vorige bak zonder internet', async () => {
  net = []; gedrag = () => 'offline';
  const k = 'w342/oud.jpg';
  (await caches.open(bakVan(Date.now() - BAK))).put(IMG + k, new Response(new Blob(['x'])));
  assert.match(await posterUrl(k), /^blob:/);
  assert.equal(net.length, 0);
});

test('postercache: CORS-fout door een oude kopie, dan een tweede poging vers', async () => {
  net = []; gedrag = () => 'cors';
  const k = 'w154/cors.jpg';
  assert.match(await posterUrl(k), /^blob:/);
  assert.deepEqual(net.map(n => n[1]), ['default', 'reload']);
});

test('postercache: offline en niet bewaard, of niet bij TMDB: null (dan het gewone adres)', async () => {
  net = []; gedrag = () => 'offline';
  assert.equal(await posterUrl('w154/nergens.jpg'), null);
  gedrag = () => 404;
  assert.equal(await posterUrl('w154/bestaat-niet.jpg'), null);
  await tick();
  assert.ok(!inBak(houdBakken(Date.now())[0], 'w154/bestaat-niet.jpg'), 'een fout wordt niet bewaard');
});

test('postercache: opruimen houdt alleen de huidige en de vorige bak', async () => {
  const nu = Date.now(), oud = bakVan(nu - 2 * BAK), heel = bakVan(nu - 5 * BAK);
  await caches.open(oud); await caches.open(heel); await caches.open('kijkboek-v1-iets-anders');
  await ruimOp(nu);
  const over = await caches.keys();
  assert.ok(!over.includes(oud) && !over.includes(heel));
  assert.ok(over.includes('kijkboek-v1-iets-anders'), 'andere caches blijven staan');
  for (const b of houdBakken(nu)) if (bakken.has(b)) assert.ok(over.includes(b));
});

test('postercache: hooguit 300 blob-URLs in het geheugen, de oudste gaan eruit', async () => {
  gedrag = () => 'ok';
  const eerste = 'w92/veel-0.jpg';
  await posterUrl(eerste);
  for (let i = 1; i <= 300; i++) await posterUrl(`w92/veel-${i}.jpg`);
  assert.equal(posterSrc(eerste), '', 'oudste vergeten (en vrijgegeven)');
  assert.match(posterSrc('w92/veel-300.jpg'), /^blob:/);
});
