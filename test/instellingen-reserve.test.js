// Instellingen op een toestel waar de gewone opslag (IndexedDB) niet werkt. Eigen bestand: dat staat vast zodra de opslag start.
// Keuring 29 december 2026, nummer 86: er kwam meteen 'Op dit toestel, beschermd' overheen.
import './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(globalThis, { screen: { width: 390, height: 844 }, window: globalThis, innerWidth: 390, innerHeight: 844, addEventListener() {}, getComputedStyle: () => ({ getPropertyValue: () => '' }) });
indexedDB.open = () => { throw new Error('IndexedDB doet het niet') };
Object.defineProperty(navigator, 'storage', { value: { persisted: async () => true, persist: async () => true }, configurable: true });
const { store } = await import('../src/core/store/index.js'); await import('../src/features/instellingen/index.js');
const { show, closeSheet } = await import('../src/core/sheets.js'), { flags } = await import('../src/flags.js');

/** In de lijst staat het op de pagina Beheer, op het oude scherm (de noodrem) meteen bovenaan. */
for (const [waar, lijst, scherm] of [['de lijst', true, { k: 'instelling', id: 'beheer' }], ['het oude scherm', false, { k: 'settings' }]])
  test(`${waar}: de app zegt eerlijk dat hij de reserve-opslag gebruikt, ook als de browser zegt dat opslag beschermd is`, async () => {
    Object.assign(flags, { instellingenLijst: lijst, meten: true }); await store.init(); assert.equal(store.status().opslag, 'reserve');
    const regel = document.querySelector('#pers'); regel.textContent = 'staat er al'; show(scherm); assert.match(document.querySelector('#panel').innerHTML, /Reserve-opslag/);
    await new Promise(r => setTimeout(r, 20)); assert.equal(regel.textContent, 'staat er al'); closeSheet();
  });
