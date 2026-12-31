// Wanneer Start de Top 10 en het vel ophaalt, en wat er daarna met de pagina gebeurt. Met een nagebootste server en een eigen klok.
import './hulp/zonder-toeval.js';
import 'fake-indexeddb/auto';
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size } };
const element = () => ({ textContent: '', innerHTML: '', childNodes: [], firstChild: null, hidden: true, inert: false, style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null });
const elementen = new Map(), el = s => elementen.get(s) || elementen.set(s, element()).get(s), venster = {};
globalThis.document = { querySelector: el, querySelectorAll: () => [], addEventListener: (soort, f) => { (venster[soort] ??= []).push(f) }, body: element(), visibilityState: 'visible' };
globalThis.addEventListener = document.addEventListener;
const zicht = stand => { document.visibilityState = stand; venster.visibilitychange.forEach(f => f()) };
globalThis.MutationObserver = class { observe() {} };
globalThis.requestAnimationFrame = () => 0;
Object.defineProperty(navigator, 'onLine', { value: true, writable: true, configurable: true });
Object.defineProperty(navigator, 'vibrate', { value: () => true, configurable: true });
mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse('2026-12-23T12:00:00Z') });
/** De klok vooruit, en alles wat intussen klaar is afhandelen. */
async function wacht(ms, stap = 20) { for (let i = 0; i < ms; i += stap) { mock.timers.tick(stap); await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r)) } }

const { flags } = await import('../src/flags.js'); flags.accounts = true; flags.tmdbServer = true;
let binnen = false, stuk = '', leeg = 0, serie = 0; const gevraagd = [];
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: binnen ? { access_token: 'tok' } : null } }) } });
const kort = id => ({ id, title: 'Film ' + id, original_title: 'Film ' + id, release_date: '2001-01-01', poster_path: `/p${id}.jpg` });
globalThis.fetch = async (url, opt) => new Response(JSON.stringify({ antwoorden: JSON.parse(opt.body).verzoeken.map(v => {
  gevraagd.push(v.pad); if (stuk && v.pad.startsWith(stuk)) return { status: 503, fout: 'tmdb' };
  if (leeg && v.pad.startsWith('/trending')) return { status: 200, data: { page: 1, results: Array.from({ length: leeg - 1 }, (_, i) => kort(9000 + i)) }, at: Date.now() };
  const basis = v.pad.startsWith('/trending') ? 1000 + serie * 100 : 50000 + +v.params.page * 100;
  const data = /^\/movie\//.test(v.pad) ? { ...kort(+v.pad.split('/')[2]), origin_country: ['NL'], translations: { translations: [] } } : { page: 1, total_pages: 40, results: Array.from({ length: 20 }, (_, i) => kort(basis + i)) };
  return { status: 200, data, at: Date.now() };
}) }), { status: 200 });

const { registerTab } = await import('../src/core/router.js'), { S, render } = await import('../src/core/shell.js'), { store } = await import('../src/core/store/index.js');
const { META, bewaarRonde } = await import('../src/core/tmdb/meta.js'), { weekNr } = await import('../src/core/tijd.js');
const { haalTop, topFilms } = await import('../src/features/start/logic.js'), { haalVel, velNu } = await import('../src/features/start/vellen.js');
const wachtInit = store.init(); await wacht(200); await wachtInit;

// de tab zoals in features/start/index.js; een iPhone zet de pagina bovenaan als alles erin vervangen wordt (zie shell-plek.test.js)
let y = 0, beeld = null, vorig = ''; Object.defineProperty(el('#scroller'), 'scrollTop', { get: () => y, set: v => { y = v } });
registerTab({ id: 'zoek', view() {
  const vel = velNu(); beeld = { top: topFilms().map(f => f.id), zegels: vel?.films.length ?? 0, week: vel?.week, laadt: !!vel?.laadt };
  const html = JSON.stringify([beeld.top, beeld.week]); if (html !== vorig) { vorig = html; y = 0 }
  haalTop(); haalVel(weekNr());
} });
const WEEK = 7 * 864e5, nieuweWeek = async () => { mock.timers.setTime(Date.now() + WEEK); serie++; S.ver++; render(false) };

test('op de inlogpoort, en daarna ingelogd: de Top 10 en het vel komen meteen', async () => {
  render(); await wacht(8000);                                            // je typt je e-mailadres en wachtwoord
  binnen = true; mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' })); S.ver++; render(false);   // zoals na 'sync' van de store
  await wacht(1000);
  assert.deepEqual([beeld.top.length, beeld.zegels], [10, 9], 'een seconde na het inloggen');
});
test('de Top 10 van een nieuwe week komt binnen: je blijft waar je was', async () => {
  await wacht(40000); assert.equal(beeld.top.length, 10); const oud = beeld.top[0];
  y = 700; await nieuweWeek(); assert.equal(y, 700, 'bij het tekenen zelf'); await wacht(1000);
  assert.notEqual(beeld.top[0], oud, 'de nieuwe Top 10 staat er'); assert.equal(y, 700);
});
test('mislukt alleen de Top 10 één keer, dan komt hij daarna vanzelf', async () => {
  const oud = beeld.top[0]; stuk = '/trending'; await nieuweWeek(); await wacht(1000); assert.equal(beeld.top[0], oud); assert.equal(beeld.zegels, 9);
  stuk = ''; await wacht(35000, 100); assert.notEqual(beeld.top[0], oud, 'binnen 35 seconden');
});
test('geeft TMDB een keer een lege of halve Top 10, dan blijft de vorige staan en komt de nieuwe vanzelf, niet pas na het weekend', async () => {
  for (const n of [1, 5]) {   // geen films, en vier
    const oud = beeld.top[0]; leeg = n; await nieuweWeek(); await wacht(1000); assert.equal(beeld.top[0], oud); assert.equal(beeld.top.length, 10);
    leeg = 0; await wacht(30 * 60e3, 1000); assert.notEqual(beeld.top[0], oud, 'binnen een half uur'); assert.equal(beeld.top.length, 10);
  }
});
test('na de bewaarronde kent de app de films van de Top 10 nog', async () => {
  S.ver++; render(false); await wacht(500); const ids = beeld.top; const r = bewaarRonde(); await wacht(300); await r;
  assert.equal(ids.filter(id => META.get(id)?.t).length, ids.length);
});
test('weer internet na een misser: meteen opnieuw, niet pas na een halve minuut', async () => {
  stuk = '/trending'; await nieuweWeek(); await wacht(1000); const oud = beeld.top[0]; stuk = '';
  for (const s of ['offline', 'online']) { navigator.onLine = s === 'online'; (venster[s] || []).forEach(f => f()) } await wacht(1000); assert.notEqual(beeld.top[0], oud);
});
test('een lange storing: steeds minder vaak vragen, op de achtergrond niet, en terug in de app meteen', async () => {
  const oud = beeld.top[0], tel = async (min, stap = 100) => { const n = gevraagd.length; await wacht(min * 60e3, stap); return gevraagd.length - n };
  stuk = '/'; await nieuweWeek(); assert.ok(await tel(10) <= 12, 'de eerste tien minuten: hooguit zes keer, voor de Top 10 en het vel (was twintig)');
  const uur = await tel(60, 500); assert.ok(uur <= 26 && uur >= 20, `daarna elke vijf minuten: ${uur} per uur (was 230)`);
  zicht('hidden'); assert.ok(await tel(30, 500) <= 2, 'in een verborgen tabblad niet');
  zicht('visible'); await wacht(200); stuk = ''; const n = gevraagd.length; zicht('hidden'); zicht('visible'); await wacht(1000); assert.ok(gevraagd.length > n); assert.notEqual(beeld.top[0], oud, 'terug in de app: meteen'); assert.deepEqual([beeld.week, beeld.zegels], [weekNr(), 9], 'en het vel van deze week ook');
});
test('op de inlogpoort blijft Start niet eindeloos proberen', async () => {
  binnen = false; mem.delete('kb-account'); await nieuweWeek(); const n = gevraagd.length; let keer = 0; const s = S.ver; await wacht(1000); keer = gevraagd.length - n;
  assert.equal(keer, 0); assert.equal(S.ver, s);
});
