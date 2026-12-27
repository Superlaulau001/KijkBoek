// De website bij Cloudflare (docs/plan-website.md, stap 4): de instellingen, de regels voor de host en de pagina 'Fillem komt eraan'.
// Hoe de gebouwde website zich daarmee gedraagt: tools/rooktest/website.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { hostRegels } from '../tools/pwa-plugin.js';
import { cors } from '../supabase/functions/tmdb/functie.js';

const lees = (p, soort = 'utf8') => readFileSync(new URL('../' + p, import.meta.url), soort);
const jsonc = p => JSON.parse(lees(p).replace(/("(?:[^"\\]|\\.)*")|\/\/.*$/gm, '$1'));
const PAGINA = 'website/komt-eraan/pagina/';

test('de testversie, de pagina van nu en die van de lancering: elk hun eigen plek, en geen extra adressen', () => {
  const testversie = jsonc('wrangler.jsonc'), straks = jsonc('website/komt-eraan/wrangler.jsonc'), live = jsonc('website/live/wrangler.jsonc');
  assert.equal(testversie.name, 'fillem-test'); assert.equal(testversie.assets.directory, './dist');
  assert.equal(straks.name, 'fillem'); assert.equal(straks.assets.directory, './pagina');
  assert.deepEqual([testversie, straks].map(s => s.routes), [[{ pattern: 'test.fillem.nl', custom_domain: true }], [{ pattern: 'fillem.nl', custom_domain: true }]]);
  // de lancering vervangt 'Fillem komt eraan' op dezelfde plek, met de gebouwde app (het pad geldt vanaf de map van dat bestand)
  assert.deepEqual([live.name, live.routes], [straks.name, straks.routes]); assert.equal(new URL(live.assets.directory, 'file:///website/live/').pathname, '/dist');
  assert.match(JSON.parse(lees('package.json')).scripts['website:live'], /RELEASE=website/, 'zonder voorbeelden en testknoppen');
  for (const s of [testversie, straks, live]) { assert.equal(s.workers_dev, false, 'workers.dev heeft geen slot'); assert.equal(s.preview_urls, false, 'proefversies ook niet'); assert.equal(s.main, undefined, 'er draait geen code'); assert.equal(s.assets.not_found_handling, 'single-page-application') }
});

test('de functie tmdb laat beide adressen toe', () => {
  for (const p of ['wrangler.jsonc', 'website/komt-eraan/wrangler.jsonc']) for (const { pattern } of jsonc(p).routes) assert.equal(cors('https://' + pattern)['Access-Control-Allow-Origin'], 'https://' + pattern);
});

test('regels voor de host: dezelfde beveiliging als in de app, en niet in een kader van een ander', () => {
  const r = hostRegels(), csp = r.match(/Content-Security-Policy: (.*)/)[1];
  assert.ok(csp.endsWith("; frame-ancestors 'self'")); assert.ok(csp.includes("script-src 'self'") && !/unsafe-eval|script-src[^;]*unsafe-inline/.test(csp)); assert.ok(!csp.includes('ozdkidllkamoddzpiedu'), 'niet het testproject');
  for (const regel of r.split('\n')) assert.ok(regel.length < 2000, 'Cloudflare slaat langere regels over');
  assert.match(r, /\/\*\n(?: {2}.*\n)*? {2}Cache-Control: .*no-transform/, 'Cloudflare mag niets aan een pagina toevoegen');
  assert.match(r, /\/assets\/\*\n {2}! Cache-Control\n {2}Cache-Control: (?!.*no-transform)/, 'de grote bestanden worden wel ingepakt');
});

test('pagina\'s zonder script erin: dat laten de beveiligingsregels niet toe', () => {
  for (const p of ['public/privacy.html', 'public/voorwaarden.html', 'public/spelregels.html']) assert.doesNotMatch(lees(p), /<script(?![^>]*src=)|\son[a-z]+="/, p);
  assert.doesNotMatch(lees(PAGINA + 'index.html'), /<script|<style|\sstyle=|\son[a-z]+="/);
});

test("'Fillem komt eraan' laadt niets van een ander, en alles wat hij laadt bestaat", () => {
  const html = lees(PAGINA + 'index.html'), css = lees(PAGINA + 'stijl.css'), er = readdirSync(new URL('../' + PAGINA, import.meta.url));
  const laadt = [...html.matchAll(/(?:src|href)="([^"]*)"/g), ...css.matchAll(/url\(([^)]*)\)/g)].map(m => m[1]).filter(u => !u.startsWith('mailto:') && u !== 'https://fillem.nl/');
  assert.ok(laadt.length >= 4); for (const u of laadt) assert.ok(u.startsWith('/') && er.includes(u.slice(1)), u);
  assert.match(html, /<!--email_off--><a href="mailto:hallo@fillem\.nl">hallo@fillem\.nl<\/a><!--\/email_off-->/);
});

test("'Fillem komt eraan' gebruikt het icoon, het lettertype en de kleuren van de app", () => {
  assert.ok(lees(PAGINA + 'icoon.png', null).equals(lees('public/icons/icon-192.png', null)), 'kopieer public/icons/icon-192.png');
  for (const f of ['bronserif.woff2', 'hanken.woff2']) assert.ok(lees(PAGINA + f, null).equals(lees('public/fonts/' + f, null)), 'kopieer public/fonts/' + f);
  const tokens = lees('src/styles/tokens.css');
  for (const [, naam, kleur] of lees(PAGINA + 'stijl.css').matchAll(/(--kleur-[a-z-]+): (#[0-9A-F]{6})/g)) assert.match(tokens, new RegExp(`${naam}: ${kleur};`, 'i'), naam);
});
