// Staat Ontdek in het menu (teZien in features/ontdek/bron.js)? In de testversie altijd. In de App Store pas als er makers zijn, en dan vanzelf. Met de hele
// feature erbij en een nagebootste server; geen netwerk.
import { test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { mem } from './hulp/browser.js';
import { nepOntdek } from '../tools/rooktest/webkit/nepontdek.mjs';

const DAG = '2026-12-22', MIN = 60e3;
mock.timers.enable({ apis: ['Date', 'setTimeout'], now: Date.parse(DAG + 'T12:00:00Z') });
globalThis.window ??= { addEventListener() {} };
const { flags } = await import('../src/flags.js');
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const { T } = await import('../src/core/tmdb/client.js');
const { registerTab, navTabs } = await import('../src/core/router.js');
const { S, render, goTab, buildTab } = await import('../src/core/shell.js'), { closeSheet, show, topS } = await import('../src/core/sheets.js');
const { ONBEKEND, plekVan } = await import('../src/core/adressen.js');
const { KAN, beginBezoek, stopBezoek } = await import('../src/core/bezoek.js');
const { vergeetOntdek, bekendOntdek } = await import('../src/core/gedeeld/ontdek.js');
const { probeerWeer } = await import('../src/features/ontdek/bron.js'), { dispatch } = await import('../src/core/actions.js');
registerTab({ id: 'zoek', view() {}, order: 10, adres: { pad: '' } }); await import('../src/features/ontdek/index.js');

const GENOEG = nepOntdek(DAG), WEINIG = { ...GENOEG, films: GENOEG.films.slice(0, 2) };
let antwoord, vragen;   // antwoord: wat de server nu geeft, of null = storing
const even = async () => { for (let i = 0; i < 20; i++) await Promise.resolve() };
const menu = () => document.querySelector('#tabs').innerHTML.includes('data-tab="ontdek"'), pagina = () => document.querySelector('#v-ontdek').innerHTML;
/** Er gebeurt iets in de app, en daarna is het even rustig. */
const rustig = async (na = 0) => { mock.timers.tick(na); render(); mock.timers.tick(1500); mock.timers.tick(1); await even() };
beforeEach(() => {
  Object.assign(flags, { accounts: true, zonderAccount: true, ontdekNieuw: true, ontdekDemo: false, ontdekBekend: false, filmhuizen: false }); T.key = 'server';
  mem.set('kb-account', JSON.stringify({ id: 'acc-a' })); stopBezoek(); vergeetOntdek(); probeerWeer(); vragen = 0; antwoord = GENOEG; S.tab = 'zoek';
  zetClientVoorTest({ rpc: async naam => { assert.equal(naam, 'ontdek'); vragen++; return antwoord ? { data: antwoord, error: null } : { data: null, error: { code: '500', message: 'stuk' } } } });
});

test('de testversie: Ontdek staat er altijd, ook uitgelogd en zonder TMDB', () => {
  flags.ontdekNieuw = false; mem.delete('kb-account'); T.key = '';
  for (const vlag of ['ontdekDemo', 'ontdekBekend']) { flags[vlag] = true; render(); assert.ok(menu(), vlag); flags[vlag] = false }
});
test('de App Store zonder makers: geen knop, geen adres, en de app vraagt er ook niet om', async () => {
  flags.ontdekNieuw = false; await rustig(); assert.ok(!menu()); assert.deepEqual(navTabs().map(x => x.id), ['zoek']); assert.equal(vragen, 0);
  goTab('ontdek'); assert.equal(S.tab, 'zoek');
  for (const adres of ['/ontdek', '/maker-van-de-week']) assert.equal(plekVan(adres).lagen[0].k, ONBEKEND, adres);
});
test('zijn er makers, dan staat de knop er meteen: eerst lege vakken, dan de makers', async () => {
  render(); assert.ok(menu()); goTab('ontdek'); assert.match(pagina(), /mkwacht/); await even();
  assert.equal(vragen, 1); assert.match(pagina(), /fotonaam/); assert.ok(menu()); assert.equal(plekVan('/maker-van-de-week').lagen[0].k, 'makerWeek');
});
test('zijn het er te weinig, dan gaat de knop weg; komen er meer, dan is hij er vanzelf weer', async () => {
  antwoord = WEINIG; render(); buildTab('ontdek'); await even(); assert.ok(!menu(), 'te weinig'); assert.equal(vragen, 1);
  antwoord = GENOEG; await rustig(5 * MIN); assert.equal(vragen, 1, 'hooguit eens per 10 minuten'); assert.ok(!menu());
  await rustig(6 * MIN); assert.equal(vragen, 2); assert.ok(menu());
});
test('een link naar Ontdek werkt op een nieuw toestel, ook als je eerst nog moet inloggen', () => {
  mem.delete('kb-account'); assert.equal(plekVan('/ontdek').tab, 'ontdek'); assert.equal(plekVan('/maker-van-de-week').lagen[0].k, 'makerWeek');
  const was = KAN.films; KAN.films = () => true; beginBezoek(); render(); assert.ok(!menu(), 'rondkijken zonder account: de server geeft de makers dan niet'); KAN.films = was; stopBezoek();
});
test('de link naar de maker van de week, terwijl Ontdek nog niet geladen is: de pagina komt er vanzelf (keuring van 29 december 2026, 87)', async () => {
  const paneel = () => document.querySelector('#panel').innerHTML, sheet = document.querySelector('#sheet'), begin = async a => { closeSheet(); sheet.hidden = true; vergeetOntdek(); probeerWeer(); antwoord = a; S.tab = 'ontdek'; show({ k: 'makerWeek' }); render() };
  Object.assign(globalThis, { requestAnimationFrame: () => 0, cancelAnimationFrame() {} }); sheet.hidden = true;
  await begin(GENOEG); assert.match(paneel(), /mkwacht/, 'eerst lege vakken'); assert.match(paneel(), /data-act="back"/); await even(); assert.match(paneel(), /makerpagina/); assert.equal(topS().k, 'makerWeek');
  await begin(null); await even(); assert.match(paneel(), /data-act="ontdekWeer"/, 'een storing: met een knop'); antwoord = GENOEG; dispatch('ontdekWeer'); await even(); assert.match(paneel(), /makerpagina/);
  await begin(WEINIG); await even(); assert.equal(topS(), undefined, 'er zijn geen makers: dan is die pagina er niet');
});
test('lukt de eerste keer ophalen niet, dan een melding met een knop; wat er al was, blijft bij een storing staan', async () => {
  antwoord = null; render(); goTab('ontdek'); await even(); assert.match(pagina(), /data-act="ontdekWeer"/); assert.ok(menu()); assert.equal(bekendOntdek(), null);
  antwoord = GENOEG; probeerWeer(); render(); await even(); assert.match(pagina(), /fotonaam/);
  antwoord = null; mock.timers.tick(11 * MIN); render(); await even(); assert.equal(vragen, 3); assert.match(pagina(), /fotonaam/); assert.ok(menu());
});
