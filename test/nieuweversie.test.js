// De balk 'Er is een nieuwe versie' (core/nieuweversie.js), en wat een tabblad doet als er in een ander tabblad op Bijwerken is geklikt (core/pwa.js).
import { mem } from './hulp/browser.js';
import { test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';

// een heel klein document: de balk, met zijn knoppen
let balken = []; const knop = () => ({ onclick: null });
globalThis.document.createElement = () => { const k = { '.usluit': knop(), '.uknop': knop() }, el = { kop: {}, setAttribute: (n, v) => { el.kop[n] = v }, querySelector: s => k[s], remove: () => { balken = balken.filter(b => b !== el) } }; return el };
globalThis.document.body.appendChild = el => balken.push(el);
const zoek = globalThis.document.querySelector; globalThis.document.querySelector = s => (s === '.update' ? balken[0] || null : s === '#sheet' ? { hidden: true } : zoek(s));
let nr = 0; const vers = () => import('../src/core/nieuweversie.js?' + ++nr);   // de balk onthoudt dat je hem wegklikte: elke test begint met een verse
beforeEach(() => { balken = []; mem.clear() });

test('website: de balk blijft staan tot je iets kiest, en komt er maar één keer', async () => {
  const { toonNieuweVersie } = await vers(); let gedaan = 0; toonNieuweVersie('Er is een <nieuwe> versie', () => { gedaan++ }); toonNieuweVersie('nog een', () => {});
  assert.equal(balken.length, 1); assert.match(balken[0].innerHTML, /Er is een &lt;nieuwe&gt; versie/); assert.equal(balken[0].kop.role, 'status'); balken[0].querySelector('.uknop').onclick(); assert.equal(gedaan, 1);
});

test('wegklikken: hij komt pas terug als je Fillem opnieuw opent', async () => {
  const { toonNieuweVersie } = await vers(); toonNieuweVersie('nieuw', () => {}); assert.match(balken[0].innerHTML, /class="usluit" aria-label="Sluiten"/); balken[0].querySelector('.usluit').onclick();
  toonNieuweVersie('nieuw', () => {}); assert.equal(balken.length, 0); (await vers()).toonNieuweVersie('nieuw', () => {}); assert.equal(balken.length, 1);
});

test('iOS-app te oud: ook over het inlogscherm heen, met een knop zodra we het adres van de App Store kennen', async () => {
  (await vers()).toonWerkBij(''); assert.match(balken[0].className, /\bapp\b/); assert.match(balken[0].innerHTML, /Werk de app bij/); assert.doesNotMatch(balken[0].innerHTML, /uknop/);
  balken = []; (await vers()).toonWerkBij('https://apps.apple.com/nl/app/id1'); assert.match(balken[0].innerHTML, /<a class="uknop" href="https:\/\/apps\.apple\.com\/nl\/app\/id1">Bijwerken<\/a>/);
});

test('op Bijwerken geklikt, maar de nieuwe neemt het niet over (er loopt nog iets via de oude): dan halen we hem zelf op', async () => {
  const { werkBij, OVERNEMEN_MS } = await import('../src/core/pwa.js?los'), gestuurd = []; let gehaald = 0; mock.timers.enable({ apis: ['setTimeout'] });
  werkBij({ waiting: { postMessage: x => gestuurd.push(x) } }, () => { gehaald++ }); mock.timers.tick(OVERNEMEN_MS - 1); assert.deepEqual([gestuurd, gehaald], [['SKIP_WAITING'], 0]); mock.timers.tick(1); assert.equal(gehaald, 1); mock.timers.reset();
});

test('in een ander tabblad bijgewerkt: dit tabblad laadt ook opnieuw, maar niet bij het allereerste bezoek', async () => {
  const { volgAnderTabblad } = await import('../src/core/pwa.js'), sw = controller => Object.assign(new EventTarget(), { controller }), tik = s => s.dispatchEvent(new Event('controllerchange')); let n = 0;
  const eerste = sw(null); volgAnderTabblad(eerste, () => { n++ }); tik(eerste); assert.equal(n, 0, 'de service worker is er net: er is niets veranderd');
  tik(eerste); assert.equal(n, 1, 'daarna wel'); const later = sw({}); volgAnderTabblad(later, () => { n++ }); tik(later); assert.equal(n, 2);
});
