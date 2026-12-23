// Eén css-variabele is overal een kleur, of overal een maat (tools/css-variabelen.mjs, ook in npm run regels).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dubbelGebruikt } from '../tools/css-variabelen.mjs';

const wie = (...css) => dubbelGebruikt(css.map((c, i) => [i + '.css', c])).map(v => [v.naam, ...v.plekken.map(p => `${p.pad}:${p.regel} ${p.soort}`)].join(' '));

test('een kleur en een maat met dezelfde naam valt op, ook via een andere variabele en in een ander bestand', () => {
  assert.deepEqual(wie(':root{--k:#22327F}\n.a{--rand:var(--k)}', '/* de zijkant */\n@media (min-width: 700px) {\n  .b { --menu: 76px; --rand: 32px; }\n}'), ['--rand 0.css:2 kleur 1.css:3 maat']);
  assert.deepEqual(wie('.a{--x:rgba(1, 2, 3, .5)}.b{--x:max(20px, 2vw)}'), ['--x 0.css:1 kleur 0.css:1 maat']);
});

test('zo hoort het wel: overal een kleur of overal een maat, en wat geen van beide is telt niet mee', () => {
  assert.deepEqual(wie(':root{--k:#fff;--a:var(--k);--zij:20px;--duur:.2s;--n:3}', '.b{--a:transparent;--zij:max(1.5rem, env(safe-area-inset-left));--duur:4px;--n:#000}'), []);
  assert.deepEqual(wie(':root{--a:#fff;/* --a: 3px; */--s:url("data:image/svg+xml,;--a:4px;")}', '.b{border:1px solid var(--a);color:var(--a, 3px)}'), [], 'commentaar, een plaatje en gebruiken zijn geen waarde geven');
  assert.deepEqual(wie('.a{--x:var(--y)}.b{--y:var(--x)}.c{--x:var(--weg)}'), [], 'een kringetje of een onbekende naam');
});

test('in de app zelf komt het niet voor', () => {
  const map = new URL('../src/', import.meta.url), loop = u => readdirSync(u).flatMap(n => { const p = new URL(n, u); return statSync(p).isDirectory() ? loop(new URL(n + '/', u)) : n.endsWith('.css') ? [p] : [] });
  const css = loop(map).map(u => [u.pathname.slice(map.pathname.length), readFileSync(u, 'utf8')]);
  assert.ok(css.length > 30, 'de css is gevonden'); assert.deepEqual(dubbelGebruikt(css).map(v => v.naam), []);
});
