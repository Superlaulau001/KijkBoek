// Gaat het openen mis of duurt het te lang, dan komt er uitleg en een knop (core/storing.js): nooit een spoel die blijft staan.
import { test, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

let el = null;
const vak = () => ({ id: '', innerHTML: '', eigenschappen: {}, setAttribute(k, v) { this.eigenschappen[k] = v }, remove() { el = null } });
globalThis.document = { visibilityState: 'visible', querySelector: s => (s === '#storing' ? el : null), createElement: vak, body: { appendChild: e => (el = e) } };
mock.timers.enable({ apis: ['setInterval'] });
const { bewaakOpenen, toonStoring, storingHtml, TRAAG } = await import('../src/core/storing.js');
const nl = JSON.parse((await import('node:fs')).readFileSync(new URL('../src/core/i18n/nl.json', import.meta.url), 'utf8')).ui.storing;
(await import('../src/core/settings.js')).setSetting('taal', 'nl');
const tellen = n => { for (let i = 0; i < n; i++) mock.timers.tick(TRAAG.tel) };
const titel = () => (el ? el.innerHTML.match(/<b>(.*?)<\/b>/)[1] : null);
beforeEach(() => { el = null; document.visibilityState = 'visible' });

test('gewoon openen: je ziet er niets van', () => {
  const geopend = bewaakOpenen(); tellen(3); geopend(''); tellen(60);
  assert.equal(el, null);
});

test('het duurt te lang: uitleg met een knop, en alsnog gelukt = weer weg', () => {
  const geopend = bewaakOpenen(); tellen(TRAAG.na - 1); assert.equal(el, null);
  tellen(1); assert.equal(titel(), nl.traag.titel); assert.match(el.innerHTML, /data-act="opnieuwladen"/); assert.equal(el.eigenschappen.role, 'alertdialog');
  geopend(''); assert.equal(el, null); tellen(60); assert.equal(el, null, 'daarna komt hij niet meer terug');
});

test('op de achtergrond telt de tijd niet mee: iOS zet de app daar stil', () => {
  const geopend = bewaakOpenen(); document.visibilityState = 'hidden'; tellen(100); assert.equal(titel(), null);
  document.visibilityState = 'visible'; tellen(TRAAG.na - 1); assert.equal(el, null); tellen(1); assert.ok(el); geopend('');
});

test('een ander tabblad houdt het tegen: die uitleg blijft staan, ook als het lang duurt', () => {
  const geopend = bewaakOpenen(); toonStoring('tabbladen'); tellen(100);
  assert.match(el.innerHTML, new RegExp(nl.tabbladen.uitleg)); geopend(''); assert.equal(el, null);
});

test('je films laden lukte niet: dat blijft staan, met wat er aan de hand is', () => {
  for (const soort of ['gegevens', 'omzetten', 'openen']) {
    const geopend = bewaakOpenen(); geopend(soort); tellen(100);
    assert.equal(titel(), nl[soort].titel); assert.ok(el.innerHTML.includes(nl[soort].uitleg)); el = null;
  }
});

test('elke soort heeft een titel en uitleg', () => {
  for (const soort of Object.keys(nl)) assert.ok(!storingHtml(soort, 'x').includes('ui.storing'), soort);
});
