// Sterren: tot waar ze gevuld zijn en welk cijfer bij een plek hoort. Affiche: het cijfer linksboven.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plek, cijferBij, halveBij } from '../src/ui/stars.js';
import { affiche } from '../src/ui/affiche.js';
import { isTik } from '../src/core/tik.js';

const alle = Array.from({ length: 46 }, (_, i) => 10 + i * 2);

test('hele sterren eindigen precies tussen twee sterren, 5,0 op de rand', () => {
  [20, 40, 60, 80, 100].forEach((r, i) => assert.equal(plek(r).toFixed(4), ((i + 1) / 5).toFixed(4)));
});
test('meer cijfer is altijd meer ster, en elke stap is te zien (minstens 0,5% van de breedte)', () => {
  alle.slice(1).forEach((r, i) => assert.ok(plek(r) - plek(alle[i]) >= .005, `${alle[i]} → ${r}`));
});
test('een halve ster eindigt midden op de ster', () => {
  assert.equal(plek(70).toFixed(4), '0.7000');
  assert.equal(plek(10).toFixed(4), '0.1000');
});
test('vegen: loslaten waar het geel ophoudt geeft hetzelfde cijfer terug', () => {
  for (const r of alle) { assert.equal(cijferBij(plek(r)), r); assert.equal(cijferBij(plek(r, .263), .263), r, 'ook met meer ruimte rond de ster (de losse zegel)') }
  assert.equal(cijferBij(-1), 10); assert.equal(cijferBij(2), 100);
});
test('tikken: hele en halve sterren, nooit lager dan 0,5 of hoger dan 5', () => {
  assert.equal(halveBij(.05), 10); assert.equal(halveBij(.65), 70); assert.equal(halveBij(.79), 80);
  assert.equal(halveBij(0), 10); assert.equal(halveBij(1.4), 100);
});
test('linksboven op het affiche staat het cijfer, alleen als er een is', () => {
  assert.ok(!affiche('<x>', null).includes('cijfer')); assert.ok(!affiche('<x>', 0).includes('cijfer')); assert.equal(affiche('', 84), '');
  assert.match(affiche('<x>', 84), /class="cijfer"[^>]*>.*4[,.]2</); assert.ok(affiche('<x>', 84, true).includes('cijfer ander'));
});
test('vegen door een rij is geen tik op een film', () => {
  const stil = 9999;
  assert.equal(isTik({ weg: 0, geschoven: 0, stil }), true); assert.equal(isTik({ weg: 5, geschoven: 0, stil }), true);
  assert.equal(isTik({ weg: 9, geschoven: 0, stil }), false, 'vinger bewoog');
  assert.equal(isTik({ weg: 2, geschoven: -12, stil }), false, 'rij verschoof');
  assert.equal(isTik({ weg: 0, geschoven: 0, stil: 60 }), false, 'rij rolde nog: dit was afremmen');
});
