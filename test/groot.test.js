// Groot scherm (core/groot.js, core/muis.js): wanneer het aan staat, hoeveel posters er naast elkaar passen, en de muis.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flags } from '../src/flags.js';

let nr = 0;
/** core/groot.js vers laden in een venster van zo breed; ios = in de app. */
async function laad(breed, { vlag = true, ios = false } = {}) {
  const klassen = new Set(), oud = [globalThis.document, globalThis.matchMedia, globalThis.Capacitor, flags.grootScherm];
  globalThis.document = { documentElement: { classList: { add: k => klassen.add(k) } } };
  globalThis.matchMedia = vraag => ({ matches: breed >= +(vraag.match(/min-width: (\d+)px/)?.[1] ?? 1e9), addEventListener() {} });
  if (ios) globalThis.Capacitor = { isNativePlatform: () => true };
  flags.grootScherm = vlag;
  try { return { ...(await import(`../src/core/groot.js?${++nr}`)), klassen } }
  finally { [globalThis.document, globalThis.matchMedia, globalThis.Capacitor] = oud; flags.grootScherm = oud[3]; if (!oud[0]) delete globalThis.document; if (!oud[2]) delete globalThis.Capacitor }
}

test('groot scherm: vanaf 700 breed het menu links, vanaf 1100 twee dingen naast elkaar', async () => {
  for (const [breed, groot, laptop, naast] of [[390, false, false, 3], [699, false, false, 3], [700, true, false, 4], [820, true, false, 4], [1100, true, true, 6], [1440, true, true, 6], [1700, true, true, 8]]) {
    const g = await laad(breed); assert.deepEqual([g.isGroot(), g.isLaptop(), g.kolommen()], [groot, laptop, naast], breed + ' breed');
  }
});

test('groot scherm: met de vlag uit en in de iOS-app is alles klein, hoe breed het ook is', async () => {
  const uit = await laad(1440, { vlag: false }); assert.deepEqual([uit.isGroot(), uit.isLaptop(), uit.kolommen(), uit.klassen.size, uit.metMuis()], [false, false, 3, 0, false]);
  assert.ok((await laad(1440)).klassen.has('groot'));
  const ipad = await laad(1024, { ios: true }); assert.deepEqual([ipad.isGroot(), ipad.kolommen(), ipad.klassen.size], [false, 3, 0], 'de iOS-app blijft zoals hij is');
});

test('de blokken van een lange lijst passen in elk rooster: geen gaten', async () => {
  const { VENSTER } = await import('../src/core/venster.js');
  for (const breed of [390, 820, 1440, 1920]) assert.equal(VENSTER.blok % (await laad(breed)).kolommen(), 0, breed + ' breed');
});
