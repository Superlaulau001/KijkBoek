// De regel 'Scherm' in Instellingen (core/viewport.js, screenInfo; alleen met flags.meten): die stuur je mee als er iets scheef staat, dus
// er moet kloppen waar hij vandaan komt: de iOS-app, de website op het beginscherm, of de website in een browser.
import './hulp/browser.js';
import test from 'node:test';
import assert from 'node:assert/strict';

Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, scrollX: 0, scrollY: 0, addEventListener() {}, getComputedStyle: () => ({ paddingBottom: '34px' }) });
document.documentElement.style = { setProperty() {} };
globalThis.setTimeout = () => 0;   // de schermfixes die later nog eens kijken, hoeven hier niet

const laatste = async (hoe, { ios = false, beginscherm = false } = {}) => {
  if (ios) globalThis.Capacitor = { isNativePlatform: () => true }; else delete globalThis.Capacitor;
  Object.defineProperty(navigator, 'standalone', { value: beginscherm, configurable: true });
  try { return (await import('../src/core/viewport.js?' + hoe)).screenInfo().split(' · ').at(-1) } finally { delete globalThis.Capacitor }
};

test("de regel 'Scherm' zegt waar de app draait: iOS-app, beginscherm of browser", async () => {
  assert.equal(await laatste('ios', { ios: true }), 'iOS-app');
  assert.equal(await laatste('beginscherm', { beginscherm: true }), 'app');
  assert.equal(await laatste('browser'), 'web');
});
