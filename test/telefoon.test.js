// Op een telefoon de app en niet de website (core/telefoon.js): welk toestel een telefoon is, wanneer het aan staat, en nooit in de iOS-app.
// Hoe het scherm eruitziet en dat de website er echt niet onder opstart: tools/rooktest/telefoon.mjs.
import { mem } from './hulp/browser.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

let geladen = 0; globalThis.location = { href: 'https://fillem.nl/', reload: () => { geladen++ } };
const { flags } = await import('../src/flags.js'); flags.accounts = true;
const { alleenApp, opAlleenApp, telefoon, toonAlleenApp } = await import('../src/core/telefoon.js'), { zetClientVoorTest } = await import('../src/core/auth/supabase.js');

const SAFARI = wat => `Mozilla/5.0 (${wat}) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 `, CHROME = wat => `Mozilla/5.0 (${wat}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 `;
const IPHONE = SAFARI('iPhone; CPU iPhone OS 18_7 like Mac OS X') + 'Mobile/15E148 Safari/604.1', IPAD = SAFARI('iPad; CPU OS 18_7 like Mac OS X') + 'Mobile/15E148 Safari/604.1';
const MAC = SAFARI('Macintosh; Intel Mac OS X 10_15_7') + 'Safari/605.1.15', LINUX = CHROME('X11; Linux x86_64') + 'Safari/537.36';
const ANDROID = CHROME('Linux; Android 10; K') + 'Mobile Safari/537.36', TABLET = CHROME('Linux; Android 10; K') + 'Safari/537.36';
/** Een nagemaakt toestel: wat de browser over zichzelf zegt, het scherm, hoe scherp dat is, en of je met je vinger tikt. */
const toestel = (userAgent, [width, height] = [402, 874], devicePixelRatio = 3, vinger = true, erbij = {}) => ({
  navigator: { userAgent }, screen: { width, height }, devicePixelRatio, matchMedia: v => ({ matches: vinger && v === '(pointer: coarse)' }), location: { protocol: 'https:', search: '' }, ...erbij
});
const LINK = 'https://apps.apple.com/nl/app/id1';

test('een telefoon herken je, ook als hij om de desktopsite vraagt', () => {
  for (const [wat, g, soort] of [
    ['iPhone', toestel(IPHONE), 'iphone'], ['iPhone SE', toestel(IPHONE, [375, 667], 2), 'iphone'], ['iPhone met de desktopsite', toestel(MAC), 'iphone'], ['en in een privévenster', toestel(MAC, [414, 896]), 'iphone'],
    ['Android', toestel(ANDROID, [412, 915], 2.625), 'anders'], ['Android met de desktopsite', toestel(LINUX, [412, 915], 2.625), 'anders'], ['en op zijn kant', toestel(LINUX, [915, 412], 2.625), 'anders']
  ]) assert.equal(telefoon(g), soort, wat);
});

test('een tablet en een laptop zijn nooit een telefoon, hoe smal het venster ook is. Bij twijfel ook niet', () => {
  for (const [wat, g] of [
    ['iPad', toestel(MAC, [820, 1180], 2)], ['iPad, smal privévenster: Safari geeft dan een verzonnen schermmaat door', toestel(MAC, [414, 896], 2)], ['iPad met de mobiele website', toestel(IPAD, [744, 1133], 2)],
    ['Android-tablet', toestel(TABLET, [800, 1280], 2)], ['Android-tablet met de desktopsite', toestel(LINUX, [800, 1280], 2)], ['kleine Android-tablet', toestel(LINUX, [600, 960], 2)],
    ['Mac', toestel(MAC, [1440, 900], 2, false)], ['Mac, ver ingezoomd', toestel(MAC, [1440, 900], 6, false)], ['laptop met een aanraakscherm, alles groot', toestel(CHROME('Windows NT 10.0; Win64; x64') + 'Safari/537.36', [911, 512], 1.5)],
    ['Chromebook', toestel(CHROME('X11; CrOS x86_64 14541.0.0') + 'Safari/537.36', [911, 512], 1.5)], ['oudere iPhone met de desktopsite: niet te onderscheiden van een iPad', toestel(MAC, [414, 896], 2)], ['onbekend', {}]
  ]) assert.equal(telefoon(g), '', wat);
});

test('het gaat pas aan als de link naar de App Store er is, en de vlag kan het uitzetten', () => {
  const iphone = toestel(IPHONE), laptop = toestel(MAC, [1440, 900], 2, false);
  assert.deepEqual([alleenApp({ g: iphone, store: '', dev: false }), alleenApp({ g: iphone, store: LINK, dev: false }), alleenApp({ g: laptop, store: LINK, dev: false })], ['', 'iphone', '']);
  flags.telefoonApp = false; try { assert.equal(alleenApp({ g: iphone, store: LINK, dev: false }), '') } finally { flags.telefoonApp = true }
});

test('nooit in de iOS-app: ook niet als die zichzelf niet als app herkent', () => {
  const app = { Capacitor: { isNativePlatform: () => true } }, adres = { location: { protocol: 'capacitor:', search: '' } };
  for (const erbij of [app, adres, { ...app, ...adres }]) assert.equal(alleenApp({ g: toestel(IPHONE, undefined, 3, true, erbij), store: LINK, dev: false }), '');
});

test('op de testserver zie je op je telefoon gewoon de website, en het scherm alleen met ?telefoon. Online doet ?telefoon niets', () => {
  const met = search => toestel(IPHONE, undefined, 3, true, { location: { protocol: 'http:', search } }), dev = search => alleenApp({ g: met(search), store: LINK, dev: true });
  assert.deepEqual([dev(''), dev('?telefoon'), dev('?telefoon=anders'), alleenApp({ g: met('?telefoon'), store: '', dev: true })], ['', 'iphone', 'anders', 'iphone']);
  assert.equal(alleenApp({ g: toestel(MAC, [1440, 900], 2, false, { location: { protocol: 'https:', search: '?telefoon' } }), store: LINK, dev: false }), '');
});

let server = [], getekend = [];
zetClientVoorTest({ from: () => ({ select: async () => (server ? { data: server, error: null } : { data: null, error: { message: 'offline' } }) }) });
opAlleenApp(soort => { getekend.push(soort) });
beforeEach(() => { geladen = 0; getekend = []; server = []; mem.clear() });
const rij = aan => ({ naam: 'telefoonApp', aan, waarde: null });

test('het scherm staat er meteen. Staat de vlag op afstand uit, dan laadt de website alsnog, één keer', async () => {
  for (const [wat, rijen, keer] of [['niets op afstand', [], 0], ['aan', [rij(true)], 0], ['geen internet', null, 0], ['uit', [rij(false)], 1]]) {
    geladen = 0; server = rijen; await toonAlleenApp('iphone'); assert.equal(geladen, keer, wat);
  }
  assert.deepEqual(getekend, Array(4).fill('iphone'));
});

test('kan dit toestel niet onthouden dat de vlag uit staat, dan blijft de knop staan: anders bleef hij eeuwig herladen', async () => {
  const zet = localStorage.setItem; localStorage.setItem = () => { throw new Error('vol') };
  try { server = [rij(false)]; await toonAlleenApp('anders'); assert.deepEqual([geladen, getekend], [0, ['anders']]) } finally { localStorage.setItem = zet }
});
