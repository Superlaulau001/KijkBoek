// Zoeken terwijl er iets tussen komt (features/zoeken/actions.js): het filter Regisseur of Acteur zoekt vanzelf verder als het internet terugkomt, en 'Raad een film aan'
// springt niet over wat je intussen koos (keuring van 29 december 2026, 76 en 77). Nep-server, geen netwerk; de namen zijn verzonnen. Het tekenen van de tab zelf en van
// het filmscherm is hier nagemaakt.
import './hulp/browser.js';
import { registerHooks } from 'node:module';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
const NEP = {
  '/zoeken/screen.js': 'export const renderResults = () => {}, brDone = () => {}, zoekBinnen = () => {};', '/zoeken/veld.js': 'export const verlaatVeld = () => {}, zetKop = () => {};',
  '/film/actions.js': "export const openFilm = id => { globalThis.geopend.push(id) };"
};
registerHooks({ load: (url, ctx, next) => { const wat = Object.keys(NEP).find(k => url.endsWith('/features' + k)); return wat ? { format: 'module', shortCircuit: true, source: NEP[wat] } : next(url, ctx) } });
globalThis.geopend = [];
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, tmdbServer: true }); localStorage.setItem('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { closeSheet, denk, internet, rust, show, tekst, typ } = await import('./hulp/groepscherm.js');   // als eerste: die vangt op waar de app naar luistert
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js'); zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok-1' } } }), onAuthStateChange() {} } });
Object.assign(globalThis, { requestAnimationFrame: () => 0, cancelAnimationFrame() {} });

let storing = false, los = null; const vragen = [];
globalThis.fetch = async (url, opt = {}) => {
  const { verzoeken } = JSON.parse(opt.body); vragen.push(...verzoeken.map(v => v.pad)); await los;
  if (navigator.onLine === false) throw new TypeError('Failed to fetch'); if (storing) return new Response('{"fout":"druk"}', { status: 503 });
  const zoek = { '/search/person': [{ id: 1, name: 'Yara Winter', known_for_department: 'Directing', known_for: [] }], '/discover/movie': [7, 8, 9].map(id => ({ id, title: 'Zuidwester ' + id, vote_average: 8, vote_count: 900 })) };
  return new Response(JSON.stringify({ antwoorden: verzoeken.map(v => ({ status: 200, at: Date.now(), data: { results: zoek[v.pad] || [], total_pages: 1 } })) }), { status: 200 });
};
const { S } = await import('../src/core/shell.js'), { setServ } = await import('../src/core/diensten.js'), { dispatch, handle } = await import('../src/core/actions.js'), { registerSheet, registerTab } = await import('../src/core/router.js'), { addTexts } = await import('../src/core/i18n/index.js');
for (const f of ['zoeken', 'film']) addTexts('nl', (await import(`../src/features/${f}/nl.json`, { with: { type: 'json' } })).default, f);
await import('../src/features/zoeken/actions.js'); registerTab({ id: 'browse', view() {} }); registerSheet('fpick', (await import('../src/features/zoeken/sheets.js')).drawFPick);
const wacht = ms => new Promise(r => setTimeout(r, ms)), uit = () => tekst(document.querySelector('#fres').innerHTML), kies = dataset => handle({ dataset, getAttribute: () => null });
beforeEach(() => { closeSheet(); document.querySelector('#sheet').hidden = true; Object.assign(S, { tab: 'browse', flt: {}, q: '' }); storing = false; los = null; geopend.length = 0 });

test('het filter Regisseur: valt het internet weg, dan zoekt hij vanzelf verder als het er weer is', async () => {
  show({ k: 'fpick', cat: 'crew' }); await internet(false); await typ('fq', 'yara'); await wacht(380); assert.match(uit(), /^Geen internet\./);
  vragen.length = 0; await internet(true); await wacht(20); assert.match(uit(), /^Yara Winter/); assert.deepEqual(vragen, ['/search/person']);
  await internet(false); await internet(true); await wacht(20); assert.equal(vragen.length, 1, 'het antwoord is er al');
  storing = true; await typ('fq', 'wint'); await wacht(380); assert.match(uit(), /lukte even niet/); storing = false; await internet(false); await internet(true); await wacht(20); assert.match(uit(), /^Yara Winter/, 'ook na een storing');
});

test("'Raad een film aan' opent niets als je intussen een genre koos of iets typte", async () => {
  let dienst = 0; S.sugMine = true;   // elke keer een andere dienst: het vorige antwoord zit nog in het geheugen
  const raad = async tussendoor => { setServ([++dienst]); let door; los = new Promise(r => { door = r }); geopend.length = 0; denk(); dispatch('suggest'); await rust(); await tussendoor(); door(); await wacht(20); return [...geopend] };
  assert.deepEqual(await raad(() => kies({ qg: '35' })), []); assert.deepEqual(S.flt, { genres: [35] });
  S.flt = {}; assert.deepEqual(await raad(() => typ('q', 'zuid')), []); S.q = '';
  assert.equal((await raad(() => {})).length, 1, 'deed je niets, dan komt hij gewoon');
});
