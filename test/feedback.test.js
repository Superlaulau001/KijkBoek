// Stap 9c: elke feedback('…') in de code bestaat in core/feedback/config.js, en andersom.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { FEEDBACK } from '../src/core/feedback/config.js';

const SRC = new URL('../src/', import.meta.url).pathname;
const walk = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p] });
// alle namen tussen de haakjes van feedback(…), ook bij feedback(x ? 'a' : 'b'); core/feedback zelf (voorbeelden in commentaar) niet
const gebruikt = new Set(walk(SRC).filter(p => p.endsWith('.js') && !p.includes('/core/feedback/'))
  .flatMap(p => [...readFileSync(p, 'utf8').matchAll(/\bfeedback\(([^()]*)\)/g)].flatMap(m => [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]))));
const TRIL = ['licht', 'middel', 'zwaar', 'selectie', 'gelukt', 'waarschuwing', 'fout'];

test('alle gebeurtenissen in de code staan in config.js', () => {
  for (const n of gebruikt) assert.ok(n in FEEDBACK, `feedback('${n}') ontbreekt in config.js`);
});

test('elke gebeurtenis in config.js wordt ook echt aangeroepen', () => {
  for (const n of Object.keys(FEEDBACK)) assert.ok(gebruikt.has(n), `${n} wordt nergens aangeroepen`);
});

test('alleen geldige trillingen; geen directe navigator.vibrate meer', () => {
  for (const [n, c] of Object.entries(FEEDBACK)) if (c.haptic) assert.ok(TRIL.includes(c.haptic), `${n}: ${c.haptic}`);
  for (const p of walk(SRC).filter(p => p.endsWith('.js'))) assert.equal(/navigator\.vibrate/.test(readFileSync(p, 'utf8')), false, p);
});
