// Een knop die op de server wacht, laat zien dat hij bezig is (core/actions.js, 'wacht'). Zonder dat leek je tik niet aangekomen: op een verbinding die blijft
// hangen veranderde er een minuut lang niets (keuring 29 december 2026, nummers 10, 15 en 19).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alleKnoppen } from './hulp/knoppen.js';
import { listen, registerActions, registerAttrs, WACHT_NA } from '../src/core/actions.js';

const streepjes = s => s.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
let scherm = [], klik, los, stuk;   // scherm = de knoppen in beeld
globalThis.CSS ??= { escape: s => s.replace(/["\\]/g, '\\$&') };
globalThis.document = { querySelectorAll: s => { const [, naam, waarde] = /^\[data-([\w-]+)="((?:[^"\\]|\\.)*)"\]$/.exec(s); return scherm.filter(b => Object.entries(b.dataset).some(([k, v]) => streepjes(k) === naam && CSS.escape(v) === waarde)) } };
const knop = data => { const b = { tagName: 'BUTTON', dataset: data, klas: new Set(), attr: {} }; b.closest = () => b;
  Object.assign(b, { classList: { add: k => b.klas.add(k), remove: k => b.klas.delete(k), contains: k => b.klas.has(k) }, setAttribute: (k, v) => { b.attr[k] = String(v) }, removeAttribute: k => { delete b.attr[k] } }); return b };
const bezig = b => { assert.equal(b.klas.has('wacht'), b.attr['aria-busy'] === 'true', 'wat je ziet en wat VoiceOver weet is hetzelfde'); return b.klas.has('wacht') };
let x = 0; const tik = b => klik({ target: b, detail: 1, clientX: x += 100, clientY: 10 }), klaar = async () => { for (let i = 0; i < 5; i++) await Promise.resolve() };
listen({ addEventListener: (soort, fn) => { klik = fn } });
const hangt = () => new Promise(ok => { los = ok });
registerActions({ wMaak: hangt, wStil: hangt, wNiets: () => {}, wStuk: () => stuk }, { wacht: ['wMaak', 'wNiets', 'wStuk'] });
registerAttrs({ wVraag: hangt }, { wacht: ['wVraag'] });

test('de server antwoordt niet: de knop laat zien dat hij bezig is, tot er antwoord is', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] }); const maak = knop({ act: 'wMaak' }), ander = knop({ act: 'wStil' }); scherm = [maak, ander];
  tik(maak); t.mock.timers.tick(WACHT_NA - 1); assert.equal(bezig(maak), false, 'een gewoon antwoord is er eerder: dan knippert er niets');
  t.mock.timers.tick(1); assert.equal(bezig(maak), true); assert.equal(bezig(ander), false);
  t.mock.timers.tick(20000); assert.equal(bezig(maak), true); los(); await klaar(); assert.equal(bezig(maak), false);
});

test('antwoordt de server gewoon, dan zie je er niets van', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] }); const maak = knop({ act: 'wMaak' }); scherm = [maak];
  tik(maak); t.mock.timers.tick(150); los(); await klaar(); t.mock.timers.tick(5000); assert.equal(bezig(maak), false);
  const niets = knop({ act: 'wNiets' }); scherm = [niets]; tik(niets); t.mock.timers.tick(5000); assert.equal(bezig(niets), false, 'er was niets om op te wachten');
});

test('het gaat om deze ene persoon, ook als zijn naam vreemde tekens heeft', t => {
  t.mock.timers.enable({ apis: ['setInterval'] }); const sam = knop({ wVraag: 'sam"\\' }), noor = knop({ wVraag: 'noor' }); scherm = [sam, noor];
  tik(sam); t.mock.timers.tick(WACHT_NA); assert.deepEqual([bezig(sam), bezig(noor)], [true, false]); los();
});

test('tekent het scherm zich intussen opnieuw, dan is ook de nieuwe knop bezig, en een tweede tik haalt dat niet weg', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] }); const maak = knop({ act: 'wMaak' }); scherm = [maak];
  tik(maak); const eerste = los; t.mock.timers.tick(WACHT_NA); const nieuw = knop({ act: 'wMaak' }); scherm = [nieuw]; t.mock.timers.tick(WACHT_NA); assert.equal(bezig(nieuw), true);
  tik(nieuw); los(); await klaar(); assert.equal(bezig(nieuw), true, 'de eerste wacht nog'); eerste(); await klaar(); assert.equal(bezig(nieuw), false);
});

test('gaat het mis, dan telt die fout één keer: alles wat er daarna nog moet hangt aan dezelfde belofte', t => {
  t.mock.timers.enable({ apis: ['setInterval'] }); let takken = 0; stuk = { finally() { takken++; return { finally() { return this } } } }; tik(knop({ act: 'wStuk' }));
  assert.equal(takken, 1, 'hingen er twee aan, dan zag core/fouten.js dezelfde fout twee keer');
});

test('een tikfout in de naam van een knop valt meteen op', () => {
  assert.throws(() => registerActions({ wGoed: () => {} }, { wacht: ['wFout'] }), /onbekende knop: wFout/);
});

/** Wachten ook, maar laten het zelf al zien: het bericht staat er meteen ('Versturen…'), of de knop zegt 'Laden…'. Of ze wachten op het toestel, niet op de server. */
const ZELF = ['gesprekMeer', 'gkijk', 'invite', 'stuurBericht', 'stuurFilm'];
test('elke knop bij vrienden, gesprekken en groepen die op de server wacht, laat het zien', () => {
  const wacht = k => /\bawait\b|\beenKeer\(|\bopenGesprek\(|\b(doe|doeMet|zekerEnDoe|verzoek|stuurFilm|verstuur)\b/.test(k.code), hier = alleKnoppen().filter(k => /^features\/(vrienden|chat|groepen)\//.test(k.bestand));
  assert.deepEqual(hier.filter(k => wacht(k) && !k.wacht).map(k => k.naam).sort(), ZELF);
  assert.ok(hier.filter(k => k.wacht).length >= 15, 'de lijst wordt echt gelezen');
});
