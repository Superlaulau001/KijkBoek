// De noodknop van de website (core/dicht.js): alleen op de website, nooit eeuwig opnieuw laden, en een open app kijkt vanzelf, hooguit eens per tien minuten.
// Hoe het blad eruitziet en dat de app er echt niet onder opstart: tools/rooktest/website.mjs.
import { test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';

mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1e12 });

const mem = new Map(); let vol = false;
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { if (vol) throw new Error('vol'); mem.set(k, String(v)) }, removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {};
const doc = globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'visible' });
if (!('onLine' in navigator)) Object.defineProperty(navigator, 'onLine', { value: true, configurable: true, writable: true });
let geladen = 0; globalThis.location = { href: 'http://localhost/', reload: () => { geladen++ } };

const { flags } = await import('../src/flags.js'); flags.accounts = true;
const D = await import('../src/core/dicht.js'), { bewaardeRijen } = await import('../src/core/opafstand.js'), { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const rij = aan => ({ naam: 'websiteDicht', aan, waarde: null });
let server = [], gevraagd = 0, getekend = 0;
zetClientVoorTest({ from: () => ({ select: async () => { gevraagd++; return server ? { data: server, error: null } : { data: null, error: { message: 'offline' } } } }) });
D.opDicht(() => { getekend++ });
const wacht = () => new Promise(r => setTimeout(r, 15));
const zicht = s => { doc.visibilityState = s; doc.dispatchEvent(new Event('visibilitychange')) };
const terugInBeeld = async () => { zicht('hidden'); zicht('visible'); await wacht() };
const na = async ms => { mock.timers.tick(ms); await wacht() }, MINUUT = 60e3;
beforeEach(() => { geladen = gevraagd = getekend = 0; vol = false; server = []; mem.clear(); navigator.onLine = true; delete globalThis.Capacitor });

test('alleen op de website, en alleen als de vlag aan staat', () => {
  flags.websiteDicht = false; assert.equal(D.isDicht(), false);
  flags.websiteDicht = true; assert.equal(D.isDicht(), true);
  globalThis.Capacitor = { isNativePlatform: () => true }; assert.equal(D.isDicht(), false, 'de iOS-app gaat gewoon open');
  D.gaDicht(); assert.deepEqual([geladen, getekend], [0, 0], 'en merkt er ook tijdens het gebruik niets van');
  flags.websiteDicht = false;
});

test('dicht: het blad staat er meteen, en zodra de knop weer uit is laadt de website opnieuw', async () => {
  mem.set('kb-vlaggen', JSON.stringify({ at: 1, rijen: [rij(true)] })); server = null;
  await D.blijfDicht(); assert.deepEqual([getekend, geladen], [1, 0], 'geen internet: gewoon dicht');
  server = [rij(true)]; await terugInBeeld(); assert.equal(geladen, 0, 'nog steeds dicht');
  vol = true; server = [rij(false)]; await terugInBeeld(); assert.equal(geladen, 0, 'dit toestel kan niet onthouden dat hij open is: anders bleef hij eeuwig herladen');
  vol = false; await terugInBeeld(); assert.equal(geladen, 1); assert.deepEqual(bewaardeRijen(), [rij(false)]);
});

test('de knop gaat aan terwijl de app open is: opnieuw laden, of anders het blad eroverheen', () => {
  mem.set('kb-vlaggen', JSON.stringify({ at: 1, rijen: [rij(true)] })); D.gaDicht(); assert.deepEqual([geladen, getekend], [1, 0]);
  mem.clear(); D.gaDicht(); assert.deepEqual([geladen, getekend], [1, 1], 'niets onthouden: dan zou hij na het laden weer opengaan');
});

test('het dichte blad kijkt ook vanzelf of de website weer open is', async () => {
  mem.set('kb-vlaggen', JSON.stringify({ at: 1, rijen: [rij(true)] })); server = [rij(true)]; await D.blijfDicht(); await na(D.KIJK_MS + MINUUT); assert.equal(geladen, 0);
  server = [rij(false)]; await na(D.KIJK_MS + MINUUT); assert.ok(geladen > 0);
});

test('de knop gaat aan terwijl je typt: eerst mag je je zin afmaken', async () => {
  mem.set('kb-vlaggen', JSON.stringify({ at: 1, rijen: [rij(true)] })); doc.dispatchEvent(new Event('input')); D.gaDicht();
  await na(5e3); assert.deepEqual([geladen, getekend], [0, 0]); await na(MINUUT); assert.equal(geladen, 1);
});

/** Hoe vaak er gekeken is door wat deze test begon: de bladen en tabbladen van de tests hierboven kijken ook nog mee. */
const begin = () => { const n = { dicht: 0 }; server = [rij(true)]; D.bewaakVlaggen({ bijDicht: () => { n.dicht++ } }); return n };

test('een tabblad dat open blijft staan kijkt opnieuw als je terugkomt, hooguit eens per tien minuten', async () => {
  const n = begin(); await terugInBeeld(); assert.equal(n.dicht, 0);
  zicht('hidden'); await na(D.KIJK_MS); assert.equal(n.dicht, 0, 'niet zolang je hem niet ziet'); zicht('visible'); await wacht(); assert.equal(n.dicht, 1);
  await terugInBeeld(); assert.equal(n.dicht, 1, 'niet meteen nog een keer');
});

for (const app of [false, true]) test(`laat je Fillem in beeld staan, dan kijkt hij vanzelf, ook hooguit eens per tien minuten (${app ? 'iOS-app' : 'website'})`, async () => {
  if (app) globalThis.Capacitor = { isNativePlatform: () => true };
  const n = begin(); await na(D.KIJK_MS - MINUUT); assert.equal(n.dicht, 0); await na(MINUUT); assert.equal(n.dicht, 1);
  await na(D.KIJK_MS - MINUUT); assert.equal(n.dicht, 1); await na(MINUUT); assert.equal(n.dicht, 2);
  navigator.onLine = false; await na(3 * D.KIJK_MS); assert.equal(n.dicht, 2, 'zonder internet niet'); navigator.onLine = true; await na(MINUUT); assert.equal(n.dicht, 3, 'maar daarna wel weer snel');
});
