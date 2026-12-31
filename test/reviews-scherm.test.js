// De vensters rond reviews: de lijst onder een film, melden en verbergen, en de kaart met de eenmalige vraag op Vrienden (keuring van 29 december 2026, 101, 102 en 104).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mem } from './hulp/browser.js';
globalThis.DOMParser = class { parseFromString(s) { return { querySelectorAll: () => [], body: { textContent: s } } } };
Object.assign(globalThis, { CSS: globalThis.CSS ?? { escape: s => s }, window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {} });
const VAN_BEHEER = 'b'.repeat(24), GEWOON = 'c'.repeat(24);
const review = id => ({ id, author: 'Pim', author_details: {}, content: 'Een recensie.', created_at: '2026-11-02' });
const lijsten = { 41: [review(GEWOON)], 42: [review(VAN_BEHEER)], 43: [] };
globalThis.fetch = async (url, opt) => {
  const vragen = opt?.body ? JSON.parse(opt.body).verzoeken || [] : [];
  const antwoorden = vragen.map(v => { const items = lijsten[v.pad.split('/')[2]] || []; return { status: 200, at: Date.now(), data: { page: 1, total_pages: 1, total_results: items.length, results: items } } });
  return new Response(JSON.stringify({ antwoorden }), { status: 200 });
};
mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, tmdbServer: true, tmdbUit: false, melden: true, vrienden: false, reviews: false });
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
let geschorst = false;
zetClientVoorTest({
  auth: { getSession: async () => ({ data: { session: { access_token: 'tok' } } }) },
  from: () => ({ select: () => ({
    in: async (kol, ids) => ({ data: ids.filter(i => i === VAN_BEHEER).map(review => ({ review })), error: null }),
    maybeSingle: async () => ({ data: { gebruikersnaam: 'film_fan', weergavenaam: 'Anna', openbaar: true, reviews_gevraagd: false }, error: null })
  }) }),
  rpc: async naam => ({ error: null, data: naam === 'ben_ik_geschorst' ? geschorst : naam === 'meld' ? true : [] })
});
const { show, closeSheet, topS } = await import('../src/core/sheets.js'), { dispatch } = await import('../src/core/actions.js');
await import('../src/features/film/index.js'); await import('../src/features/melden/index.js');
const { verbergTmdb, vergeetMelden } = await import('../src/features/melden/logic.js'), { laadProfiel } = await import('../src/core/gedeeld/profiel.js'), { store } = await import('../src/core/store/index.js');
const R = await import('../src/features/reviews/logic.js'), F = await import('../src/features/film/logic.js');
await import('../src/features/reviews/index.js'); await import('../src/features/vrienden/index.js'); const { viewVrienden } = await import('../src/features/vrienden/screen.js'), { vergeetHtml } = await import('../src/core/dom.js');
const paneel = () => document.querySelector('#panel').innerHTML, wacht = (ms = 30) => new Promise(r => setTimeout(r, ms));
const open = async id => { closeSheet(); show({ k: 'reviews', id, t: 'Film', eigen: [] }); await wacht(); return paneel() };

test('de enige review verborgen, door jou of door beheer: niet zeggen dat er nog niemand schreef', async () => {
  assert.match(await open(43), /Nog geen reviews/, 'hier is er echt geen');
  assert.match(await open(41), /Een recensie/); verbergTmdb(GEWOON);
  const naJou = await open(41); assert.doesNotMatch(naJou, /Een recensie|Nog geen reviews|Nog niemand/); assert.match(naJou, /verborgen/);
  const naBeheer = await open(42); assert.doesNotMatch(naBeheer, /Een recensie|Nog geen reviews|Nog niemand/); assert.match(naBeheer, /verborgen/);
});

test('een TMDB-review melden: die haalt alleen beheer weg, dus de app belooft niet dat hij vanzelf verdwijnt', async () => {
  const na = async soort => { closeSheet(); show({ k: 'melden', soort, doel: GEWOON, filmId: 41, reden: 'spam' }); dispatch('meldVerstuur'); await wacht(); assert.ok(topS().klaar); return paneel() };
  assert.match(await na('tmdb_review'), /De beheerder kijkt ernaar/); assert.doesNotMatch(paneel(), /verdwijnt/);
  assert.match(await na('review'), /verdwijnt het meteen/);
});

test('alleen het cijfer van een oude review aanpassen is geen keuze: de vraag gaat er straks nog over. Tik je zelf op openbaar of privé, dan wel (99)', async () => {
  Object.assign(flags, { vrienden: true, reviews: true }); assert.ok((await laadProfiel()).ok); await store.init();
  const oud = (id, rev) => store.films.put({ key: 'm' + id, id, t: 'Film ' + id, rating: 50, logs: [{ d: '2026-01-07', r: 50, rev, at: id }] }), log = id => store.films.get('m' + id).logs[0];
  const pas = async (id, doe) => { const d = store.films.kopie(store.films.get('m' + id)), c = { f: { id, t: 'Film ' + id }, d }; F.openInvoer(c, d.logs[0]); doe(c); assert.ok(await F.bewaar(c)) };
  await oud(7, 'Van vroeger'); await oud(8, 'Ook van vroeger'); assert.equal(R.aantalOudeReviews(), 2);
  await pas(7, c => { c.rt = 90 }); assert.deepEqual([log(7).r, !!log(7).openbaar, !!log(7).openbaarGekozen, R.aantalOudeReviews()], [90, false, false, 2]);
  await pas(7, c => { c.rev += ', met een punt.' }); assert.equal(R.aantalOudeReviews(), 2, 'ook niet als je alleen iets aan de tekst doet');
  await pas(7, c => { Object.assign(c, { openbaar: false, gekozen: true }) }); assert.deepEqual([log(7).openbaar, log(7).openbaarGekozen, R.aantalOudeReviews()], [false, true, 1]);
  await pas(8, c => { c.openbaar = true }); assert.deepEqual([log(8).openbaar, log(8).openbaarGekozen, R.aantalOudeReviews()], [true, true, 0]);
});

test('geschorst: dan komt de vraag over je oude reviews niet, want niemand kan ze zien (104)', async () => {
  await store.films.put({ key: 'm9', id: 9, t: 'Negen', rating: 50, logs: [{ d: '2026-01-09', r: 50, rev: 'Oud', at: 9 }] });
  const vak = Object.assign(document.querySelector('#v-sociaal'), { replaceChildren() { vak.innerHTML = '' }, insertAdjacentHTML(plek, h) { vak.innerHTML = h + vak.innerHTML } });   // de pagina komt er in stukken in, het onderste eerst
  document.querySelector('[data-loep="gesprekken"]').querySelector = () => ({ value: '' });   // het zoekveld naast de titel van Chat
  const teken = () => { vergeetHtml(vak); viewVrienden(vak) }, tab = async () => { teken(); await wacht(); teken(); return vak.innerHTML };
  assert.match(await tab(), /rv-vraag/); geschorst = true; vergeetMelden();
  const nu = await tab(); assert.match(nu, /md-geschorst/); assert.doesNotMatch(nu, /rv-vraag/);
});
