// Kort geheugen voor TMDB-antwoorden (core/tmdb/geheugen.js) en de voorverbinding (core/tmdb/client.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maakGeheugen, DUUR } from '../src/core/tmdb/geheugen.js';

const klok = () => { let t = 1000; return { nu: () => t, verder: ms => { t += ms } } };

test('zelfde verzoek binnen 15 minuten komt uit het geheugen, daarna opnieuw', async () => {
  const k = klok(), g = maakGeheugen({ nu: k.nu }); let n = 0;
  const laad = async () => ({ n: ++n });
  assert.deepEqual(await g.haal('a', laad), { n: 1 });
  k.verder(DUUR - 1);
  assert.deepEqual(await g.haal('a', laad), { n: 1 });
  k.verder(2);
  assert.deepEqual(await g.haal('a', laad), { n: 2 });
  assert.equal(DUUR, 15 * 60e3);
});

test('twee gelijke verzoeken tegelijk worden één verzoek', async () => {
  const g = maakGeheugen(); let n = 0, los;
  const laad = () => { n++; return new Promise(r => { los = r }) };
  const a = g.haal('x', laad), b = g.haal('x', laad);
  await Promise.resolve(); los({ ok: 1 });
  assert.deepEqual(await a, { ok: 1 }); assert.deepEqual(await b, { ok: 1 });
  assert.equal(n, 1);
});

test('fouten worden niet bewaard', async () => {
  const g = maakGeheugen(); let n = 0;
  await assert.rejects(g.haal('f', async () => { n++; throw new Error('http 500') }));
  assert.deepEqual(await g.haal('f', async () => { n++; return { ok: 1 } }), { ok: 1 });
  assert.equal(n, 2);
});

test('aanpassen van een antwoord raakt het geheugen niet', async () => {
  const g = maakGeheugen(), laad = async () => ({ results: [1, 2] });
  const een = await g.haal('k', laad); een.results.push(3);
  assert.deepEqual(await g.haal('k', laad), { results: [1, 2] });
});

test('maximaal MAX antwoorden: de oudste gaat eerst weg', async () => {
  const g = maakGeheugen({ max: 2 }); let n = 0, laad = async () => ++n;
  await g.haal('a', laad); await g.haal('b', laad); await g.haal('a', laad); await g.haal('c', laad);
  assert.equal(g.grootte, 2);
  assert.equal(await g.haal('a', laad), 1);   // a was net gebruikt: blijft
  assert.equal(await g.haal('b', laad), 4);   // b was de oudste: opnieuw geladen
});
