// Controleert dat de app-naam echt maar op één plek staat (src/app.config.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APP_NAME } from '../src/app.config.js';

test('capacitor.config.json gebruikt dezelfde naam als APP_NAME', () => {
  const cap = JSON.parse(readFileSync(new URL('../capacitor.config.json', import.meta.url), 'utf8'));
  assert.equal(cap.appName, APP_NAME);
});
