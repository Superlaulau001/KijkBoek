// Films van vóór de accounts die (nog) niet zijn overgezet, en de kopie ervan: van wie zijn ze, en wanneer gaan ze weg? Met de echte opslag, de echte sessie
// en een nep-server per account. Een storing bij het overzetten is hier steeds het begin: dan blijven die films op het toestel staan.
import { mem } from './hulp/browser.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';
Object.assign(globalThis, { window: globalThis, addEventListener() {}, removeEventListener() {} });
console.warn = () => {};

const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, overzetten: true });
const { store } = await import('../src/core/store/index.js'), local = await import('../src/core/store/local.js');
const { leesKopie, wisKopie } = await import('../src/core/store/kopie.js'), sessie = await import('../src/core/sessie.js');
const ANNA = { id: 'acc-anna', email: '' }, BOB = { id: 'acc-bob', email: '' }, NU = Date.now;
let wie, servers, stuk;

const maak = id => { const s = nepServer({ user_id: id, start: NU(), loopt: true }), haal = s.haal; s.haal = async (...a) => { if (stuk(a[0])) throw new TypeError('Load failed'); return haal(...a) }; return s };
const sb = { ruimSessie() {}, bijAfgemeld() {}, sessieVan: async () => ({ id: wie.id }), geefClient: () => null, logUit: async () => ({ ok: true }), bestaatNog: async () => false, verwijderAccount: async () => ({ ok: true }) };
const film = (id, rev = '') => ({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: 80, watch: false, upd: 1, logs: [{ d: '2026-11-01', r: 80, rev, at: id }] });
const open = async () => { await store.init(); await sessie.startSessie({ laad: async () => sb, server: () => servers[wie.id] }); await store.syncNu() };
const logIn = async w => { wie = w; mem.set('kb-account', JSON.stringify(w)); await sessie.naInloggen(w); await store.syncNu() };
const lokaal = async () => (await local.recordsVan('films_v3', 'lokaal')).map(r => r.key);
const hier = () => store.films.all().map(f => f.key).sort(), daar = w => [...servers[w.id].tabellen.kijkbeurten.values()].filter(r => !r.deleted_at).map(r => r.film_key).sort();
/** Eén keer mislukt het ophalen van je films, precies bij het overzetten. */
const hapert = () => { let keer = 1; stuk = t => t === 'films' && keer-- > 0 };

beforeEach(async () => {
  stuk = () => false; servers = { [ANNA.id]: maak(ANNA.id), [BOB.id]: maak(BOB.id) }; wie = ANNA;
  if (store.status().gebruiker) await store.syncNu(); else await store.init();
  await store.wisAccount(); await local.wisAlles(); await wisKopie(); mem.clear();
  await store.init(); await store.films.put(film(20, 'van Anna, alleen voor haar'));
  await sessie.startSessie({ laad: async () => sb, server: () => servers[wie.id] });
  // in Anna's account staat al een film van haar telefoon
  await servers[ANNA.id].stuur('films', [{ id: crypto.randomUUID(), key: 'm10', film_id: 10, custom: false, rating: 60, watch: false, extra: {}, created_at: '2026-12-01T00:00:00Z', deleted_at: null }]);
  await servers[ANNA.id].stuur('kijkbeurten', [{ id: crypto.randomUUID(), film_key: 'm10', d: '2026-12-01', r: 60, rev: '', at: 10, extra: {}, created_at: '2026-12-01T00:00:00Z', deleted_at: null }]);
});

test('overzetten mislukt, Anna logt uit, Bob logt in: haar films en reviews komen nooit bij hem, en gaan later gewoon mee met haar', async () => {
  hapert(); await logIn(ANNA); assert.deepEqual([hier(), await lokaal()], [['m10'], ['m20']]);
  assert.deepEqual(await sessie.uitloggen(), { ok: true }); assert.equal((await leesKopie())?.account, ANNA.id, 'de kopie zegt van wie ze zijn');
  await logIn(BOB); assert.deepEqual([hier(), daar(BOB)], [[], []]);
  await sessie.uitloggen(); await logIn(ANNA); assert.deepEqual([hier(), daar(ANNA), await lokaal()], [['m10', 'm20'], ['m10', 'm20'], []]);
});

test('ook na 30 dagen niet: zolang ze er staan, blijft de kopie', async () => {
  hapert(); await logIn(ANNA); await store.films.put(film(11)); await store.films.put(film(12)); await store.syncNu();
  try { Date.now = () => NU() + 31 * 864e5; await store.init(); await new Promise(r => setTimeout(r, 20)) } finally { Date.now = NU }
  assert.equal((await leesKopie())?.account, ANNA.id);
});

test('een latere poging om over te zetten draait niets terug wat je offline veranderde', async () => {
  hapert(); await logIn(ANNA);
  stuk = () => true; servers[ANNA.id].zetOffline(true);
  const d = store.films.kopie(store.films.get('m10')); Object.assign(d.logs[0], { r: 90, rev: 'toch prachtig' }); d.rating = 90; await store.films.put(d);
  await store.films.put({ ...film(20, 'offline opnieuw gelogd'), logs: [{ d: '2026-12-20', r: 70, rev: 'offline opnieuw gelogd', at: 99 }] }); await store.syncNu();
  store.koppelSync(servers[ANNA.id])(0);   // de app gaat dicht
  stuk = () => false; servers[ANNA.id].zetOffline(false); await open(); await store.syncNu();
  assert.deepEqual([store.films.get('m10').rating, store.films.get('m10').logs[0].rev, store.status().nietVerstuurd], [90, 'toch prachtig', 0]);
  assert.equal([...servers[ANNA.id].tabellen.kijkbeurten.values()].find(r => r.film_key === 'm10').rev, 'toch prachtig');
  assert.deepEqual([store.films.get('m20').logs.length, (await local.recordsVan('films_v3', ANNA.id)).filter(r => r.key === 'm20').length], [2, 1], 'beide kijkbeurten, en de film niet dubbel');
});

test('alles wissen: ook wat nog niet was overgezet, en het komt niet terug', async () => {
  hapert(); await logIn(ANNA); assert.deepEqual(await sessie.wisAllesAccount(), { ok: true });
  assert.deepEqual([hier(), await lokaal(), await leesKopie()], [[], [], null]);
  await open(); assert.deepEqual([hier(), daar(ANNA)], [[], []]);
});

test('account verwijderen: ook wat nog niet was overgezet, dus de volgende hier krijgt het niet', async () => {
  hapert(); await logIn(ANNA); assert.deepEqual(await sessie.verwijderAccount(), { ok: true });
  assert.deepEqual([await lokaal(), await leesKopie()], [[], null]);
  await logIn(BOB); assert.deepEqual([hier(), daar(BOB)], [[], []]);
});

test('films van iemand anders blijven staan als jij alles wist', async () => {
  hapert(); await logIn(ANNA); await sessie.uitloggen(); await logIn(BOB); await sessie.wisAllesAccount();
  assert.deepEqual([await lokaal(), (await leesKopie())?.account], [['m20'], ANNA.id]);
});

test('alles gewist op je andere toestel: hier gaan de kopie en wat nog niet was overgezet ook weg', async () => {
  await logIn(ANNA); assert.deepEqual(hier(), ['m10', 'm20']); assert.ok(await leesKopie());
  await servers[ANNA.id].wisAlles(); await store.syncNu(); assert.deepEqual([hier(), await leesKopie()], [[], null]);
});
test('…en bij een mislukte overzetting ook', async () => {
  hapert(); await logIn(ANNA); await servers[ANNA.id].wisAlles(); await store.syncNu(); assert.deepEqual([hier(), await lokaal(), await leesKopie()], [[], [], null]);
  await open(); assert.deepEqual([hier(), daar(ANNA)], [[], []]);
});
test('…ook als dit toestel het overzetten na dat wissen eerst nog eens probeert', async () => {
  hapert(); await logIn(ANNA); store.koppelSync(servers[ANNA.id])(0); await servers[ANNA.id].wisAlles(); await open();
  assert.deepEqual([hier(), daar(ANNA), await lokaal(), await leesKopie()], [[], [], [], null]);
});
test('was er al lang geleden gewist, dan gaat wat je nu pas overzet niet weg', async () => {
  await servers[ANNA.id].wisAlles(); hapert(); await logIn(ANNA); assert.deepEqual([await lokaal(), (await leesKopie())?.account], [['m20'], ANNA.id]);
  await open(); assert.deepEqual([hier(), daar(ANNA)], [['m20'], ['m20']]);
});

test('een film weggehaald en daarna uitgelogd: de kopie gaat toch weg', async () => {
  await logIn(ANNA); await store.films.remove('m20'); await store.syncNu(); await sessie.uitloggen(); assert.equal(await leesKopie(), null);
});
