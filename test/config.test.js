// Controleert dat de app-naam overal gelijk is aan APP_NAME (src/app.config.js), ook waar een bestand die code niet kan
// lezen, en dat het icoon overal hetzelfde is (tools/icoon/maak.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APP_NAME } from '../src/app.config.js';
import { achtergrondUit } from '../tools/ios-native.mjs';

const lees = (p, soort = 'utf8') => readFileSync(new URL('../' + p, import.meta.url), soort);

test('capacitor.config.json gebruikt dezelfde naam als APP_NAME', () => {
  assert.equal(JSON.parse(lees('capacitor.config.json')).appName, APP_NAME);
});

test('het privacybeleid en de inlogmails noemen dezelfde naam', () => {
  const privacy = lees('public/privacy.html'), mail = lees('supabase/config.jsonc');
  assert.ok(privacy.includes(`<title>Privacybeleid – ${APP_NAME}</title>`) && privacy.includes(`>${APP_NAME}</a>`));
  for (const s of [`"sender_name": "${APP_NAME}"`, `"subject": "Your ${APP_NAME} code"`, `"subject": "Your new ${APP_NAME} password"`]) assert.ok(mail.includes(s), s);
});

test('icoon: het openingsscherm en de iOS-app gebruiken icoon.svg, zonder doorzichtigheid (eis van Apple)', () => {
  assert.ok(lees('index.html').includes('base64,' + lees('tools/icoon/icoon.svg', null).toString('base64')), 'draai tools/icoon/maak.mjs');
  const png = lees('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', null);
  assert.ok(png.equals(lees('tools/icoon/icoon-1024.png', null)), 'draai tools/ios-native.mjs');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [1024, 1024, 2]);
});

test('icoon: het blauw is precies de achtergrondkleur van de app', () => {
  const [, blauw] = lees('tools/icoon/icoon.svg').match(/id="achtergrond" fill="(#\w+)"/);
  assert.equal(blauw, achtergrondUit(lees('src/styles/tokens.css')), 'draai tools/icoon/maak.mjs en daarna tools/ios-native.mjs');
});
