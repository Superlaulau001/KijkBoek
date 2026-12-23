// Per ongeluk een film openen tijdens het vegen (core/tik.js): wat telt als een tik, en kent de bewaking elke rij die opzij rolt?
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { isTik, RIJEN } from '../src/core/tik.js';

const css = readdirSync('src', { recursive: true }).filter(p => p.endsWith('.css')).map(p => readFileSync('src/' + p, 'utf8').replace(/\/\*[^]*?\*\//g, ''));
const klassen = RIJEN.split(',').map(s => s.trim());

test('een tik beweegt bijna niet, en de rij staat stil', () => {
  const tik = (o = {}) => isTik({ weg: 0, geschoven: 0, stil: 1000, ...o });
  assert.deepEqual([tik(), tik({ weg: 6 }), tik({ weg: 7 }), tik({ geschoven: 3 }), tik({ stil: 100 })], [true, true, false, false, false]);
});

test('elke rij die opzij rolt, staat in de bewaking', () => {
  const rolt = css.flatMap(tekst => [...tekst.matchAll(/([^{};]+)\{([^{}]*)\}/g)])
    .filter(([, , regels]) => /(^|;)\s*(overflow-x\s*:\s*(auto|scroll)|overflow\s*:\s*(auto|scroll)\s+(hidden|clip))/.test(regels)).flatMap(([, kiezer]) => kiezer.split(',').map(s => s.trim()));
  assert.ok(rolt.length >= 4, 'de test vindt de rijen niet meer: ' + rolt.join(' | '));
  for (const kiezer of rolt) assert.ok(klassen.some(k => kiezer.match(/\.[\w-]+/g)?.includes(k)), `${kiezer} rolt opzij, maar staat niet in RIJEN (core/tik.js)`);
});

test('en er staat geen klasse in die niet meer bestaat', () => {
  for (const k of klassen) assert.ok(css.some(tekst => tekst.includes(k)), `${k} staat in RIJEN (core/tik.js), maar niet in de opmaak`);
});
