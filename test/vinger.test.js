// Niet opnieuw tekenen zolang er een vinger op het scherm ligt (core/vinger.js). Dat de tik anders echt verloren gaat, en een venster
// halverwege blijft hangen, is op 22 december 2026 bewezen in de iPhone-simulator (iOS 27.2).
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { zodraLos, bewaakVinger, VINGER } from '../src/core/vinger.js';

mock.timers.enable({ apis: ['setTimeout'] });
const doc = new EventTarget(), doe = s => doc.dispatchEvent(new Event(s)), tik = ms => mock.timers.tick(ms);
bewaakVinger(doc);
const teller = () => { const f = () => { f.n++ }; f.n = 0; return f };

test('geen vinger op het scherm: meteen', () => { const f = teller(); zodraLos(f); assert.equal(f.n, 1) });

test('vinger op het scherm: pas na het loslaten, en hooguit één keer', () => {
  const f = teller(); doe('pointerdown'); zodraLos(f); zodraLos(f); tik(500); assert.equal(f.n, 0);
  doe('pointerup'); tik(VINGER.na - 1); assert.equal(f.n, 0, 'de klik komt vlak na het loslaten: nog even wachten');
  tik(1); assert.equal(f.n, 1);
  tik(5000); assert.equal(f.n, 1); zodraLos(f); assert.equal(f.n, 2);
});

test('bij de klik zelf is het wachten voorbij: wat je tik doet komt meteen, wat stond te wachten vlak erna', () => {
  const f = teller(), klik = teller(); doe('pointerdown'); zodraLos(f); doe('pointerup');
  doc.addEventListener('click', () => { assert.equal(f.n, 0, 'niet tekenen vóórdat de tik is afgehandeld'); zodraLos(klik) }, { once: true });
  doe('click'); assert.equal(klik.n, 1); tik(0); assert.equal(f.n, 1);
});

test('scrollen (de browser neemt de aanraking over): er kan weer getekend worden', () => {
  const f = teller(); doe('pointerdown'); zodraLos(f); doe('pointercancel'); tik(VINGER.na); assert.equal(f.n, 1);
});

test('het loslaten komt nooit binnen (de knop is toch weg): na hooguit 3 seconden gaat het verder', () => {
  const f = teller(); doe('pointerdown'); zodraLos(f); tik(VINGER.hooguit - 1); assert.equal(f.n, 0); tik(1); assert.equal(f.n, 1);
});

test('snel achter elkaar tikken: elke nieuwe vinger telt opnieuw', () => {
  const f = teller(); doe('pointerdown'); zodraLos(f); doe('pointerup'); tik(100); doe('pointerdown'); tik(100); assert.equal(f.n, 0);
  doe('pointerup'); tik(VINGER.na); assert.equal(f.n, 1);
});

test('een fout in het ene scherm houdt het andere niet tegen', () => {
  const f = teller(), stil = mock.method(console, 'error', () => {});
  doe('pointerdown'); zodraLos(() => { throw new Error('stuk') }); zodraLos(f); doe('pointerup'); tik(VINGER.na);
  assert.equal(f.n, 1); assert.equal(stil.mock.callCount(), 1); stil.mock.restore();
});
