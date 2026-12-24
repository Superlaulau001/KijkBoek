// Snel raten ligt als eigen laag over de pagina waar je was (sinds de filmquiz: de quizpagina). Escape en het kruisje sluiten alleen die laag, wat eronder
// ligt doet intussen niets, en daarna telt die pagina je nieuwe films mee. Nep-fetch, geen netwerk; de films zijn verzonnen.
import './hulp/browser.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mem } from './hulp/browser.js';

Object.assign(globalThis, { screen: { width: 390, height: 844 }, window: globalThis, addEventListener() {}, innerWidth: 390, innerHeight: 844, Image: class {} });
const el = s => document.querySelector(s), luister = []; document.addEventListener = (soort, fn, opt) => { luister.push({ soort, fn, vang: opt === true || !!opt?.capture }) };
globalThis.matchMedia = vraag => ({ matches: /reduced-motion/.test(vraag) }); el('#sheet').hidden = true; el('#swipe').hidden = true;
/** Een toets, zoals de browser hem doorgeeft: eerst wie hem wil opvangen, dan de rest, tot iemand hem tegenhoudt. */
const toets = key => { let klaar = false; const e = { key, target: document.body, preventDefault() {}, stopPropagation() { klaar = true } }; for (const vang of [true, false]) if (!klaar) for (const l of luister) if (l.soort === 'keydown' && l.vang === vang) l.fn(e) };

const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, tmdbServer: true });
mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok-1' } } }) } });
globalThis.fetch = async (url, opt = {}) => new Response(JSON.stringify({ antwoorden: JSON.parse(opt.body || '{"verzoeken":[]}').verzoeken.map(v => (v.pad === '/discover/movie'
  ? { status: 200, at: Date.now(), data: { page: v.params.page, total_pages: 9, results: Array.from({ length: 20 }, (_, i) => ({ id: v.params.page * 100 + i, title: `Film ${v.params.page * 100 + i}`, release_date: '1999-05-05', poster_path: '/p.jpg' })) } }
  : { status: 404, at: Date.now(), data: {} })) }), { status: 200 });
const { store } = await import('../src/core/store/index.js'); await store.init(); await store.wisselNaar('acc-1');
const V = await import('../src/core/sheets.js'), { registerSheet } = await import('../src/core/router.js'), { dispatch } = await import('../src/core/actions.js'), { SW } = await import('../src/features/snelraten/logic.js');
await import('../src/features/snelraten/index.js');
let films = 0; const gezien = () => store.films.all().filter(d => d.logs.length).length;
registerSheet('quizpagina', () => V.openSheet('<h1>Quiz</h1>', { kaal: true, tabs: true })); V.registerSheetRefresh('quizpagina', () => { films = gezien() });

const rij = () => V.stapel().map(d => d.k), dicht = () => el('#swipe').hidden, uit = () => ['#sheet', '#scroller', '#tabs'].map(s => el(s).inert), wacht = ms => new Promise(r => setTimeout(r, ms));
const tot = async f => { for (let i = 0; i < 400 && !f(); i++) await wacht(5); assert.ok(f(), String(f)) };
beforeEach(async () => { V.sluitLagen(); V.closeSheet(); await wacht(5); await store.wisAlles(); films = 0; V.show({ k: 'quizpagina' }); dispatch('swipe'); await tot(() => SW.items.length > 5) });

test('Escape sluit alleen Snel raten; nog een keer Escape sluit pas de pagina (eerst ging alles in één keer dicht)', () => {
  assert.equal(dicht(), false); assert.deepEqual(uit(), [true, true, true], 'wat eronder ligt doet nu niets');
  toets('Escape'); assert.equal(dicht(), true); assert.deepEqual(rij(), ['quizpagina']); assert.deepEqual(uit(), [false, true, false], 'de pagina en de tabbalk werken weer');
  toets('Escape'); assert.deepEqual(rij(), []);
});

test('de pagina eronder telt na het sluiten je nieuwe films mee, ook de film die je vlak daarvoor aantikte', async () => {
  dispatch('swseen'); await tot(() => gezien() === 1); await tot(() => !SW.anim); dispatch('swseen'); dispatch('swclose');
  assert.equal(films, 1, 'meteen bij het sluiten'); await tot(() => films === 2); assert.deepEqual(rij(), ['quizpagina']);
});

test('twee keer snel op de knop: je begint niet opnieuw', () => {
  const was = SW.items; dispatch('swipe'); assert.equal(SW.items, was);
});

test('uitgelogd: de laag gaat dicht, en de pagina eronder staat daarna niet meer uit', () => {
  V.sluitLagen(); assert.equal(dicht(), true); V.closeSheet(); assert.deepEqual(uit(), [false, false, false]);
});
