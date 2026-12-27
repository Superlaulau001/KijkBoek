// De letters zitten in het toestel (SF Pro, en New York voor reviews): er wordt niets geladen, dus er verspringt ook niets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lees = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('geen letterbestanden: niets dat pas later binnenkomt', () => {
  for (const p of ['index.html', 'bioscoopavond.html', 'src/styles/base.css', 'public/pagina.css', 'tools/pwa-plugin.js', 'website/komt-eraan/pagina/index.html', 'website/komt-eraan/pagina/stijl.css']) assert.doesNotMatch(lees(p), /@font-face|woff2/, p);
});
test('elke letter heeft een vervanger voor een toestel van een ander merk', () => {
  const van = naam => new RegExp(`--font-${naam}: ([^;]+);`).exec(lees('src/styles/tokens.css'))[1];
  assert.match(van('tekst'), /^system-ui, .*"Segoe UI", sans-serif$/); assert.match(van('mens'), /^ui-serif, .*serif$/); assert.equal(van('kop'), 'var(--font-tekst)');
});
test('acht lettergroottes, en geen losse maten voor de tekst van een scherm', () => {
  const maten = [...lees('src/styles/tokens.css').matchAll(/--tekst-([a-z0-9]+): ([\d.]+)rem/g)].map(([, naam, rem]) => [naam, +rem]);
  assert.deepEqual(maten.map(m => m[0]), ['xs', 'sm', 'base', 'xl', 'kop', '2xl', '3xl', '4xl']); assert.ok(maten.every((m, i) => !i || m[1] > maten[i - 1][1])); assert.ok(maten[0][1] >= .8125, 'nooit kleiner dan 13px');
});
