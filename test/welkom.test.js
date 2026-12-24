// Het blad 'Fillem is even dicht' (features/welkom, core/dicht.js) en het scherm op een telefoon (core/telefoon.js).
// Hoe ze eruitzien: tools/rooktest/website.mjs, telefoon.mjs en webkit/app.mjs.
import './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

await import('../src/features/welkom/index.js');
const { telefoonHtml, welkomHtml } = await import('../src/features/welkom/screen.js');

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

test('op een telefoon: op een iPhone alleen de knop naar de App Store, op een andere telefoon geen knop waar je niets aan hebt', () => {
  const store = 'https://apps.apple.com/nl/app/id1', iphone = telefoonHtml('iphone', { store }), anders = telefoonHtml('anders', { store });
  assert.match(iphone, /<a class="btn pri" href="https:\/\/apps\.apple\.com\/nl\/app\/id1">Download in de App Store<\/a>/); assert.equal(iphone.match(/<a |<button/g).length, 1);
  assert.doesNotMatch(anders, /<a |<button/); assert.match(anders, /alleen voor de iPhone\. Op een tablet of laptop werkt deze website wel/);
  for (const scherm of [iphone, anders]) assert.doesNotMatch(scherm, /data-poort|nloggen|rondkijken/, 'geen weg naar de website');
});
