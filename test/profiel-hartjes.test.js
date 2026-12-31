// Je profiel als je hartjes gaf voordat je iets op 'Gezien' zette. Keuring 29 december 2026, nummer 85: je zag ze dan nergens, maar ze telden wel mee voor de vier.
import './hulp/browser.js';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(globalThis, { screen: { width: 390, height: 844 }, window: globalThis, innerWidth: 390, innerHeight: 844, addEventListener() {}, getComputedStyle: () => ({ getPropertyValue: () => '' }) });
document.createElement = () => ({ addEventListener() {}, click() {} }); document.body.append = () => {};   // het bestandsveld van mij-acties.js
const { store } = await import('../src/core/store/index.js'), { S } = await import('../src/core/shell.js'); await import('../src/features/profiel/index.js');
const { viewProfiel } = await import('../src/features/profiel/screen.js');
const beeld = () => { S.cv = 'profiel'; const leeg = () => ({ innerHTML: '', childNodes: [] }), vak = { ...leeg(), children: [leeg(), leeg()] }; viewProfiel({ querySelector: q => (q === '.pdeel' ? vak : leeg()) }); return vak.innerHTML };
const film = (id, wat) => store.films.put({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: null, watch: false, logs: [], ...wat });
before(() => store.init());

test('nog niets gezien, wel twee hartjes: je favorieten staan er, met de weg naar je eerste film eronder', async () => {
  assert.doesNotMatch(beeld(), /class="pfav"/, 'niets gekozen: alleen de uitleg'); assert.match(beeld(), /Nog geen films/);
  await film(1, { fav: 5 }); await film(2, { fav: 6 }); const html = beeld();
  assert.deepEqual([...html.matchAll(/data-open="(\d+)"/g)].map(m => m[1]), ['1', '2']); assert.match(html, /Nog geen films/); assert.ok(html.indexOf('class="pfav"') < html.indexOf('Nog geen films'));
  assert.equal(html.split('class="pleeg"').length - 1, 2, 'nog twee lege plekken'); assert.doesNotMatch(html, /class="pleeg" data-cv/, "bij 'Films' staat nog niets: naar zoeken");
  await film(3, { logs: [{ d: '2026-12-01', r: 80, rev: '', at: 1 }] }); assert.match(beeld(), /class="pleeg" data-cv="films"/); assert.doesNotMatch(beeld(), /Nog geen films/);
});
