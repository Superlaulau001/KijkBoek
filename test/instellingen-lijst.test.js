// Instellingen als lijst (flags.instellingenLijst): welke regels er staan en wat er gekozen is, de pagina's erachter met hun adres, en uitloggen.
import { mem } from './hulp/browser.js';
import { nepServer } from './hulp/nepserver.js';
import { test, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
mock.timers.enable({ apis: ['setInterval'] });   // anders houdt een klok het proces open

Object.assign(globalThis, { screen: { width: 390, height: 844 }, window: globalThis, innerWidth: 390, innerHeight: 844, addEventListener() {}, CSS: { escape: s => s }, getComputedStyle: () => ({ getPropertyValue: () => '' }) });
const $ = s => document.querySelector(s); $('#sheet').hidden = true; $('#poort').hidden = true;
globalThis.fetch = async () => { throw new TypeError('geen netwerk in een test') };
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, vrienden: true, zonderAccount: true, meten: false, devBackup: false });
let profiel = null;
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: null } }) }, from: () => ({ select: () => ({ maybeSingle: async () => ({ data: profiel, error: null }) }) }), rpc: async () => ({ data: null, error: null }) });
const { store } = await import('../src/core/store/index.js'), { syncNow } = await import('../src/core/store/sync.js');
const { back, closeSheet, refreshSheet, show, topS } = await import('../src/core/sheets.js'), { plekVan, adresVan, adresVanKnop } = await import('../src/core/adressen.js');
const { registerTab } = await import('../src/core/router.js'), { CONTACT, VERSION } = await import('../src/app.config.js'), bezoek = await import('../src/core/bezoek.js');
await import('../src/features/instellingen/index.js'); await import('../src/features/mijnprofiel/index.js'); await import('../src/features/account/index.js'); await import('../src/features/bezoek/index.js');
registerTab({ id: 'zoek', view: () => '', order: 1, adres: { pad: '' } });
const { registerSettingsPart } = await import('../src/features/instellingen/logic.js'), { SERV } = await import('../src/core/diensten.js'), { vergeetMijnProfiel } = await import('../src/features/mijnprofiel/logic.js');
const { laadProfiel, vergeetProfiel } = await import('../src/core/gedeeld/profiel.js');

const html = () => $('#panel').innerHTML, wacht = (ms = 10) => new Promise(r => setTimeout(r, ms));
/** De regels zoals ze er staan: [['Taal', 'Nederlands'], …] */
const regels = () => html().split('<button class="irij').slice(1).map(s => [s.match(/irnaam">([^<]*)/)[1], s.match(/irwaarde">([^<]*)/)?.[1] ?? '']);
const waarde = naam => regels().find(r => r[0] === naam)?.[1], titel = () => html().match(/<h1>([^<]*)/)[1];
const film = (id, extra) => store.films.put({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: 80, watch: false, logs: [{ d: '2026-12-01', r: 80, rev: '', at: 1 }], ...extra });

before(async () => { await store.init(); mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: 'laura@test.invalid' })); await store.wisselNaar('acc-1') });
beforeEach(() => closeSheet());

test('alles staat op één scherm, met rechts wat er gekozen is', async () => {
  profiel = { id: 'acc-1', gebruikersnaam: 'laura', weergavenaam: 'Laura', openbaar: false, code: 'KX4P7TQM' }; await laadProfiel(); await film(1); await film(2); await film(3, { logs: [], rating: null, watch: true });
  show({ k: 'settings' });
  assert.deepEqual(regels(), [['Wie ziet je films', 'Alleen vrienden'], ['Streamingdiensten', 'Nog geen'], ['Taal', 'Nederlands'], ['Jouw code', 'KX4P-7TQM'], ['Je films en gegevens', '2 films'],
    ['Account', 'laura@test.invalid'], ['Over Fillem', 'Versie ' + VERSION], ['Uitloggen', '']]);
  assert.equal(html().split('irgroep').length - 1, 3, 'drie groepen, met een lijn ertussen');
});

test('komen er films bij, of koos je iets, dan staat dat er meteen. Veranderde er niets, dan blijft het scherm zoals het is', async () => {
  show({ k: 'settings' }); const voor = html(); refreshSheet(); assert.equal(html(), voor);
  await film(4); refreshSheet(); assert.equal(waarde('Je films en gegevens'), '3 films');
  show({ k: 'instelling', id: 'diensten' }); assert.equal(titel(), 'Streamingdiensten'); SERV.add(8); back(); assert.equal(waarde('Streamingdiensten'), '1 dienst'); SERV.clear();
});

test('op een ander toestel veranderd: je ziet het zodra je Instellingen opent, en ook op de pagina erachter', async t => {
  const echt = Date.now; let extra = 0; t.mock.method(Date, 'now', () => echt() + extra); const later = anders => { profiel = { ...profiel, ...anders }; extra += 60e3; closeSheet() };
  const keuze = () => html().split('role="radio" ').slice(1).find(s => /aria-checked="true"/.test(s.split('>')[0])).match(/irnaam">([^<]*)/)[1];
  profiel = { id: 'acc-1', gebruikersnaam: 'laura', weergavenaam: 'Laura', openbaar: false, code: 'KX4P7TQM' }; await laadProfiel();
  later({ openbaar: true, code: 'ZZZZ2222' }); show({ k: 'settings' }); await wacht(); assert.deepEqual([waarde('Wie ziet je films'), waarde('Jouw code')], ['Iedereen', 'ZZZZ-2222']);
  later({ openbaar: false }); show({ k: 'instelling', id: 'zichtbaar' }); assert.equal(keuze(), 'Iedereen'); await wacht(); assert.equal(keuze(), 'Alleen vrienden');
});

test('nog geen profiel: dan valt er niets te kiezen over wie je films ziet, en is er geen code', async () => {
  profiel = null; vergeetProfiel(); vergeetMijnProfiel(); await laadProfiel(); show({ k: 'settings' });
  assert.ok(!html().includes('Wie ziet je films') && !html().includes('Jouw code'));
});

test('elke pagina heeft een eigen adres, met Instellingen eronder. Een pagina die niet bestaat is er niet', () => {
  assert.deepEqual(plekVan('/instellingen').lagen.map(l => l.k), ['settings']);
  const taal = plekVan('/instellingen/taal'); assert.deepEqual(taal.lagen.map(l => [l.k, l.id]), [['settings', ''], ['instelling', 'taal']]); assert.equal(adresVan(taal), '/instellingen/taal');
  assert.equal(adresVanKnop({ instel: 'account' }), '/instellingen/account');
});

test('onder Over staan de zin van TMDB, het privacybeleid, de voorwaarden en het e-mailadres, elk één keer', () => {
  show({ k: 'instelling', id: 'over' });
  for (const deel of ['This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.', 'JustWatch', 'data-act="poortPrivacy"', 'data-act="poortVoorwaarden"', 'mailto:' + CONTACT]) assert.equal(html().split(deel).length - 1, 1, deel);
});

test('Beheer staat er alleen als er voor jou iets te beheren valt', () => {
  show({ k: 'settings' }); assert.equal(waarde('Beheer'), undefined);
  let aan = true; registerSettingsPart('beheer', () => (aan ? '<p>iets van beheer</p>' : '')); closeSheet(); show({ k: 'settings' }); assert.equal(waarde('Beheer'), '');
  show({ k: 'instelling', id: 'beheer' }); assert.match(html(), /iets van beheer/); assert.doesNotMatch(html(), />Scherm</, 'hoe dit toestel ervoor staat, zie je alleen tijdens het testen');
  flags.meten = true; closeSheet(); show({ k: 'instelling', id: 'beheer' }); assert.match(html(), />Scherm</); assert.match(html(), />Opslag</); flags.meten = false; aan = false;
});

test('uitloggen met iets dat nog niet verstuurd is: de regel waarschuwt, en doet dat niet meer zodra het verstuurd is', async () => {
  const server = nepServer({ user_id: 'acc-1' }), stop = store.koppelSync(server); await syncNow(); server.zetOffline(true); await film(5); await film(6); await syncNow().catch(() => {});
  try {
    show({ k: 'settings', uitWaarschuwing: 2 }); assert.match(html(), /class="irij hoog rood" data-act="uitloggen"/); assert.equal(waarde('Toch uitloggen'), ''); assert.match(html(), /wijzigingen staan nog niet op je account/);
    server.zetOffline(false); await syncNow(); await wacht(); assert.equal(waarde('Uitloggen'), ''); assert.doesNotMatch(html(), /Toch uitloggen/);
  } finally { await stop() }
});

test('zonder account zie je alleen Taal en Over; achter de rest staat waarom je een account nodig hebt', () => {
  bezoek.KAN.films = () => true; const was = mem.get('kb-account'); mem.delete('kb-account'); bezoek.beginBezoek();
  show({ k: 'settings' }); assert.deepEqual(regels().map(r => r[0]), ['Taal', 'Over Fillem']);
  show({ k: 'instelling', id: 'taal' }); assert.match(html(), /data-taal="en"/);
  show({ k: 'instelling', id: 'account' }); assert.doesNotMatch(html(), /accountVerwijderen/); assert.match(html(), /data-naar-poort="inloggen"/);
  mem.set('kb-account', was); bezoek.stopBezoek();
});
