// Snelkeuzes Studio en Filmreeks: vaste TMDB-id's (zoeken op naam gaf bij 'A24' en 'Lucasfilm' het verkeerde bedrijf).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STUDIOS, COLLS, vasteId } from '../src/features/zoeken/snelkeuzes.js';

test('A24 en Lucasfilm wijzen naar de juiste bedrijven', () => {
  const s = new Map(STUDIOS);
  assert.equal(s.get('A24'), 41077);       // niet 293354 (een ander 'A24', GB)
  assert.equal(s.get('Lucasfilm'), 1);     // niet 'Luna-Film'
});

test('elke snelkeuze heeft een naam en een unieke, positieve id', () => {
  for (const lijst of [STUDIOS, COLLS]) {
    const ids = lijst.map(([, id]) => id), namen = lijst.map(([n]) => n);
    assert.ok(lijst.every(([n, id]) => typeof n === 'string' && n && Number.isInteger(id) && id > 0));
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(new Set(namen).size, namen.length);
  }
});

test('vasteId: tekst met alleen cijfers wordt een getal, een zoekwoord niet', () => {
  assert.equal(vasteId('41077'), 41077);
  assert.equal(vasteId(41077), 41077);
  assert.equal(vasteId('christmas'), null);
  assert.equal(vasteId('A24'), null);
  assert.equal(vasteId(''), null);
});
