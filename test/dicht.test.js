// De noodknop (core/dicht.js): websiteDicht voor de website, appDicht voor de iOS-app, nooit eeuwig opnieuw laden, en een open app kijkt vanzelf,
// hooguit eens per tien minuten. Hoe het blad eruitziet en dat de app er echt niet onder opstart: tools/rooktest/website.mjs en webkit/app.mjs.
import { test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';

mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1e12 });

const mem = new Map(); let vol = false;   // vol: true = er kan niets meer bij; een sleutel = zolang die er nog staat
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { if (vol === true || mem.has(vol)) throw new Error('vol'); mem.set(k, String(v)) }, removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {};
const doc = globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'visible' });
if (!('onLine' in navigator)) Object.defineProperty(navigator, 'onLine', { value: true, configurable: true, writable: true });
let geladen = 0; globalThis.location = { href: 'http://localhost/', reload: () => { geladen++ } };

const { flags } = await import('../src/flags.js'); flags.accounts = true;
const D = await import('../src/core/dicht.js'), { bewaardeRijen, haalVlaggen } = await import('../src/core/opafstand.js'), { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const rij = (aan, waarde = null) => ({ naam: 'websiteDicht', aan, waarde }), appRij = (aan, waarde = null) => ({ naam: 'appDicht', aan, waarde });
const zet = (...rijen) => mem.set('kb-vlaggen', JSON.stringify({ at: 1, rijen })), iosApp = () => { globalThis.Capacitor = { isNativePlatform: () => true } };
let server = [], gevraagd = 0, getekend = 0;
zetClientVoorTest({ from: () => ({ select: async () => { gevraagd++; return server ? { data: server, error: null } : { data: null, error: { message: 'offline' } } } }) });
D.opDicht(() => { getekend++ });
const wacht = () => new Promise(r => setTimeout(r, 15));
const zicht = s => { doc.visibilityState = s; doc.dispatchEvent(new Event('visibilitychange')) };
const terugInBeeld = async () => { zicht('hidden'); zicht('visible'); await wacht() };
const na = async ms => { mock.timers.tick(ms); await wacht() }, MINUUT = 60e3;
beforeEach(() => { geladen = gevraagd = getekend = 0; vol = false; server = []; mem.clear(); navigator.onLine = true; delete globalThis.Capacitor });

test('de website heeft websiteDicht en de iOS-app heeft appDicht: ze raken elkaar niet', async () => {
  const kijk = async (...rijen) => { let n = 0; server = rijen; await haalVlaggen({ bijDicht: () => { n++ } }); return [D.isDicht(), n] };
  assert.equal(D.isDicht(), false, 'nog niets bekend: gewoon open');
  assert.deepEqual([await kijk(rij(true)), await kijk(rij(false)), await kijk(appRij(true)), await kijk()], [[true, 1], [false, 0], [false, 0], [false, 0]], 'website');
  iosApp(); assert.deepEqual([await kijk(rij(true)), await kijk(appRij(true)), await kijk(appRij(false)), await kijk(appRij(true, '999.0')), await kijk(appRij(true, '1.0'))], [[false, 0], [true, 1], [false, 0], [true, 1], [false, 0]], 'iOS-app');
});

test('is de opslag vol, dan gaat er eerst iets van TMDB weg: anders ging de website niet dicht, en ook niet meer open', async () => {
  mem.set('kb-t-oud', '{"at":1}'); vol = 'kb-t-oud'; server = [rij(true)]; await haalVlaggen(); assert.equal(D.isDicht(), true); assert.equal(mem.has('kb-t-oud'), false);
});

test('dicht: het blad staat er meteen, en zodra de knop weer uit is laadt de website opnieuw', async () => {
  zet(rij(true)); server = null;
  await D.blijfDicht(); assert.deepEqual([getekend, geladen], [1, 0], 'geen internet: gewoon dicht');
  server = [rij(true)]; await terugInBeeld(); assert.equal(geladen, 0, 'nog steeds dicht');
  vol = true; server = [rij(false)]; await terugInBeeld(); assert.equal(geladen, 0, 'dit toestel kan niet onthouden dat hij open is: anders bleef hij eeuwig herladen');
  vol = false; await terugInBeeld(); assert.equal(geladen, 1); assert.deepEqual(bewaardeRijen(), [rij(false)]);
});

test('de knop is weer uit met de goede versie erbij: wie nog een oudere heeft, haalt één keer de nieuwste op. Staat die nog niet online, dan geen kringetje', async () => {
  const echt = globalThis.fetch; globalThis.fetch = async () => ({ ok: true });
  try {
    server = [rij(false, '999.0')]; await haalVlaggen({ bijOud: D.gaVerversen }); await na(5e3); assert.equal(geladen, 1);
    await haalVlaggen({ bijOud: D.gaVerversen }); await na(5e3); assert.equal(geladen, 1, 'na het laden is het nog steeds de oude'); server = [rij(false, '1.0')]; await haalVlaggen({ bijOud: D.gaVerversen }); await na(5e3); assert.equal(geladen, 1, 'deze is nieuw genoeg');
  } finally { globalThis.fetch = echt }
});

test('iOS-app: een te oude app gaat dicht, ook tijdens het gebruik, en vanzelf weer open als de rij weg is', async () => {
  iosApp(); server = [appRij(true, '999.0')]; await haalVlaggen({ bijDicht: D.gaDicht }); assert.deepEqual([geladen, getekend], [1, 0]);
  await D.blijfDicht(); assert.deepEqual([geladen, getekend, D.isDicht()], [1, 1, true], 'na het laden: het blad');
  server = []; await terugInBeeld(); assert.ok(geladen > 1); assert.equal(D.isDicht(), false);
});

test('de knop gaat aan terwijl de app open is: opnieuw laden, of anders het blad eroverheen', () => {
  zet(rij(true)); D.gaDicht(); assert.deepEqual([geladen, getekend], [1, 0]);
  mem.clear(); D.gaDicht(); assert.deepEqual([geladen, getekend], [1, 1], 'niets onthouden: dan zou hij na het laden weer opengaan');
});

test('het dichte blad kijkt ook vanzelf of de website weer open is', async () => {
  zet(rij(true)); server = [rij(true)]; await D.blijfDicht(); await na(D.KIJK_MS + MINUUT); assert.equal(geladen, 0);
  server = [rij(false)]; await na(D.KIJK_MS + MINUUT); assert.ok(geladen > 0);
});

test('de knop gaat aan terwijl je typt: eerst mag je je zin afmaken', async () => {
  zet(rij(true)); doc.dispatchEvent(new Event('input')); D.gaDicht();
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
  const n = begin(); if (app) { iosApp(); server = [appRij(true)] } await na(D.KIJK_MS - MINUUT); assert.equal(n.dicht, 0); await na(MINUUT); assert.equal(n.dicht, 1);
  await na(D.KIJK_MS - MINUUT); assert.equal(n.dicht, 1); await na(MINUUT); assert.equal(n.dicht, 2);
  navigator.onLine = false; await na(3 * D.KIJK_MS); assert.equal(n.dicht, 2, 'zonder internet niet'); navigator.onLine = true; await na(MINUUT); assert.equal(n.dicht, 3, 'maar daarna wel weer snel');
});
