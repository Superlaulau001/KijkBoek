// De service worker en het manifest van de website (tools/pwa-plugin.js, src/pwa). Hoe ze in een echte browser werken: tools/rooktest/website.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
