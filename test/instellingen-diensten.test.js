// Het scherm 'Mijn streamingdiensten' (features/instellingen) als TMDB geen lijst geeft. Op 25 december 2026 kwam er voor Nederland een lege lijst terug. Het
// scherm vroeg hem dan bij het tekenen meteen weer, en de hele app stond stil.
import { mem } from './hulp/browser.js';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(globalThis, { screen: { width: 390, height: 844 }, window: globalThis, innerWidth: 390, innerHeight: 844, addEventListener() {} });
document.querySelector('#sheet').hidden = true;
let lijst = [], gevraagd = 0, params = null;
globalThis.fetch = async (url, opt) => {
  const v = String(url).includes('/functions/v1/tmdb') && opt?.body ? JSON.parse(opt.body).verzoeken : [];
  const om = v.filter(x => x.pad === '/watch/providers/movie'); gevraagd += om.length; if (om.length) params = om[0].params;
  if (!v.length || gevraagd > 20) return new Promise(() => {});   // zit er toch weer een lus in, dan faalt de test in plaats van dat hij blijft hangen
  return new Response(JSON.stringify({ antwoorden: v.map(() => ({ status: 200, at: Date.now(), data: { results: lijst } })) }), { status: 200 });
};
const kopie = globalThis.structuredClone; let kopieen = 0;
globalThis.structuredClone = (...a) => { if (++kopieen > 200) throw new Error('lus'); return kopie(...a) };
mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, tmdbServer: true, tmdbUit: false });
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok' } } }) } });
const { store } = await import('../src/core/store/index.js'); await import('../src/features/instellingen/index.js');
const { T } = await import('../src/core/tmdb/client.js'), { show, closeSheet } = await import('../src/core/sheets.js'), { dispatch } = await import('../src/core/actions.js');
const { cacheKeys, cacheDel } = await import('../src/core/cache.js'), { setSetting } = await import('../src/core/settings.js');
const beeld = () => document.querySelector('#panel').innerHTML, even = () => new Promise(r => setTimeout(r, 120));
const DRIE = [[8, 'Netflix', 1], [337, 'Disney Plus', 2], [1899, 'HBO Max', 3]].map(([provider_id, provider_name, display_priority]) => ({ provider_id, provider_name, display_priority, logo_path: '/a.jpg' }));
const open = async () => { closeSheet(); gevraagd = 0; for (const k of cacheKeys('kb-t-provlist')) cacheDel(k); show({ k: 'services' }); await even() };

before(async () => { await store.init(); T.key = 'server' });

test('een lege lijst: één keer gevraagd, met een knop om het nog eens te proberen', async () => {
  lijst = []; await open(); assert.equal(gevraagd, 1); assert.match(beeld(), /data-act="dienstenOpnieuw"/); assert.doesNotMatch(beeld(), /svcgrid/);
  dispatch('dienstenOpnieuw'); await even(); assert.equal(gevraagd, 2, 'de knop vraagt het echt opnieuw'); assert.match(beeld(), /data-act="dienstenOpnieuw"/);
  lijst = DRIE; dispatch('dienstenOpnieuw'); await even(); assert.equal(gevraagd, 3); assert.match(beeld(), /Netflix[^]*Disney Plus[^]*HBO Max/);
});

test('je land gaat mee, je taal niet: zo staat het in het privacybeleid (keuring 29 december 2026, nummer 67)', async () => {
  for (const taal of ['nl', 'en']) { setSetting('taal', taal); lijst = DRIE; await open(); assert.equal(gevraagd, 1); assert.deepEqual([params.watch_region, params.language ?? 'en-US'], ['NL', 'en-US'], taal) }
});

test('past de lijst niet op het toestel, dan blijft hij het ook niet vragen', async () => {
  const zet = localStorage.setItem; localStorage.setItem = (k, v) => { if (k.startsWith('kb-t-provlist')) throw new Error('vol'); zet(k, v) };
  try { lijst = DRIE; await open(); assert.equal(gevraagd, 1); assert.match(beeld(), /data-act="dienstenOpnieuw"/) } finally { localStorage.setItem = zet }
  await open(); assert.match(beeld(), /Netflix/); closeSheet();
});
