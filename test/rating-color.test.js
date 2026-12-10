// Kleur per cijfer: de kleuren staan in tokens.css; het resultaat moet precies gelijk zijn aan de oude vaste waarden.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PUNTEN, leesRgb, mengKleur } from '../src/core/rating-color.js';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const token = naam => { const m = css.match(new RegExp('--' + naam + ':\\s*([^;]+);')); return m && m[1].trim() };

// de oude waarden uit core/rating-color.js (vóór nachtwerk C2) en de oude formule
const OUD = [[1, [217, 74, 69]], [40, [236, 104, 85]], [50, [242, 116, 95]], [60, [245, 158, 74]], [65, [245, 194, 74]], [70, [217, 214, 79]], [75, [142, 219, 108]], [80, [79, 214, 168]], [85, [82, 207, 214]], [90, [92, 200, 245]], [95, [122, 184, 250]], [100, [154, 168, 255]]];
function oudColorOf(t) {
  if (!t) return '#8A9DB8';
  for (let i = 1; i < OUD.length; i++) { const [a, ca] = OUD[i - 1], [b, cb] = OUD[i]; if (t <= b) { const f = (t - a) / (b - a); return 'rgb(' + ca.map((c, j) => Math.round(c + (cb[j] - c) * f)).join(',') + ')' } }
  return 'rgb(154,168,255)';
}
const OUD_TRACK = 'linear-gradient(90deg,' + OUD.map(([p, c]) => 'rgb(' + c.join(',') + ') ' + Math.max(0, (p - 10) / 90 * 100).toFixed(1) + '%').join(',') + ')';

const stops = PUNTEN.map(p => [p, leesRgb(token('cijfer-' + p))]);

test('tokens.css heeft een rgb-kleur voor elk punt, gelijk aan de oude waarden', () => {
  assert.deepEqual(stops, OUD);
  assert.equal(token('cijfer-geen'), '#8A9DB8');
});

test('mengKleur geeft voor elk cijfer precies de oude kleur', () => {
  for (let t = 0; t <= 100; t += 2) assert.equal(mengKleur(t, stops, token('cijfer-geen')), oudColorOf(t), 'cijfer ' + t);
  assert.equal(mengKleur(null, stops, 'grijs'), 'grijs');
});

test('cijferbalk (--track) heeft dezelfde kleuren op dezelfde plekken', () => {
  const vars = Object.fromEntries(PUNTEN.map(p => ['var(--cijfer-' + p + ')', token('cijfer-' + p)]));
  const track = token('track').replace(/var\(--cijfer-\d+\)/g, v => vars[v]).replace(/\s+/g, ' ').replace(/, /g, ',').replace(/\( /g, '(');
  assert.equal(track, OUD_TRACK);
});

test('leesRgb', () => {
  assert.deepEqual(leesRgb('rgb(1, 2, 3)'), [1, 2, 3]);
  assert.equal(leesRgb(''), null);
  assert.equal(leesRgb('#fff'), null);
});
