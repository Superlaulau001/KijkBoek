// De inlogcode is een los bestand, en op de website kan dat bij haperend internet niet aankomen (core/inlogcode.js, core/sessie.js). Dan mag de app niet doen
// alsof je bent uitgelogd, en niet stil ophouden met versturen. In een echte browser: tools/rooktest/website.mjs.
import './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

const { flags } = await import('../src/flags.js'); flags.accounts = true; flags.overzetten = false;
const { store } = await import('../src/core/store/index.js'), sessie = await import('../src/core/sessie.js'), { NOG_EENS } = await import('../src/core/inlogcode.js');
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js'), bezoek = await import('../src/core/bezoek.js');
document.querySelector('#sheet').hidden = true; NOG_EENS.ms = 15;
let poort = [], herladen = 0, website = false; sessie.opPoort(w => poort.push(w)); globalThis.fetch = async () => { if (!website) throw new TypeError('Failed to fetch'); return { ok: true } };
const server = nepServer({ user_id: 'acc-1' }), nepSb = { geefClient: () => ({}), bijAfgemeld: () => {}, ruimSessie: () => {}, bestaatNog: async () => null, sessieVan: async () => ({ id: 'acc-1' }), logUit: async () => ({ ok: true }) };
const wacht = ms => new Promise(r => setTimeout(r, ms)), tot = async f => { for (let i = 0; i < 400 && !f(); i++) await wacht(5); assert.ok(f(), String(f)) };
const zonderHerladen = async doe => { globalThis.location = { reload: () => { herladen++ } }; try { return await doe() } finally { delete globalThis.location } };

test('geen account: een fout, zodat main.js het uitlegt. Geen lege app zonder inlogscherm', async () => {
  await store.init(); await assert.rejects(sessie.startSessie({ laad: async () => { throw new TypeError('Failed to fetch') }, server: () => server }), /Failed to fetch/); assert.equal(poort.length, 0);
});

test('ingelogd: je films staan er gewoon, en zodra het bestand er is gaat het versturen vanzelf verder. Eén poging tegelijk', async () => {
  localStorage.setItem('kb-account', JSON.stringify({ id: 'acc-1', email: 'a@voorbeeld.nl' })); await store.init(); await store.films.put({ key: 'm550', id: 550, t: 'Fight Club', custom: false, rating: 80, watch: false, logs: [] });
  let vragen = 0, tegelijk = 0, meest = 0, stuk = true;
  const laad = async () => { vragen++; meest = Math.max(meest, ++tegelijk); await wacht(40); tegelijk--; if (stuk) throw new TypeError('Importing a module script failed.'); return nepSb };
  await sessie.startSessie({ laad, server: () => server }); assert.deepEqual([poort.length, sessie.ingelogd()?.id, store.films.has('m550')], [0, 'acc-1', true]);
  assert.deepEqual(await sessie.uitloggen(), { fout: 'offline' }, 'uitloggen kan nog niet: de sessie zou op het toestel blijven staan');
  assert.deepEqual([await sessie.wisAllesAccount(), await sessie.verwijderAccount()], [{ fout: 'mislukt' }, { fout: 'mislukt' }]); assert.equal(store.films.has('m550'), true);
  await tot(() => vragen >= 3); assert.equal(meest, 1); assert.equal(server.tabellen.films.size, 0);
  stuk = false; await tot(() => server.tabellen.films.size === 1); const n = vragen; await wacht(80); assert.equal(vragen, n, 'daarna is het klaar'); assert.equal(poort.length, 0);
});

test('Safari probeert zo\'n bestand niet nog eens zolang de pagina openstaat: dan één keer opnieuw laden, als de website er is', () => zonderHerladen(async () => {
  let vragen = 0, stuk = true; await sessie.startSessie({ laad: async () => { vragen++; if (stuk) throw new TypeError('Importing a module script failed.'); return nepSb }, server: () => server });
  await tot(() => vragen >= 3); assert.equal(herladen, 0, 'geen internet: dan stond je voor een lege pagina'); website = true; await tot(() => herladen === 1); const n = vragen; await tot(() => vragen >= n + 3); assert.equal(herladen, 1, 'geen kringetje'); stuk = false; await wacht(60);
}));

test('je keek rond zonder account en logt dan in: ook dan merkt de app het als je sessie wegvalt', async () => {
  localStorage.removeItem('kb-account'); flags.zonderAccount = true; bezoek.KAN.films = () => true; bezoek.beginBezoek(); await store.init(); poort = [];
  await sessie.startSessie({ laad: async () => { throw new TypeError('Failed to fetch') }, server: () => server }); assert.deepEqual([poort.length, bezoek.isBezoeker()], [0, true], 'kijken kan gewoon');
  let seintje = null; zetClientVoorTest({ auth: { onAuthStateChange: fn => { seintje = fn; return { data: { subscription: { unsubscribe() {} } } } }, getSession: async () => ({ data: { session: null }, error: null }) }, from: () => ({ select: async () => ({ data: [], error: null }) }) });
  await sessie.naInloggen({ id: 'acc-1', email: 'a@voorbeeld.nl' }); assert.equal(sessie.ingelogd()?.id, 'acc-1'); assert.ok(seintje, 'er wordt geluisterd');
  seintje('SIGNED_OUT', null); await tot(() => poort.length > 0); assert.equal(poort.at(-1).kwijt, true);
});
