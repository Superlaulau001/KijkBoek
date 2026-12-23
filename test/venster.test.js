// Lange lijsten in blokken (core/venster.js): welke blokken getekend worden, lege plekken met de oude hoogte,
// een kortere lijst, en de beslissing wat er bij scrollen moet gebeuren. Het echte scrollen is getest in WebKit (zie docs/later.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flags } from '../src/flags.js';
import { vensterHtml, beslis, aantalBlokken, VENSTER, _staten } from '../src/core/venster.js';
flags.venster = true;   // deze test gaat over het venster, ook als het in de app ooit uit staat

const items = n => Array.from({ length: n }, (_, i) => ({ id: i }));
const teken = it => `<b>${it.id}</b>`;
const kaarten = html => (html.match(/<b>/g) || []).length;
const blokken = html => [...html.matchAll(/data-vb="(\d+)"/g)].map(m => +m[1]);
const leeg = html => [...html.matchAll(/vleeg" data-vb="(\d+)" style="height:(\d+)px"/g)].map(m => [+m[1], +m[2]]);

test('eerste keer: alleen het eerste blok, in een omhulsel met de naam', () => {
  _staten.clear();
  const html = vensterHtml('a', items(100), teken, { cls: 'g4grid' });
  assert.match(html, /^<div class="venster" data-venster="a">/);
  assert.deepEqual(blokken(html), [0]);
  assert.equal(kaarten(html), VENSTER.blok);
  assert.match(html, /<div class="g4grid vblok" data-vb="0">/);
});

test('opnieuw tekenen: blokken in beeld weer getekend, de rest een lege plek met precies de oude hoogte', () => {
  _staten.clear();
  vensterHtml('b', items(130), teken);
  const st = _staten.get('b');
  st.tot = 5; st.hoog = [900, 910, 905, 920, 300]; st.levend = new Set([2, 3]);
  const html = vensterHtml('b', items(130), teken);
  assert.deepEqual(blokken(html), [0, 1, 2, 3, 4]);
  assert.deepEqual(leeg(html), [[0, 900], [1, 910], [4, 300]]);
  assert.equal(kaarten(html), 2 * VENSTER.blok);
});

test('blok zonder bekende hoogte wordt altijd getekend (geen lege plek van 0 px)', () => {
  _staten.clear();
  vensterHtml('c', items(100), teken);
  const st = _staten.get('c');
  st.tot = 3; st.hoog = [800]; st.levend = new Set([2]);
  const html = vensterHtml('c', items(100), teken);
  assert.deepEqual(leeg(html), [[0, 800]]);
  assert.ok(st.levend.has(1) && st.levend.has(2));
});

test('lijst wordt korter: niet meer blokken dan er items zijn, en het laatste blok is niet vol', () => {
  _staten.clear();
  vensterHtml('d', items(200), teken);
  const st = _staten.get('d');
  st.tot = 7; st.hoog = [1, 1, 1, 1, 1, 1, 1].map(() => 700); st.levend = new Set([5, 6]);
  const html = vensterHtml('d', items(40), teken);
  assert.equal(st.tot, aantalBlokken(40));
  assert.deepEqual(blokken(html), [0, 1]);
  assert.equal(kaarten(html), 0);   // 0 en 1 hebben een hoogte en waren niet in beeld: eerst leeg, nakijken tekent ze
  assert.deepEqual([...st.levend], []);
});

test('lege lijst: één leeg blok, geen fout', () => {
  _staten.clear();
  const html = vensterHtml('e', [], teken);
  assert.deepEqual(blokken(html), [0]);
  assert.equal(kaarten(html), 0);
});

test('id met vreemde tekens komt veilig in de HTML', () => {
  _staten.clear();
  assert.match(vensterHtml('x"><img>', items(3), teken), /data-venster="x&quot;&gt;&lt;img&gt;"/);
});

test('beslis: tekenen wat in het gebied valt, leegmaken wat erbuiten valt, onderaan erbij als het gebied verder gaat', () => {
  const geo = [0, 1000, 2000, 3000].map(top => ({ top, h: 1000 }));
  assert.deepEqual(beslis(geo, new Set([0]), 1500, 4200), { laden: [1, 2, 3], legen: [0], erbij: true });
  assert.equal(beslis(geo, new Set([0]), 1500, 3200).erbij, false);
  assert.deepEqual(beslis(geo, new Set([1, 2]), 1100, 2500), { laden: [], legen: [], erbij: false });
  assert.deepEqual(beslis(geo, new Set([3]), -500, 900), { laden: [0], legen: [3], erbij: false });
  assert.deepEqual(beslis([], new Set(), 0, 900), { laden: [], legen: [], erbij: true });
});

test('vlag uit: alles in één omhulsel, zoals vroeger', () => {
  _staten.clear(); flags.venster = false;
  try {
    const html = vensterHtml('f', items(100), teken, { tag: 'ul', cls: 'list' });
    assert.match(html, /^<ul class="list"><b>0<\/b>/);
    assert.equal(kaarten(html), 100);
    assert.equal(_staten.size, 0);
  } finally { flags.venster = true }
});

test('een blok is een veelvoud van 2, 3 en 4 kolommen: geen gat in een rij waar een blok ophoudt', () => {
  for (const kolommen of [2, 3, 4]) assert.equal(VENSTER.blok % kolommen, 0, kolommen + ' kolommen');
});
