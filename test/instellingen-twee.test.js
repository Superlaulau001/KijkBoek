// Je streamingdiensten met twee toestellen (keuring 29 december 2026, nummers 93 en 94): kies je op je laptop andere, dan staat dat op je telefoon meteen goed.
import { mem } from './hulp/browser.js';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

Object.assign(globalThis, { screen: { width: 390, height: 844 }, window: globalThis, innerWidth: 390, innerHeight: 844, addEventListener() {}, getComputedStyle: () => ({ getPropertyValue: () => '' }) });
document.querySelector('#sheet').hidden = true; globalThis.fetch = () => new Promise(() => {});
mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js'); zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: null } }) } });
const { store } = await import('../src/core/store/index.js'); await import('../src/core/shell.js');   // eerst, net als in de app: het scherm hoort het dan vóór je diensten
await import('../src/features/instellingen/index.js');
const { show, closeSheet } = await import('../src/core/sheets.js'), { t } = await import('../src/core/i18n/index.js');
const { cacheSet } = await import('../src/core/cache.js'), { provKey } = await import('../src/core/diensten.js'), { flags } = await import('../src/flags.js');
const { handle } = await import('../src/core/actions.js');
/** De knop van een dienst die nog uit staat. Een tik past alleen die knop aan, niet het hele scherm. */
const knop = (nr, vinkje) => ({ dataset: { svc: String(nr) }, matches: () => vinkje, getAttribute: () => 'false', setAttribute() {}, querySelector: () => ({ classList: { add() {} } }), classList: { toggle: () => true } });
const beeld = () => document.querySelector('#panel').innerHTML, server = nepServer({ user_id: 'acc-1', start: Date.now(), loopt: true }), id = crypto.randomUUID();
let stop = () => {}; after(() => { closeSheet(); return stop() });   // ook als een test mislukt: anders houdt de sync hem open
/** Op het andere toestel kies je deze diensten, en dit toestel haalt dat op. */
const daar = async value => { await server.stuur('voorkeuren', [{ id, name: 'diensten', value, deleted_at: null }]); await store.syncNu(); await new Promise(r => setTimeout(r, 5)) };

before(async () => { await store.init(); await store.wisselNaar('acc-1'); stop = store.koppelSync(server); await store.syncNu() });

/** De lijst, en het oude scherm (de noodrem). dienst = wat er achter je diensten staat, diensten = het scherm waar je ze kiest. */
const SCHERMEN = [
  { waar: 'de lijst', lijst: true, dienst: () => beeld().match(/data-instel="diensten"[\s\S]*?irwaarde">([^<]*)/)?.[1], geen: 'geenDiensten', aantal: 'aantalDiensten', diensten: { k: 'instelling', id: 'diensten' } },
  { waar: 'het oude scherm', lijst: false, dienst: () => beeld().match(/data-act="services"[\s\S]*?<b[^>]*>([^<]*?) ›/)?.[1], geen: 'nietGekozen', aantal: 'aantalGekozen', diensten: { k: 'services' } }
];
for (const s of SCHERMEN) test(`${s.waar}: hoeveel diensten je koos`, async () => {
  flags.instellingenLijst = s.lijst; cacheSet(provKey(), null); await daar([]);
  show({ k: 'settings' }); assert.equal(s.dienst(), t('instellingen.' + s.geen)); await daar([8, 337]); assert.equal(s.dienst(), t('instellingen.' + s.aantal, { n: 2 })); closeSheet();
});

for (const s of SCHERMEN) test(`${s.waar}, waar je ze kiest: wat aan staat`, async () => {
  flags.instellingenLijst = s.lijst; await daar([8, 337]); cacheSet(provKey(), { at: Date.now(), l: [[8, 'Netflix', '', 1], [337, 'Disney Plus', '', 2], [119, 'Prime', '', 3]] });
  const aan = () => (beeld().match(/<button[^>]*data-svc="\d+"[^>]*>/g) || []).filter(b => /aria-(pressed|checked)="true"/.test(b)).map(b => +/data-svc="(\d+)"/.exec(b)[1]);
  show(s.diensten); assert.deepEqual(aan(), [8, 337]); await daar([8]); assert.deepEqual(aan(), [8]); await daar([8, 119]); assert.deepEqual(aan(), [8, 119]); closeSheet();
});

for (const s of SCHERMEN) test(`${s.waar}: je tikt een dienst aan, en op je andere toestel gaat hij weer uit`, async () => {
  flags.instellingenLijst = s.lijst; await daar([8]); show(s.diensten); const p = document.querySelector('#panel'), stond = p.innerHTML;
  p.innerHTML = 'zoals je tik het achterliet'; handle(knop(119, s.lijst), {}); await store.syncNu(); assert.deepEqual(store.prefs.get('diensten'), [8, 119]);
  await daar([8]); assert.equal(p.innerHTML, stond, 'het vinkje staat er weer zoals het bewaard is'); closeSheet();
});
