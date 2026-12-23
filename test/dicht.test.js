// De noodknop van de website (core/dicht.js): alleen op de website, nooit eeuwig opnieuw laden, en een open tabblad kijkt hooguit eens per tien minuten.
// Hoe het blad eruitziet en dat de app er echt niet onder opstart: tools/rooktest/website.mjs.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map(); let vol = false;
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { if (vol) throw new Error('vol'); mem.set(k, String(v)) }, removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {};
const doc = globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'visible' });
let geladen = 0; globalThis.location = { href: 'http://localhost/', reload: () => { geladen++ } };

const { flags } = await import('../src/flags.js'); flags.accounts = true;
const D = await import('../src/core/dicht.js'), { bewaardeRijen } = await import('../src/core/opafstand.js'), { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const rij = aan => ({ naam: 'websiteDicht', aan, waarde: null });
let server = [], gevraagd = 0, getekend = 0;
zetClientVoorTest({ from: () => ({ select: async () => { gevraagd++; return server ? { data: server, error: null } : { data: null, error: { message: 'offline' } } } }) });
D.opDicht(() => { getekend++ });
const wacht = () => new Promise(r => setTimeout(r, 15));
const terugInBeeld = async () => { for (const s of ['hidden', 'visible']) { doc.visibilityState = s; doc.dispatchEvent(new Event('visibilitychange')) } await wacht() };
beforeEach(() => { geladen = gevraagd = getekend = 0; vol = false; server = []; mem.clear(); delete globalThis.Capacitor });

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

test('een tabblad dat open blijft staan kijkt opnieuw als je terugkomt, hooguit eens per tien minuten', async () => {
  const echt = Date.now; let nu = echt(), dicht = 0; Date.now = () => nu;
  try {
    D.bewaakVlaggen({ bijDicht: () => { dicht++ } }); server = [rij(true)];
    const vorige = gevraagd; await terugInBeeld(); const naEen = gevraagd - vorige;   // (het blad van de test hierboven kijkt ook nog mee)
    nu += D.KIJK_MS; await terugInBeeld(); assert.equal(gevraagd - vorige - naEen, naEen + 1); assert.equal(dicht, 1);
    await terugInBeeld(); assert.equal(dicht, 1, 'niet meteen nog een keer');
  } finally { Date.now = echt }
});
