// Het blad 'Fillem is even dicht' (features/welkom, core/dicht.js). Hoe het eruitziet: tools/rooktest/website.mjs en webkit/app.mjs.
import './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

await import('../src/features/welkom/index.js');
const { welkomHtml } = await import('../src/features/welkom/screen.js');

test('dicht: in de iOS-app staat erbij dat je de app kunt bijwerken, op de website niet, en op allebei dat je films bewaard blijven', () => {
  const web = welkomHtml({ dicht: true, app: false }), app = welkomHtml({ dicht: true, app: true });
  for (const blad of [web, app]) { assert.match(blad, /Fillem is even dicht/); assert.match(blad, /Je films blijven gewoon bewaard/); assert.doesNotMatch(blad, /data-poort|rondkijken/, 'geen knoppen om in te loggen') }
  assert.doesNotMatch(web, /App Store/); assert.match(app, /Kijk in de App Store/);
});

test('de knop naar de App Store komt er pas als we het adres kennen', () => {
  assert.doesNotMatch(welkomHtml({ dicht: true, app: true, store: '' }), /class="btn/);
  assert.match(welkomHtml({ dicht: true, app: true, store: 'https://apps.apple.com/nl/app/id1' }), /<a class="btn pri" href="https:\/\/apps\.apple\.com\/nl\/app\/id1">Naar de App Store<\/a>/);
  assert.doesNotMatch(welkomHtml({ dicht: true, app: false, store: 'https://apps.apple.com/nl/app/id1' }), /class="btn/, 'de website haalt zelf de nieuwste');
});
