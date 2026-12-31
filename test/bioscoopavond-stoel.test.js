// Op je stoel in de bioscoopzaal (features/bioscoopavond/zaal/actions.js, een proef op de testserver): je internet valt weg vlak voor de film, en de spatiebalk.
// De echte pagina, knoppen en klok. Alleen de tekening van de zaal (WebGL) en de <video> zijn nep. In Chrome doet tools/rooktest/zaal.mjs hetzelfde met de echte film.
import './hulp/browser.js';
import { registerHooks } from 'node:module';
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Film } from './hulp/nepfilm.js';

registerHooks({ load: (url, ctx, next) => (url.endsWith('/zaal/zaal.js')
  ? { format: 'module', shortCircuit: true, source: 'export const maakZaal = () => ({ laad: async () => {}, stoelKlaar: async () => {}, zetTekst() {} })' } : next(url, ctx)) });

/* ---------- de pagina: elk element met een id, zoals het in de html staat ---------- */
const opPagina = {}, venster = {}, els = new Map(), rust = () => new Promise(r => setImmediate(r));
class El extends EventTarget {
  dataset = {}; hidden = false; textContent = ''; innerHTML = ''; style = { setProperty() {} }; klassen = new Set();
  classList = { add: k => this.klassen.add(k), remove: k => this.klassen.delete(k), contains: k => this.klassen.has(k), toggle: (k, aan) => (aan ? this.klassen.add(k) : this.klassen.delete(k)) };
  constructor(tag, rest) { super(); this.tag = tag; this.act = /data-act="(\w+)"/.exec(rest)?.[1]; this.kanFocus = tag === 'button' || /tabindex=/.test(rest) }
  setAttribute() {}
  focus() { if (this.kanFocus) document.activeElement = this }   // net als in de browser: op een gewoon vak zonder tabindex gebeurt er niets
  closest(wat) { return wat.split(', ').includes(this.tag) ? this : null }
}
/** De film: zonder internet meldt hij een fout, en speelt hij al, dan doet play() niets meer. Zo doet de browser het ook. */
class Echt extends Film {
  textTracks = Object.assign([], { addEventListener() {} }); net = true; error = null; readyState = 0;
  constructor() {
    super(); let src = '';
    Object.defineProperty(this, 'src', { get: () => src, set: v => { src = v; this.error = null; this.paused = true; this.readyState = 0; this.currentTime = 0; if (v) queueMicrotask(() => this.kom()) } });
  }
  kom() { if (this.net) { this.readyState = 4; this.meld('loadedmetadata'); if (!this.paused) this.meld('playing') } else { this.error = { code: 2 }; this.paused = true; this.meld('error') } }
  play() { const stond = this.paused, p = super.play(); if (stond && this.readyState > 2) queueMicrotask(() => this.meld('playing')); return p }
}
const film = new Echt(), el = id => els.get(id);
Object.assign(globalThis, { window: globalThis, ManagedMediaSource: class {}, addEventListener: (soort, fn) => { (venster[soort] ||= []).push(fn) } });
Object.assign(document, { fullscreenElement: null, createElement: () => film, getElementById: el, addEventListener: (soort, fn) => { (opPagina[soort] ||= []).push(fn) } });
document.body = { set innerHTML(html) { for (const [, tag, rest] of html.matchAll(/<(\w+)([^>]*\sid="[^>]*)>/g)) { const id = /\sid="([\w-]+)"/.exec(rest)[1]; els.set(id, id === 'b-film' ? film : new El(tag, rest)) } } };

mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: Date.UTC(2026, 11, 31, 19, 0) });
const { addTexts } = await import('../src/core/i18n/index.js'), json = p => JSON.parse(readFileSync(new URL('../src/features/bioscoopavond/' + p, import.meta.url), 'utf8'));
addTexts('nl', json('nl.json'), 'bioscoopavond');
const { dispatch } = await import('../src/core/actions.js'), { FILM } = await import('../src/features/bioscoopavond/klok.js'), { TESTFILM } = await import('../src/features/bioscoopavond/testfilm.js');
(await import('../src/features/bioscoopavond/zaal/actions.js')).openZaal(TESTFILM); await rust();

/* ---------- wat je doet ---------- */
const HALF_UUR = 30 * 60, over = () => HALF_UUR - Date.now() / 1000 % HALF_UUR, zit = () => el('b-balie').klassen.has('weg'), melding = () => el('b-midden').dataset.nu;
async function wacht(sec) { for (; sec > 0; sec -= 5) { mock.timers.tick(Math.min(sec, 5) * 1000); await rust() } }
const druk = async act => { dispatch(act); await rust() };
/** De spatiebalk, zoals de browser het doet: houdt de pagina hem niet tegen en sta je op een knop, dan drukt hij die in. */
async function spatie() {
  const op = document.activeElement; let tegen = false; for (const fn of opPagina.keydown) fn({ key: ' ', target: op, preventDefault() { tegen = true } });
  if (!tegen && op.tag === 'button') await druk(op.act); await rust();
}
async function internet(aan) { film.net = aan; Object.defineProperty(navigator, 'onLine', { value: aan, configurable: true }); for (const fn of venster[aan ? 'online' : 'offline']) fn({}); await rust() }
/** Neem plaats, zoveel seconden voor het begin van de volgende film (negatief: hij is al zo lang bezig). */
async function zitOp(tot) {
  if (zit()) await druk('zaalSta'); let sec = over() - tot; if (sec < 0) sec += HALF_UUR; await wacht(sec); film.gespeeld = 0; await druk('zaalNeem'); assert.ok(zit());
}

// Keuring 29 december 2026, nummer 45
test('je internet valt vlak voor de film even weg: hij staat daarna weer klaar, en begint pas als het tijd is', async () => {
  await zitOp(70); await internet(false); await wacht(15); assert.ok(film.error, 'klaarzetten lukte niet');
  await internet(true); assert.deepEqual([film.gespeeld, film.paused, !!film.src, film.error], [0, true, true, null], 'hij staat klaar, maar speelt nog niet');
  await wacht(over() + FILM - 1); assert.equal(film.gespeeld, 0, 'het gordijn gaat nog open');
  await wacht(2); assert.deepEqual([film.gespeeld, film.paused, film.currentTime, melding()], [1, false, 0, '']);
  await wacht(30); assert.equal(melding(), '', "geen 'De film laadt niet' over een film die loopt");
});

test('valt je internet weg tijdens de film, of komt het pas na het begin terug: dan gaat hij vanzelf verder', async () => {
  await zitOp(-100); film.currentTime = 312; film.meld('timeupdate'); await internet(false); film.error = { code: 2 }; film.readyState = 0; film.paused = true; film.meld('error'); assert.equal(melding(), 'offline');
  await internet(true); assert.deepEqual([film.paused, film.currentTime, melding()], [false, 312, '']);
  await zitOp(65); await internet(false); await wacht(80); assert.deepEqual([film.paused, melding()], [true, 'offline']); await internet(true); assert.deepEqual([film.paused, melding()], [false, '']);
});

// Keuring 29 december 2026, nummer 119
test('zolang je zit te wachten en kijkt blijft je scherm aan; na de film niet meer, ook niet als je terugkomt in de browser', async () => {
  let aan = 0; navigator.wakeLock = { request: async () => { aan++; const s = new EventTarget(); let los = false; s.release = async () => { if (!los) { los = true; aan--; s.dispatchEvent(new Event('release')) } }; return s } };
  const terug = async () => { for (const fn of opPagina.visibilitychange || []) fn({}); await rust() };
  try {
    await zitOp(60); assert.equal(aan, 1); await terug(); assert.equal(aan, 1); await wacht(over() + FILM + 5); assert.deepEqual([film.paused, aan], [false, 1]);
    film.meld('ended'); await rust(); assert.deepEqual([zit(), aan], [true, 0], 'je zit nog, maar het licht gaat aan'); await terug(); assert.equal(aan, 0);
    await zitOp(60); assert.equal(aan, 1, 'de volgende film'); await druk('zaalSta'); assert.equal(aan, 0);
  } finally { delete navigator.wakeLock }
});

// Keuring 29 december 2026, nummer 46
test("na 'Neem plaats' is de spatiebalk pauze en weer verder: je staat er niet van op", async () => {
  await zitOp(60); await spatie(); assert.ok(zit(), 'voor de film doet hij niets');
  await wacht(over() + FILM + 5); await spatie(); assert.deepEqual([zit(), film.paused, !!film.src], [true, true, true]); await spatie(); assert.deepEqual([zit(), film.paused], [true, false]);
  await zitOp(-200); await spatie(); assert.deepEqual([zit(), film.paused, !!film.src], [true, true, true], 'ook als je later binnenkomt');
  document.activeElement = el('b-sta'); await spatie(); assert.ok(!zit(), "ga je zelf naar de knop 'Sta op', dan drukt de spatiebalk die gewoon in"); assert.equal(document.activeElement, el('b-neem'));
});
