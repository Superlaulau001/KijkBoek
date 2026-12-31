// In- en uitloggen met twee tabbladen open (core/sessie.js): het geldt voor allemaal, en films van het ene account komen nooit bij het
// andere terecht. Met een nep-Supabase waarvan de tabbladen, net als in het echt, samen één sessie hebben. Geen netwerk.
import { tabblad, tot, rust } from './hulp/tabblad.js';
import { nepServer } from './hulp/nepserver.js';
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

let sessieNu = null, tabs = [], servers;   // sessieNu = wie Supabase als ingelogd kent (staat in de browser in localStorage)
const LAURA = { id: 'acc-laura', email: 'laura@test.invalid' }, SAM = { id: 'acc-sam', email: 'sam@test.invalid' };
const film = id => ({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: 40, watch: false, logs: [{ d: '2026-12-01', r: 40, rev: '', at: id }] });
const account = () => JSON.parse(localStorage.getItem('kb-account'))?.id ?? null;
/** De server zoals hij is voor wie er nú is ingelogd: zo valt het op als een tabblad onder het verkeerde account verstuurt. */
const server = () => Object.fromEntries(['stand', 'stuur', 'haal', 'wisAlles'].map(n => [n, (...a) => servers[sessieNu.id][n](...a)]));
const films = wie => [...servers[wie.id].tabellen.films.values()].filter(r => !r.deleted_at).map(r => r.key).sort();

/** Een tabblad openen en opstarten, met alles wat de app bij het opstarten doet. slaapt: krijgt nog geen seintjes van andere tabbladen. */
async function open() {
  const t = { poorten: 0, herladen: 0, uitgelogd: null, bijOpslag: [], slaapt: false };
  const { addEventListener: oudL, document: oudD } = globalThis;
  globalThis.addEventListener = (soort, fn) => { if (soort === 'storage') t.bijOpslag.push(fn) };
  t.doc = globalThis.document = { visibilityState: 'visible', addEventListener: (s, fn) => { if (s === 'visibilitychange') t.zicht = fn } };
  const basis = await tabblad({ account: account() }), sessie = await basis.module('core/sessie.js'), { flags } = await basis.module('flags.js');
  Object.assign(flags, { accounts: true, overzetten: false }); Object.assign(t, basis, { sessie });
  if (account() && t.store.status().gebruiker !== account()) await t.store.wisselNaar(account());
  sessie.opPoort(({ bezig }) => { if (!bezig) t.poorten++ }); sessie.HERLAAD.ms = 0;
  const sb = {
    geefClient: () => ({}), bijAfgemeld: fn => { t.uitgelogd = fn }, ruimSessie() {}, bestaatNog: async () => null,
    sessieVan: async () => (sessieNu ? { id: sessieNu.id } : false),
    logUit: async () => { sessieNu = null; await seintje(x => x.uitgelogd()); return { ok: true } }
  };
  t.sb = sb; await sessie.startSessie({ laad: async () => sb, server });
  globalThis.addEventListener = oudL; globalThis.document = oudD; tabs.push(t); await t.store.syncNu(); return t;
}
/** Iets aan alle tabbladen melden (behalve aan `van`). Een slapend tabblad hoort het pas als het wakker wordt. */
async function seintje(fn, van) { for (const t of tabs) if (t !== van) { if (t.slaapt) t.wacht = [...(t.wacht || []), fn]; else fn(t) } await rust(5) }
const opslagSeintje = van => seintje(t => t.bijOpslag.forEach(f => f({ key: 'kb-account' })), van);
async function logIn(t, wie) { sessieNu = wie; await t.sessie.naInloggen(wie); await opslagSeintje(t); await t.store.syncNu() }
async function logUit(t, o) { const r = await t.sessie.uitloggen(o); if (r.ok) await opslagSeintje(t); return r }

beforeEach(() => {
  tabs = []; sessieNu = null; servers = { [LAURA.id]: nepServer({ user_id: LAURA.id }), [SAM.id]: nepServer({ user_id: SAM.id }) };
  for (const k of ['kb-account', 'kb-tabbladen', 'kb-sync-' + LAURA.id, 'kb-sync-' + SAM.id]) localStorage.removeItem(k);
  globalThis.location = { wie: null, reload() { this.wie.herladen++ }, replace() {} };   // replace: het tabblad dat uitlogt, begint zelf opnieuw
});
afterEach(async () => { sessieNu = null; for (const t of tabs) { const u = t.store; await u.wisAccount().catch(() => {}) } });
/** location.reload() telt bij het tabblad dat op dat moment iets doet. */
const alsTab = (t, fn) => { globalThis.location.wie = t; return fn() };

test('uitloggen in A: B toont ook de inlogpoort en laat geen films meer zien', async () => {
  const a = await open(); await logIn(a, LAURA); await a.store.films.put(film(1)); await a.store.syncNu();
  const b = await open(); assert.equal(b.store.films.all().length, 1);
  assert.deepEqual(await logUit(a), { ok: true });
  assert.equal(b.poorten, 1); assert.equal(account(), null);
  await tot(() => b.store.films.all().length === 0, 'B is leeg');
  assert.deepEqual(films(LAURA), ['m1'], 'op de server staat alles nog');
});

test('uitloggen in A terwijl B net iets bewaarde: dat gaat eerst mee, of je krijgt de waarschuwing', async () => {
  const a = await open(); await logIn(a, LAURA); const b = await open();
  await b.store.films.put(film(2)); assert.deepEqual(await logUit(a), { ok: true }); assert.deepEqual(films(LAURA), ['m2']);
  await alsTab(b, () => logIn(a, LAURA)); const c = await open(); servers[LAURA.id].zetOffline(true); await c.store.films.put(film(3));
  const stil = console.warn; console.warn = () => {}; const r = await logUit(a); console.warn = stil;
  assert.equal(r.nietVerstuurd, 2, 'film en kijkbeurt uit het andere tabblad tellen mee');
  assert.equal(account(), LAURA.id, 'nog ingelogd');
});

test('inloggen in A: het tabblad met de inlogpoort laadt opnieuw, en is dan ook ingelogd', async () => {
  const a = await open(), b = await open(); assert.deepEqual([a.poorten, b.poorten], [1, 1]);
  await alsTab(b, () => logIn(a, LAURA)); assert.deepEqual([a.herladen, b.herladen], [0, 1]);
  const b2 = await open(); assert.deepEqual([b2.poorten, b2.store.status().gebruiker], [0, LAURA.id]);
});

test('B sliep terwijl A uitlogde en iemand anders inlogde: B laadt opnieuw, zonder die ander uit te loggen of iets te versturen', async () => {
  const a = await open(); await logIn(a, LAURA); const b = await open();
  b.slaapt = true; await b.store.films.put(film(5));   // nog niet verstuurd als B gaat slapen
  servers[LAURA.id].zetOffline(true); const stil = console.warn; console.warn = () => {}; await logUit(a, { toch: true }); console.warn = stil;
  await alsTab(a, () => logIn(a, SAM)); await a.store.films.put(film(9)); await a.store.syncNu();
  // B wordt wakker: eerst nog een sync die klaarstond, dan pas de seintjes
  console.warn = () => {}; await b.store.syncNu(); console.warn = stil;
  assert.deepEqual(films(SAM), ['m9'], 'geen films van Laura bij Sam');
  b.slaapt = false; await alsTab(b, async () => { for (const f of b.wacht) f(b) });
  assert.ok(b.herladen >= 1, 'B laadt opnieuw'); assert.equal(account(), SAM.id, 'Sam blijft ingelogd'); assert.equal(a.poorten, 2, 'en krijgt geen inlogpoort (1 bij het openen, 1 bij het uitloggen van Laura)');
});

test('B miste elk seintje: zodra het weer voor komt, doet het mee', async () => {
  const a = await open(); await logIn(a, LAURA); const b = await open(); b.slaapt = true;
  await logUit(a); b.wacht = []; assert.equal(b.poorten, 0);
  await wakker(b); assert.equal(b.poorten, 1, 'inlogpoort'); await tot(() => b.store.films.all().length === 0);
});
/** Het tabblad gaat naar de achtergrond en komt weer voor. */
async function wakker(t) { t.doc.visibilityState = 'hidden'; t.zicht(); t.doc.visibilityState = 'visible'; t.zicht(); await rust(5) }

// Keuring 29 december 2026, nummer 97: B zei dat het misschien mislukt was, terwijl A het zeker wist
test('account verwijderen in A: B zegt ook dat het gelukt is, en ruimt op', async () => {
  const a = await open(); await logIn(a, LAURA); await a.store.films.put(film(1)); await a.store.syncNu(); const b = await open(), zegt = { a: [], b: [] };
  a.sessie.opPoort(({ bericht, bezig }) => { if (!bezig) zegt.a.push(bericht) }); b.sessie.opPoort(({ bericht, bezig }) => { if (!bezig) zegt.b.push(bericht) });
  globalThis.sessionStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  a.sb.verwijderAccount = async () => ({ ok: true }); b.sb.bestaatNog = async () => false;
  assert.deepEqual(await alsTab(a, () => a.sessie.verwijderAccount()), { ok: true }); await opslagSeintje(a); await tot(() => zegt.b.length, 'B toont de poort');
  assert.deepEqual([zegt.a.at(-1), zegt.b.at(-1)], ['verwijderd', 'verwijderd']); await tot(() => b.store.films.all().length === 0, 'B is leeg');
  assert.equal([...Array(localStorage.length).keys()].map(i => localStorage.key(i)).find(k => (localStorage.getItem(k) || '').includes(LAURA.id)), undefined, 'er blijft niets van dat account staan');
});

test('verwijderen lukte, maar de app ging dicht voordat alles hier weg was: bij het openen gaat dat verder, ook zonder internet', async () => {
  const a = await open(); await logIn(a, LAURA); await a.store.films.put(film(1)); await a.store.syncNu(); const zegt = [];
  const { zetSpoor, zekerWeg } = await a.module('core/auth/poortstand.js'); zetSpoor(LAURA.id, true); assert.equal(zekerWeg(LAURA.id), true); assert.equal(zekerWeg(SAM.id), false);
  a.sessie.opPoort(({ bericht, bezig }) => { if (!bezig) zegt.push(bericht) }); a.sb.bestaatNog = async () => null;
  await alsTab(a, () => a.sessie.startSessie({ laad: async () => a.sb, server })); await tot(() => zegt.length, 'de poort'); assert.equal(zegt.at(-1), 'verwijderd'); assert.equal(account(), null);
});

test('alles wissen in A terwijl B net iets verstuurt: het komt niet terug', { skip: !globalThis.navigator?.locks && 'deze Node kent geen Web Locks' }, async () => {
  const a = await open(); await logIn(a, LAURA); await a.store.films.put(film(1)); await a.store.syncNu();
  const b = await open(), server = servers[LAURA.id]; await b.store.films.put(film(2));
  let wissen = null;
  server.voorStuur(async () => { if (!wissen) { wissen = a.sessie.wisAllesAccount(); await rust(60) } });   // de film van B is al onderweg
  await b.store.syncNu(); server.voorStuur(null); assert.deepEqual(await wissen, { ok: true });
  for (const t of [a, b, a, b]) await t.store.syncNu();
  assert.deepEqual(films(LAURA), []); assert.deepEqual([a.store.films.all().length, b.store.films.all().length], [0, 0]);
});
