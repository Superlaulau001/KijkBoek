// Vensters: heen en weer zonder eindeloos te stapelen, en wat een tik op een tab doet als er een venster open is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zelfdeScherm, naarBesluit, tikOpTab } from '../src/core/stapel.js';

test('naar(): staat het scherm net onder het bovenste, dan terug; anders erbovenop', () => {
  const gesprek = { k: 'gesprek', id: 'g1' };
  assert.equal(naarBesluit(gesprek, { k: 'gesprek', id: 'g1' }), 'terug');
  assert.equal(naarBesluit(gesprek, { k: 'gesprek', id: 'g2' }), 'open');
  assert.equal(naarBesluit(gesprek, { k: 'samen', id: 'g1' }), 'open');
  assert.equal(naarBesluit(undefined, gesprek), 'open');
});

test('zelfde scherm: op id of op naam', () => {
  assert.ok(zelfdeScherm({ k: 'samen', naam: 'milan' }, { k: 'samen', naam: 'milan', sc: 120 }));
  assert.ok(!zelfdeScherm({ k: 'samen', naam: 'milan' }, { k: 'samen', naam: 'jip' }));
  assert.ok(!zelfdeScherm(undefined, undefined));
});

test('tik op een tab: open venster eerst weg, dan pas naar boven; een andere tab wisselt altijd', () => {
  assert.equal(tikOpTab({ zelfde: true, vensterOpen: true }), 'venster');
  assert.equal(tikOpTab({ zelfde: true, vensterOpen: false }), 'boven');
  assert.equal(tikOpTab({ zelfde: false, vensterOpen: true }), 'wissel');
  assert.equal(tikOpTab({ zelfde: false, vensterOpen: false }), 'wissel');
});
