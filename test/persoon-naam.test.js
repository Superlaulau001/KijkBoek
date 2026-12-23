// Een maker openen via een link (features/persoon): de naam staat niet in het adres, die komt van TMDB. Lukt dat niet meteen, dan alsnog zodra er weer internet is of
// je terugkomt in de app.
import { mem } from './hulp/browser.js';
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
mock.timers.enable({ apis: ['setInterval'] });   // anders houdt de klok van Start het proces open

const luister = {}; Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844 });
globalThis.addEventListener = document.addEventListener = (soort, fn) => { (luister[soort] ||= []).push(fn) };
const sein = soort => luister[soort].forEach(fn => fn({ type: soort })), wacht = (ms = 60) => new Promise(r => setTimeout(r, ms)), html = () => document.querySelector('#panel').innerHTML;
Object.defineProperty(navigator, 'onLine', { value: true, writable: true, configurable: true }); document.querySelector('#sheet').hidden = true;
mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, tmdbServer: true });
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js'); zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok' } } }) } });
let stuk = false; const gevraagd = [];
globalThis.fetch = async (url, opt) => {
  if (!navigator.onLine) throw new TypeError('Load failed');
  return new Response(JSON.stringify({ antwoorden: JSON.parse(opt.body).verzoeken.map(v => {
    gevraagd.push(v.pad); if (stuk) return { status: 503, fout: 'tmdb' }; const id = +v.pad.split('/')[2];
    if (id === 404) return { status: 404, fout: 'tmdb' };
    return { status: 200, at: Date.now(), data: /credits/.test(v.pad) ? { cast: [], crew: [] } : { id, name: 'Maker ' + id, profile_path: null } };
  }) }), { status: 200 });
};
const { store } = await import('../src/core/store/index.js'); await store.init();
await import('../src/features/persoon/index.js');
const { persoonVan } = await import('../src/features/persoon/actions.js'), { show, topS, closeSheet } = await import('../src/core/sheets.js');
const naam = () => html().match(/<h[12][^>]*>([^<]*)</)?.[1];

test('zonder internet: de naam komt zodra het internet terug is', async () => {
  navigator.onLine = false; sein('offline'); show(persoonVan('11')); await wacht(); assert.equal(topS().name, ''); assert.ok(!topS().onbekend, 'geen internet is niet: deze maker bestaat niet');
  navigator.onLine = true; sein('online'); await wacht(); assert.equal(topS().name, 'Maker 11'); assert.equal(naam(), 'Maker 11', 'en hij staat er'); closeSheet();
});

test('een storing: de naam komt als je terugkomt in de app; staat hij er al, dan vragen we niets meer', async () => {
  stuk = true; show(persoonVan('12')); await wacht(); assert.equal(topS().name, ''); stuk = false;
  const zicht = stand => { document.visibilityState = stand; sein('visibilitychange') };
  zicht('hidden'); zicht('visible'); await wacht(); assert.equal(naam(), 'Maker 12');
  const n = gevraagd.length; zicht('hidden'); zicht('visible'); await wacht(); assert.equal(gevraagd.length, n); closeSheet();
});

test('bestaat de maker niet, dan blijven we het niet proberen', async () => {
  show(persoonVan('404')); await wacht(); assert.equal(topS().onbekend, true); const n = gevraagd.filter(p => p === '/person/404').length;
  navigator.onLine = false; sein('offline'); navigator.onLine = true; sein('online'); await wacht(); assert.equal(gevraagd.filter(p => p === '/person/404').length, n); closeSheet();
});
