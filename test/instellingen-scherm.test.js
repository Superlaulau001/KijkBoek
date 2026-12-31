// Het oude scherm van Instellingen (de noodrem, flags.instellingenLijst uit; de lijst: instellingen-lijst.test.js), terwijl er op de achtergrond iets verandert (een import die klaar is, films van een ander toestel), en de links onderaan.
import { mem } from './hulp/browser.js';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(globalThis, { screen: { width: 390, height: 844 }, window: globalThis, innerWidth: 390, innerHeight: 844, addEventListener() {}, getComputedStyle: () => ({ getPropertyValue: () => '' }) });
document.querySelector('#sheet').hidden = true; globalThis.fetch = () => new Promise(() => {});
mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, instellingenLijst: false });
const { store } = await import('../src/core/store/index.js'); await import('../src/features/instellingen/index.js');
const { show, closeSheet, refreshSheet, topS } = await import('../src/core/sheets.js');
const { t } = await import('../src/core/i18n/index.js'), { CONTACT } = await import('../src/app.config.js');
await import('../src/features/account/index.js');
const paneel = document.querySelector('#panel'), beeld = () => paneel.innerHTML;
const rij = naam => beeld().match(new RegExp(t('instellingen.' + naam) + '</span><b[^>]*>(\\d+)'))?.[1];
const film = id => store.films.put({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: 80, watch: false, logs: [{ d: '2026-12-01', r: 80, rev: '', at: 1 }] });

before(async () => { await store.init(); await store.wisselNaar('acc-1') });

test('komen er films bij terwijl Instellingen open staat, dan kloppen de aantallen meteen', async () => {
  await film(1); show({ k: 'settings' }); assert.equal(rij('filmsMetCijfer'), '1');
  await film(2); await film(3); refreshSheet(); assert.equal(rij('filmsMetCijfer'), '3'); assert.equal(rij('kijkbeurten'), '3');
});

test('veranderde er niets (alleen nieuwe posters), dan blijft het scherm staan zoals het is', () => {
  topS().confirm = true; const voor = beeld(); refreshSheet(); assert.equal(beeld(), voor); topS().confirm = false; closeSheet();
});

test('ingelogd staan het privacybeleid, de voorwaarden en het e-mailadres onderaan, elk één keer', () => {
  show({ k: 'settings' }); const html = beeld();
  for (const deel of ['data-act="poortPrivacy"', 'data-act="poortVoorwaarden"', 'mailto:' + CONTACT]) assert.equal(html.split(deel).length - 1, 1, deel);
  closeSheet();
});

test('bij Alles wissen staat wat er van je account weggaat, en wat blijft', () => {
  const zin = () => { show({ k: 'settings' }); const m = beeld().match(/data-act="wipe"[\s\S]*?<p class="small">([^<]*)<\/p>/)?.[1]; closeSheet(); return m };
  assert.match(zin(), /je films, cijfers, reviews, lijsten en profielfoto .*Je account zelf blijft bestaan\.$/); flags.vrienden = true;
  assert.match(zin(), /je films, cijfers, reviews, lijsten en profielfoto .*Je account blijft bestaan, met je gebruikersnaam, je vrienden en je berichten\.$/); flags.vrienden = false;
});
