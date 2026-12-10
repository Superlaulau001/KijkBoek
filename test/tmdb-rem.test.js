// Centrale rem voor TMDB (core/tmdb/rem.js): hooguit max tegelijk, bij 429 wachten en opnieuw.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maakRem } from '../src/core/tmdb/rem.js';

const antwoord = (status, retryAfter) => ({ status, headers: { get: k => (k === 'Retry-After' ? retryAfter ?? null : null) } });

test('nooit meer dan max aanvragen tegelijk, en daarna gaan de wachtenden door', async () => {
  const rem = maakRem({ max: 2 });
  let tegelijk = 0, hoogste = 0;
  const klus = () => rem(async () => { tegelijk++; hoogste = Math.max(hoogste, tegelijk); await new Promise(r => setTimeout(r, 5)); tegelijk--; return antwoord(200) });
  const uit = await Promise.all(Array.from({ length: 7 }, klus));
  assert.equal(hoogste, 2);
  assert.equal(uit.length, 7);
  assert.equal(rem.bezig(), 0, 'alle plekken weer vrij');
  assert.equal(rem.wachtend(), 0);
});

test('429: wacht (Retry-After of 1, 2, 4 s) en probeert opnieuw; daarna het gewone antwoord', async () => {
  const wachttijden = []; let klok = 0;
  const rem = maakRem({ wacht: async ms => { wachttijden.push(ms); klok += ms }, nu: () => klok });
  const reeks = [antwoord(429, '3'), antwoord(429), antwoord(200)];
  const r = await rem(async () => reeks.shift());
  assert.equal(r.status, 200);
  assert.deepEqual(wachttijden, [3000, 2000], 'eerst Retry-After (3 s), dan 2^1 s');
});

test('blijft 429 komen, dan na de laatste poging gewoon 429 teruggeven (geen eindeloze lus)', async () => {
  let n = 0, klok = 0;
  const rem = maakRem({ pogingen: 2, wacht: async ms => { klok += ms }, nu: () => klok });
  const r = await rem(async () => { n++; return antwoord(429) });
  assert.equal(r.status, 429);
  assert.equal(n, 3, 'eerste keer + 2 nieuwe pogingen');
});

test('een fout (geen verbinding) geeft de plek vrij', async () => {
  const rem = maakRem({ max: 1 });
  await assert.rejects(rem(async () => { throw new TypeError('offline') }));
  const r = await rem(async () => antwoord(200));
  assert.equal(r.status, 200);
  assert.equal(rem.bezig(), 0);
});
