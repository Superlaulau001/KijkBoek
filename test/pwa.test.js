// De service worker en het manifest van de website (tools/pwa-plugin.js, src/pwa). Hoe ze in een echte browser werken: tools/rooktest/website.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { appPaden, versieVan, hostRegels } from '../tools/pwa-plugin.js';

const lees = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('de service worker kent de adressen van alle schermen, en niets anders', () => {
  assert.deepEqual(appPaden(), ['', 'film', 'gesprek', 'groep', 'index.html', 'instellingen', 'jaar', 'kijklijst', 'lijst', 'logboek', 'maker-van-de-week', 'ontdek', 'persoon', 'profiel', 'quiz', 'vellen', 'vrienden', 'zoeken']);
  for (const gewoon of ['privacy', 'privacy.html', 'voorwaarden', 'spelregels', 'contact']) assert.ok(!appPaden().includes(gewoon), gewoon + ' is een gewone pagina');
});

test('de naam van de versie verandert als er iets verandert, ook als dat alleen de beveiligingsregels zijn', () => {
  const b = { 'assets/a.js': { type: 'chunk', code: 'a' }, 'assets/b.css': { source: 'b' } }, namen = Object.keys(b), v = versieVan(namen, b);
  assert.match(v, /^kijkboek-[\d.]+-[0-9a-f]{8}$/); assert.equal(versieVan(namen, b), v, 'zelfde inhoud: zelfde naam');
  assert.notEqual(versieVan(namen, { ...b, 'assets/a.js': { type: 'chunk', code: 'x' } }), v);
  assert.notEqual(versieVan(namen, b, hostRegels().replace("connect-src 'self'", "connect-src 'self' https://nieuw.example")), v, 'anders houdt een browser de oude regels, en mag hij niet bij het nieuwe adres');
});

test('manifest: begint op /, en staat niet vast op rechtop (een tablet houd je ook liggend)', () => {
  const m = JSON.parse(lees('src/pwa/manifest.template.json')); assert.equal(m.start_url, '/'); assert.equal(m.scope, '/'); assert.equal(m.display, 'standalone'); assert.equal(m.orientation, undefined);
});

test('alles in index.html begint met / : ook op /film/550 vindt de browser de bestanden', () => {
  for (const [, pad] of lees('index.html').matchAll(/(?:href|src)="([^"]*)"/g)) assert.ok(pad.startsWith('/') || pad.startsWith('data:'), pad.slice(0, 60));
});

/** De echte service worker, met een nagemaakte bak (put leest de hele poster, zoals de echte) en een nagemaakt internet. */
function werker() {
  const bak = new Map(Array.from({ length: 64 }, (_, i) => ['al-' + i, new Response('al')])), op = {}, s = { net: null, vol: false, aantal: () => bak.size };
  const c = { match: async u => bak.get(u)?.clone(), keys: async () => [...bak.keys()], delete: async k => bak.delete(k),
    put: async (u, r) => { const b = await r.arrayBuffer(); if (s.vol) throw new DOMException('Quota exceeded', 'QuotaExceededError'); bak.set(u, new Response(b)) } };
  const self = { addEventListener: (n, f) => { op[n] = f }, skipWaiting() {} }, code = lees('src/pwa/sw.template.js').replace('__VERSIE__', '"v"').replace('__BESTANDEN__', '[]').replace('__PADEN__', '[]')
    .replace('__POSTERBAKKEN__', lees('src/core/posterbakken.js').replace(/^export /gm, ''));
  vm.runInNewContext(code, { self, caches: { open: async () => c, keys: async () => [], delete: async () => true }, fetch: async () => s.net(), location: { origin: 'https://app.test' }, URL, Response, Date, Math, console, Promise });
  s.poster = async n => { let uit; op.fetch({ request: { url: `https://image.tmdb.org/t/p/w154/${n}.jpg`, method: 'GET' }, respondWith: p => { uit = p } }); return (await uit).blob().then(b => b.size, () => 'afgebroken') };
  return s;
}
const half = () => new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array(10)); setTimeout(() => c.error(new TypeError('network error')), 2) } })), rust = () => new Promise(r => setTimeout(r, 20));
test('posters op de website: valt de verbinding weg terwijl er een binnenkomt, dan blijft staan wat al bewaard was', async () => {
  const s = werker(); s.net = half; for (let i = 0; i < 5; i++) assert.equal(await s.poster('half' + i), 'afgebroken');
  await rust(); assert.equal(s.aantal(), 64); s.net = () => new Response(new Uint8Array(7)); assert.equal(await s.poster('goed'), 7); await rust(); assert.equal(s.aantal(), 65);
});
test('posters op de website: is de opslag echt vol, dan gaat de oudste helft weg, en zie je de nieuwe poster gewoon', async () => {
  const s = werker(); s.net = () => new Response(new Uint8Array(7)); s.vol = true; assert.equal(await s.poster('past-niet'), 7); await rust(); assert.equal(s.aantal(), 32);
});
