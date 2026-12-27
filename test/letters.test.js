// De letters: ze zijn er voordat de spoel weggaat (core/letters.js), en elk bestand dat ergens genoemd wordt bestaat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { laadLetters } from '../src/core/letters.js';

const lees = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), css = lees('src/styles/base.css');

test('het openen wacht op allebei de letters', async () => {
  const klaar = [], gevraagd = [], fonts = { load: (letter, tekst) => { gevraagd.push([letter, tekst]); return new Promise(r => klaar.push(r)) } };
  let open = false; const wacht = laadLetters(fonts, 5000).then(() => { open = true });
  assert.deepEqual(gevraagd.map(([l]) => l.split(' ').at(-1)), ['Bronserif', 'Hanken']); assert.ok(gevraagd.every(([, t]) => t.includes('é') && !t.includes('ő')), 'zeldzame accenten op de website pas als ze nodig zijn');
  klaar[0](); await new Promise(r => setImmediate(r)); assert.equal(open, false); klaar[1](); await wacht; assert.equal(open, true);
});
test('een letter die niet komt of mislukt, houdt het openen niet tegen', async () => {
  await laadLetters({ load: () => new Promise(() => {}) }, 5); await laadLetters({ load: () => Promise.reject(new Error('weg')) }, 5000); await laadLetters({}, 5000);
});
test('elk letterbestand bestaat, heeft zijn licentie erbij en is offline beschikbaar', () => {
  const urls = [...css.matchAll(/url\(\/(fonts\/[^)]+)\)/g)].map(m => m[1]), pwa = lees('tools/pwa-plugin.js'); assert.equal(urls.length, 4);
  for (const u of urls) { assert.ok(existsSync(new URL('../public/' + u, import.meta.url)), u); assert.ok(pwa.includes(`'${u}'`), u); assert.match(lees('public/' + u.replace(/(-ext)?\.woff2$/, '-OFL.txt')), /SIL OPEN FONT LICENSE/, u) }
  for (const p of ['index.html', 'bioscoopavond.html', 'public/pagina.css']) for (const [, u] of lees(p).matchAll(/(fonts\/[\w-]+\.woff2)/g)) assert.ok(urls.includes(u), `${p}: ${u}`);
});
test('acht lettergroottes, en geen losse maten voor de tekst van een scherm', () => {
  const maten = [...lees('src/styles/tokens.css').matchAll(/--tekst-([a-z0-9]+): ([\d.]+)rem/g)].map(([, naam, rem]) => [naam, +rem]);
  assert.deepEqual(maten.map(m => m[0]), ['xs', 'sm', 'base', 'xl', 'kop', '2xl', '3xl', '4xl']); assert.ok(maten.every((m, i) => !i || m[1] > maten[i - 1][1])); assert.ok(maten[0][1] >= .875, 'nooit kleiner dan 14px');
});
