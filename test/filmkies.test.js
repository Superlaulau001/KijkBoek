// Een film zoeken om te sturen (features/chat/filmkies-screen.js). Lukt het zoeken niet, dan hoort dat er te staan, met een knop: anders denk je dat de film
// niet bestaat (keuring 29 december 2026, nummer 13). Nep-server, geen netwerk; de films zijn verzonnen.
import './hulp/browser.js';
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';

const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, tmdbServer: true, vrienden: true, chat: true });
localStorage.setItem('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { beeld, druk, internet, show, tekst, typ, zien } = await import('./hulp/groepscherm.js');   // als eerste: die vangt op waar de app naar luistert
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok-1' } } }), onAuthStateChange() {} } });

const FILMS = ['Zuidwester', 'Zuiderlicht', 'Negen lepels'].map((title, i) => ({ id: i + 1, title, original_title: title, release_date: '2026-01-01' }));
let storing = false; const vragen = [];
globalThis.fetch = async (url, opt = {}) => {
  if (!opt.body) return new Response('nee', { status: 404 });
  const verzoeken = JSON.parse(opt.body).verzoeken; vragen.push(...verzoeken.filter(v => v.pad === '/search/movie').map(v => v.params.query));
  if (storing) return new Response('{"fout":"druk"}', { status: 503 });
  return new Response(JSON.stringify({ antwoorden: verzoeken.map(v => (v.pad === '/search/movie'
    ? { status: 200, data: { page: 1, results: FILMS.filter(f => f.title.toLowerCase().includes(v.params.query)), total_pages: 1 }, at: Date.now() } : { status: 200, data: { results: [] }, at: Date.now() })) }), { status: 200 });
};
const { addTexts } = await import('../src/core/i18n/index.js');
for (const f of ['chat', 'zoeken', 'vrienden']) addTexts('nl', (await import(`../src/features/${f}/nl.json`, { with: { type: 'json' } })).default, f);
await import('../src/features/chat/gesprek-actions.js');
const { OPNIEUW_NA, _wis } = await import('../src/features/zoeken/titels.js'), { store } = await import('../src/core/store/index.js');

const uit = () => document.querySelector('#fk-uit'), vak = () => tekst(uit().innerHTML);
const wacht = ms => new Promise(r => setTimeout(r, ms));
async function tot(fn, wat) { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > 4000) throw new Error(`duurde te lang (${wat}): ${vak()}`); await wacht(10) } }
/** Tikken op een knop die in het vak onder het zoekveld staat (dat wordt los bijgewerkt). */
async function tikInVak(naam) { document.querySelector('#panel').innerHTML = uit().innerHTML; await druk(naam) }
function begin() { _wis(); vragen.length = 0; storing = false; uit().innerHTML = ''; show({ k: 'filmKies' }) }

test('een storing: dat staat er, met een knop om het opnieuw te proberen', async () => {
  begin(); storing = true; await typ('fk-zoek', 'zuid'); assert.match(vak(), /Zoeken…/);
  await tot(() => !/Zoeken…/.test(vak()), 'de fout'); assert.match(vak(), /Zoeken lukte even niet\./); assert.doesNotMatch(vak(), /Niets gevonden/);
  storing = false; await tikInVak('filmsWeer'); assert.match(vak(), /Zoeken…/, 'je ziet dat hij weer bezig is');
  await tot(() => /Zuidwester/.test(vak()), 'opnieuw'); assert.match(vak(), /Zuiderlicht/); assert.doesNotMatch(vak(), /lukte even niet/);
});

test('staat er al een film van jezelf, dan zie je ook dat de rest ontbreekt', async () => {
  await store.init(); await store.films.put({ key: '900', id: 900, t: 'Zuidpool', watch: true, watchAt: 1, logs: [], tags: [] }); begin(); storing = true; await typ('fk-zoek', 'zuidpo');
  await tot(() => /lukte even niet/.test(vak()), 'de fout'); assert.match(vak(), /Zuidpool/); assert.match(uit().innerHTML, /data-act="filmsWeer"/);
  await internet(false); await typ('fk-zoek', 'zuidp'); assert.match(vak(), /Zuidpool.*Geen internet\. Je zoekt nu alleen in je eigen films\./); assert.doesNotMatch(uit().innerHTML, /data-act="filmsWeer"/, 'zonder internet helpt die knop niet'); await internet(true);
});

test('komt het internet terug, of kom je terug in de app, dan zoekt hij vanzelf verder', async t => {
  begin(); await internet(false); await typ('fk-zoek', 'negen'); assert.match(vak(), /Geen internet/); await wacht(300); assert.deepEqual(vragen, []);
  await internet(true); await tot(() => /Negen lepels/.test(vak()), 'weer internet');
  begin(); storing = true; await typ('fk-zoek', 'zuider'); await tot(() => /lukte even niet/.test(vak()), 'de fout'); storing = false;
  await zien(false); await zien(true); assert.match(vak(), /lukte even niet/, 'net mislukt: niet meteen weer');
  const nu = Date.now(); t.mock.method(Date, 'now', () => nu + OPNIEUW_NA + 1); await zien(false); await zien(true); t.mock.restoreAll(); await tot(() => /Zuiderlicht/.test(vak()), 'terug in de app');
});

test('zonder internet vind je je films ook als je de titel net anders typt', async () => {
  await store.films.putMany([{ key: '901', id: 901, t: 'Super-Hond', watch: true, watchAt: 1, logs: [], tags: [] }, { key: 'c902', id: 902, t: 'Super-Hond thuis', custom: true, watch: false, logs: [], tags: [] }]);
  begin(); await internet(false); await typ('fk-zoek', 'superhond'); assert.match(vak(), /Super-Hond/); assert.doesNotMatch(vak(), /thuis/, 'een zelf toegevoegde film bestaat alleen bij jou'); await internet(true);
});

test('bestaat hij echt niet, dan staat dat er', async () => {
  begin(); await typ('fk-zoek', 'xylofoon'); await tot(() => !/Zoeken…/.test(vak()), 'het antwoord'); assert.equal(vak(), 'Niets gevonden.'); assert.ok(beeld()); mock.restoreAll();
});
