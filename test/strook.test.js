// De strook: waar hij wordt afgeknipt, en welk cijfer bij een plek op het affiche hoort.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plek, cijferBij, halveBij, affiche, strookHtml } from '../src/ui/strook.js';

const alle = Array.from({ length: 46 }, (_, i) => 10 + i * 2);

test('hele sterren eindigen precies tussen twee sterren, 5,0 op de rand', () => {
  [20, 40, 60, 80, 100].forEach((r, i) => assert.equal(plek(r).toFixed(4), ((i + 1) / 5).toFixed(4)));
});
test('meer cijfer is altijd een langere strook, en elke stap is te zien (minstens 0,5% van het affiche)', () => {
  alle.slice(1).forEach((r, i) => assert.ok(plek(r) - plek(alle[i]) >= .005, `${alle[i]} → ${r}`));
});
test('een halve ster eindigt midden op de ster', () => {
  assert.equal(plek(70).toFixed(4), '0.7000');
  assert.equal(plek(10).toFixed(4), '0.1000');
});
test('trekken: loslaten waar de strook ophoudt geeft hetzelfde cijfer terug', () => {
  for (const r of alle) assert.equal(cijferBij(plek(r)), r);
  assert.equal(cijferBij(-1), 10); assert.equal(cijferBij(2), 100);
});
test('tikken: hele en halve sterren, nooit lager dan 0,5 of hoger dan 5', () => {
  assert.equal(halveBij(.05), 10); assert.equal(halveBij(.65), 70); assert.equal(halveBij(.79), 80);
  assert.equal(halveBij(0), 10); assert.equal(halveBij(1.4), 100);
});
test('een strook staat er alleen met een cijfer', () => {
  assert.ok(!affiche('<x>', null).includes('strook')); assert.ok(!affiche('<x>', 0).includes('strook'));
  assert.ok(affiche('<x>', 84).includes('strook')); assert.equal(affiche('', 84), '');
  assert.ok(affiche('<x>', 84, true).includes('strook wit')); assert.ok(strookHtml(100).includes(' vol'));
});
