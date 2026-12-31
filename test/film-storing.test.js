// Je opent een film terwijl de filmserver een storing heeft (keuring 29 december 2026, nummer 33): eerst een grijze plaatshouder, daarna een melding met 'Opnieuw' in
// plaats van eindeloos 'Laden…'. Is de storing voorbij, dan komt alles er met die knop, of vanzelf als je terugkomt in de app. Met een nagemaakte server.
import './hulp/zonder-toeval.js';
import { zien, internet, rust } from './hulp/groepscherm.js';
import { mem } from './hulp/browser.js';
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, tmdbServer: true, tmdbUit: false });
mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js'); zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok' } } }) } });
let stuk = true; const gevraagd = [];
globalThis.fetch = async (url, opt) => {
  const l = JSON.parse(opt.body).verzoeken; gevraagd.push(...l.map(v => v.pad)); if (stuk) return new Response('{}', { status: 503 });
  return new Response(JSON.stringify({ antwoorden: l.map(v => { const id = +v.pad.split('/')[2]; return { status: 200, at: Date.now(), data: { id, title: 'Verzonnen ' + id, overview: 'Een beer zoekt marmelade.', translations: { translations: [] } } } }) }), { status: 200 });
};
const { store } = await import('../src/core/store/index.js'), { META, OPNIEUW, want } = await import('../src/core/tmdb/meta.js'), { dispatch } = await import('../src/core/actions.js');
const { show, closeSheet } = await import('../src/core/sheets.js'); await import('../src/core/shell.js'); await import('../src/features/film/index.js');
(await import('../src/core/i18n/index.js')).addTexts('nl', { opnieuw: 'Opnieuw' }, 'zoeken');
const { filmState } = await import('../src/features/film/logic.js');
const slaap = ms => new Promise(r => setTimeout(r, ms)), deel = id => document.querySelector('#panel #' + id).innerHTML, plot = () => deel('fplot'), keer = id => gevraagd.filter(p => p === '/movie/' + id).length;
async function tot(f, wat) { const t0 = Date.now(); while (!f()) { if (Date.now() - t0 > 2500) throw new Error('kwam niet: ' + wat + '\n' + plot()); await slaap(3) } }
const open = id => show({ k: 'film', cur: filmState(id) }), MELDING = /Details laden lukt nu niet\..*data-act="filmWeer">Opnieuw</, stil = async () => { let n; do { n = gevraagd.length; await slaap(120) } while (n !== gevraagd.length) };
before(async () => { await store.init(); Object.assign(OPNIEUW, { min: 15, max: 40 }) });
beforeEach(async () => { closeSheet(); stuk = false; await zien(false); await zien(true); await stil(); stuk = true; gevraagd.length = 0 });

test('één hik: de plaatshouder blijft staan, en daarna staat de film er', async () => {
  open(9001); assert.match(plot(), /Details laden…/); await tot(() => keer(9001) === 1, 'de eerste vraag'); await rust(); stuk = false;
  await tot(() => /marmelade/.test(plot()), 'het verhaal'); assert.equal(keer(9001), 2); assert.match(deel('ftitel'), /Verzonnen 9001/);
});
test('een storing: na de tweede misser staat er dat het nu niet lukt, met Opnieuw. De app stopt vanzelf met vragen', async () => {
  open(9002); await tot(() => MELDING.test(plot()), 'de melding'); assert.ok(keer(9002) >= 2); assert.doesNotMatch(plot() + deel('ftitel'), /skelet|laden…/i); assert.equal(deel('ftitel'), 'Onbekende film');
  await stil(); assert.ok(keer(9002) <= OPNIEUW.keer + 1, `${keer(9002)} keer gevraagd`); assert.match(plot(), MELDING, 'de melding blijft staan');
  stuk = false; dispatch('filmWeer'); assert.match(plot(), /Details laden…/, 'een tik: je ziet dat hij bezig is'); await tot(() => /marmelade/.test(plot()), 'het verhaal na Opnieuw'); assert.match(deel('ftitel'), /Verzonnen 9002/);
});
test('Opnieuw terwijl de storing nog duurt: de melding komt meteen terug', async () => {
  open(9003); await tot(() => MELDING.test(plot()), 'de melding'); await stil(); const n = keer(9003); dispatch('filmWeer'); assert.doesNotMatch(plot(), MELDING); await tot(() => MELDING.test(plot()), 'de melding weer'); assert.equal(keer(9003), n + 1);
});
test('terug in de app: de film komt vanzelf, en een poster in een lijst die was opgegeven ook', async () => {
  want(9105, false); open(9004); await tot(() => MELDING.test(plot()), 'de melding'); await stil(); stuk = false; await stil(); assert.ok(!META.has(9004), 'zolang er niets gebeurt vraagt de app niets');
  await zien(false); await zien(true); await tot(() => /marmelade/.test(plot()), 'het verhaal'); await tot(() => META.get(9105)?.t, 'de poster');
});
test('weer internet: ook meteen, niet pas na de lange wachttijd van de storing', async () => {
  OPNIEUW.min = OPNIEUW.max = 60e3; try {
    open(9005); await tot(() => keer(9005) === 1, 'de eerste vraag'); await internet(false); stuk = false; await internet(true); await tot(() => /marmelade/.test(plot()), 'het verhaal');
  } finally { Object.assign(OPNIEUW, { min: 15, max: 40 }) }
});
test('open je tijdens een storing nog een film, dan staat de melding er na de eerste misser', async () => {
  OPNIEUW.min = OPNIEUW.max = 60e3; try { open(9006); await tot(() => keer(9006) === 1, 'de eerste vraag'); await rust(); closeSheet(); open(9007); await tot(() => MELDING.test(plot()), 'de melding'); assert.equal(keer(9007), 1) }
  finally { Object.assign(OPNIEUW, { min: 15, max: 40 }) }
});
