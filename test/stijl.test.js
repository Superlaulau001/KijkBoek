// De kleuren uit tokens.css: tekst op elk vlak is goed leesbaar (WCAG: contrast minstens 4,5), en de statusbalk kiest de juiste tekst.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isDonkerBoven } from '../src/core/statusbalk.js';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const kleur = naam => { const m = css.match(new RegExp(`--kleur-${naam}:\\s*(#[0-9A-Fa-f]{6})`)); assert.ok(m, '--kleur-' + naam); return m[1] };
const licht = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => (x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b };
const contrast = (a, b) => { const [x, y] = [licht(a), licht(b)].sort((p, q) => q - p); return (x + .05) / (y + .05) };

test('elke tekstkleur is leesbaar op het vlak waar hij op staat', () => {
  const paren = [['tekst', 'achtergrond'], ['tekst', 'vlak'], ['tekst', 'vlak-2'], ['tekst-zacht', 'achtergrond'], ['tekst-zacht', 'vlak'],
    ['accent', 'achtergrond'], ['accent', 'vlak'], ['fout', 'achtergrond'], ['fout', 'vlak'], ['op-balk', 'balk'], ['balk', 'op-balk'],
    ['op-accent', 'accent'], ['cijfer', 'achtergrond'], ['ster', 'achtergrond'], ['op-papier', 'papier']];
  for (const [t, v] of paren) assert.ok(contrast(kleur(t), kleur(v)) >= 4.5, `${t} op ${v}: ${contrast(kleur(t), kleur(v)).toFixed(1)}`);
});

test('een cijfer op een affiche is leesbaar, ook op een witte poster', () => {
  const [r, g, b, a] = css.match(/--kleur-cijfer-vlak:\s*rgba\(([^)]+)\)/)[1].split(',').map(Number);
  assert.ok(a <= .7, 'de poster moet erdoorheen schemeren');
  const opWit = '#' + [r, g, b].map(x => Math.round(x * a + 255 * (1 - a)).toString(16).padStart(2, '0')).join('');
  assert.ok(contrast(kleur('cijfer'), opWit) >= 4.5, contrast(kleur('cijfer'), opWit).toFixed(1));
});

test('lijntjes en bolletjes vallen genoeg op (minstens 3)', () => {
  assert.ok(contrast(kleur('rand'), kleur('achtergrond')) >= 3);
  assert.ok(contrast(kleur('ster-leeg'), kleur('achtergrond')) >= 2.5);   // lege ster: zichtbaar, maar duidelijk zwakker dan geel
});

test('statusbalk: lichte tekst zodra er iets donkers achter staat', () => {
  assert.equal(isDonkerBoven(() => false), false);
  assert.equal(isDonkerBoven(s => s === '#sheet'), true);
  assert.equal(isDonkerBoven(s => s === '#swipe'), true);
});
