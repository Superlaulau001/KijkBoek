// De verbinding met IndexedDB kan wegvallen terwijl de app open blijft: iOS beëindigt het opslagproces van WebKit als er weinig
// geheugen is en de app op de achtergrond staat. Nagedaan in echte WebKit (dec 2026): daarna mislukte elke bewaaractie, tot de app
// helemaal werd afgesloten. Nu opent core/store/local.js hem vanzelf opnieuw.
import 'fake-indexeddb/auto';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
const local = await import('../src/core/store/local.js');
const { store } = await import('../src/core/store/index.js');
local.HEROPEN.pauze = 1;

// elke geopende verbinding onthouden, en het openen kunnen laten mislukken
const echtOpen = indexedDB.open.bind(indexedDB); let verbindingen = [], openMislukt = 0;
indexedDB.open = (...a) => {
  if (openMislukt > 0) {
    openMislukt--; const r = {}; queueMicrotask(() => { r.error = Object.assign(new Error('Connection to Indexed Database server lost'), { name: 'UnknownError' }); r.onerror?.() }); return r;
  }
  const r = echtOpen(...a); r.addEventListener('success', () => verbindingen.push(r.result)); return r;
};
/** Zoals WebKit na het beëindigen van zijn opslagproces: elke transactie geeft InvalidStateError. meld: ook het 'close'-seintje. */
const valWeg = ({ meld = false } = {}) => { const v = verbindingen.at(-1); v.close(); if (meld) v.onclose?.() };

const film = (n, extra = {}) => ({ id: 'id-' + n, user_id: 'a', key: 'm' + n, film_id: n, dirty: 1, ...extra });
const films = async () => (await local.alleRecords('films_v3')).map(r => r.key).sort();

beforeEach(async () => {
  openMislukt = 0; mem.clear();
  await local.open({ user_id: 'a' }); await local.wisAlles();
  verbindingen = [verbindingen.at(-1)];
});

for (const meld of [false, true]) test(`verbinding weg (${meld ? 'met' : 'zonder'} seintje): bewaren, lezen en weghalen gaan gewoon door`, async () => {
  await local.schrijf({ films_v3: [film(1)] });
  valWeg({ meld });
  await local.schrijf({ films_v3: [film(2)] });
  assert.deepEqual(await films(), ['m1', 'm2']);
  valWeg({ meld });
  assert.equal((await local.recordsVan('films_v3', 'a')).length, 2, 'lezen');
  valWeg({ meld });
  await local.wissel({ schrijf: { films_v3: [film(3)] }, weg: { films_v3: ['id-1'] } });
  valWeg({ meld });
  await local.verwijder({ films_v3: ['id-2'] });
  assert.deepEqual(await films(), ['m3']);
  assert.equal(verbindingen.length, 5, 'één keer opnieuw openen per keer dat hij wegviel');
});

test('veel acties tegelijk na het wegvallen: één keer opnieuw openen, alles bewaard', async () => {
  valWeg();
  await Promise.all([1, 2, 3, 4, 5].map(n => local.schrijf({ films_v3: [film(n)] })));
  assert.deepEqual(await films(), ['m1', 'm2', 'm3', 'm4', 'm5']);
  assert.equal(verbindingen.length, 2);
});

test('de store: een cijfer geven nadat de verbinding wegviel, staat echt op het toestel', async () => {
  await store.init();
  valWeg();
  await store.films.put({ key: 'm550', id: 550, t: 'Fight Club', custom: false, rating: 80, watch: false, logs: [{ d: '2026-12-01', r: 80, rev: '', at: 1 }] });
  await store.init();   // app opnieuw geopend
  assert.equal(store.films.get('m550').rating, 80);
});

test('opnieuw openen lukt ook niet: een fout (dan meldt de app het), en de keer daarna wel', async () => {
  valWeg(); openMislukt = 2;
  await assert.rejects(local.schrijf({ films_v3: [film(1)] }), { name: 'UnknownError' });
  await local.schrijf({ films_v3: [film(1)] });
  assert.deepEqual(await films(), ['m1']);
});

test('iets dat niet te bewaren is: fout, niet eindeloos opnieuw, en niets half bewaard', async () => {
  await assert.rejects(local.schrijf({ films_v3: [film(1), { ...film(2), id: undefined }] }), { name: 'DataError' });
  assert.deepEqual(await films(), []);
  assert.equal(verbindingen.length, 1, 'niet opnieuw geopend');
});

test('de TMDB-cache geeft nooit een fout, ook niet zonder verbinding', async () => {
  valWeg(); openMislukt = 9;
  await local.putMeta([{ id: 1, t: 'X' }], () => []); await local.delMeta([1], () => []);
  openMislukt = 0;
  await local.putMeta([{ id: 1, t: 'X' }], () => []);
  assert.deepEqual(await local.allMeta(), [{ id: 1, t: 'X' }]);
});

test('de kopie van vóór het overzetten: ook na het wegvallen van de verbinding te bewaren, te lezen en te wissen', async () => {
  const K = await import('../src/core/store/kopie.js');
  await K.bewaarKopie({ account: 'a', at: 1 }); valWeg(); assert.equal((await K.leesKopie()).at, 1);
  valWeg(); await K.bewaarKopie({ account: 'a', at: 2 }); assert.equal((await K.leesKopie()).at, 2);
  valWeg(); await K.wisKopieVan('a'); assert.equal(await K.leesKopie(), null);
});

test('openen bij de start lukt pas de derde keer: geen lege reserve', async () => {
  await local.schrijf({ films_v3: [film(1)] });
  openMislukt = 2;
  assert.equal(await local.open({ user_id: 'a' }), 'ok');
  assert.deepEqual(await films(), ['m1']);
  openMislukt = 3;
  assert.equal(await local.open({ user_id: 'a' }), 'reserve', 'blijft het mislukken, dan de reserve');
});

test('is de opslag zelf weg, dan geen lege aanmaken: een fout, en de volgende start maakt hem opnieuw', async () => {
  await local.open({ user_id: 'a' }); valWeg();
  await new Promise((res, rej) => { const r = indexedDB.deleteDatabase('kijkboek'); r.onsuccess = () => res(); r.onerror = () => rej(r.error) });
  await assert.rejects(local.schrijf({ films_v3: [film(1)] }));
  assert.equal(await local.open({ user_id: 'a' }), 'ok');
  assert.deepEqual(await films(), []);
});

test('één start in de reserve: daar staat na de sync alles, en IndexedDB mist later niets van wat er intussen binnenkwam', async () => {
  const server = nepServer({ user_id: 'acc-1' }), rij = (n, r) => server.stuur('films', [{ id: `00000000-0000-4000-8000-00000000000${n}`, key: 'm' + n, film_id: n, rating: r, custom: false, watch: false, upd: 1, extra: {}, created_at: '2026-12-01T00:00:00Z', deleted_at: null }]);
  const start = async () => { await store.init(); await store.wisselNaar('acc-1'); const stop = store.koppelSync(server); await store.syncNu(); return stop };
  const keys = () => store.films.all().map(f => f.key).sort();
  await rij(1, 80);
  await (await start())(); assert.deepEqual(keys(), ['m1']);
  openMislukt = 3;                       // IndexedDB doet het deze keer niet
  const stop = await start(); assert.equal(store.status().opslag, 'reserve');
  assert.deepEqual(keys(), ['m1'], 'de reserve begint leeg, maar haalt alles op');
  await rij(2, 60); await store.syncNu(); assert.deepEqual(keys(), ['m1', 'm2']);
  await stop();
  await (await start())(); assert.equal(store.status().opslag, 'toestel');
  assert.deepEqual(keys(), ['m1', 'm2'], 'm2 kwam binnen terwijl IndexedDB dicht was');
});

test('een reserve van versie 13.18 of ouder deelde zijn cursor met IndexedDB: wat daar toen binnenkwam, komt alsnog', async () => {
  const server = nepServer({ user_id: 'acc-6' }), rij = (n, r) => server.stuur('films', [{ id: `00000000-0000-4000-8000-00000000006${n}`, key: 'm' + n, film_id: n, rating: r, custom: false, watch: false, upd: 1, extra: {}, created_at: '2026-12-01T00:00:00Z', deleted_at: null }]);
  const start = async () => { await store.init(); await store.wisselNaar('acc-6'); const stop = store.koppelSync(server); await store.syncNu(); return stop };
  await rij(1, 80); await (await start())();
  server.zetKlok(Date.parse('2026-12-11T12:00:00Z')); await rij(2, 60);           // kwam binnen in de reserve van de oude versie
  mem.set('kb3-films', '[]'); const c = JSON.parse(mem.get('kb-sync-acc-6')); c.films = { at: '2026-12-12T12:00:00.000Z', id: 'z', gesynct: Date.now(), sinds: 0, rustig: true }; mem.set('kb-sync-acc-6', JSON.stringify(c));
  const stop = await start(); assert.deepEqual(store.films.all().map(f => f.key).sort(), ['m1', 'm2']); await stop();
});

const nieuweFilm = (n, extra) => ({ key: 'm' + n, id: n, t: 'Film ' + n, custom: false, rating: null, watch: false, logs: [], ...extra });
test('wat je in de reserve invulde en nog niet verstuurd was, staat er bij de volgende start gewoon bij', async () => {
  const server = nepServer({ user_id: 'acc-3' }), start = async sync => { await store.init(); await store.wisselNaar('acc-3'); if (!sync) return async () => {}; const s = store.koppelSync(server); await store.syncNu(); return s };
  const log = (d, r, rev = '') => ({ d, r, rev, at: Date.parse(d) });
  let stop = await start(true);
  await store.films.put(nieuweFilm(5, { rating: 70, fav: 9, logs: [log('2026-12-01', 70, 'Mooi')] })); await store.prefs.set('diensten', [8]); await store.syncNu(); await stop();
  openMislukt = 3; await start(false); assert.equal(store.status().opslag, 'reserve'); assert.equal(store.films.all().length, 0);   // zonder internet: een lege app
  await store.films.put(nieuweFilm(5, { watch: true, watchAt: 5 }));                                       // die had je al, met een cijfer
  await store.films.put(nieuweFilm(6, { rating: 90, logs: [log('2026-12-20', 90, 'Nieuw')] }));
  await store.films.put(nieuweFilm(7, { rating: 60, logs: [log('2026-12-21', 60)] })); await store.films.remove('m7');
  await store.prefs.set('diensten', [337]); await store.lists.put({ name: 'Uit de reserve', items: [], at: 1 });
  stop = await start(true);
  const f = store.films.get('m5'); assert.deepEqual([f.rating, f.watch, f.fav, f.logs.map(l => l.rev)], [70, true, 9, ['Mooi']], 'niets kwijt van wat er stond');
  assert.equal(store.films.get('m6').logs[0].rev, 'Nieuw'); assert.equal(store.films.has('m7'), false);
  assert.deepEqual(store.prefs.get('diensten').sort(), [337, 8]); assert.deepEqual(store.lists.all().map(l => l.name), ['Uit de reserve']);
  assert.equal(store.status().nietVerstuurd, 0); assert.deepEqual([...server.tabellen.films.values()].filter(r => !r.deleted_at).map(r => r.key).sort(), ['m5', 'm6']);
  assert.deepEqual([...mem.keys()].filter(k => /^kb3-|-reserve$/.test(k)), [], 'de reserve is weer leeg');
  await stop(); await (await start(true))(); assert.equal(store.films.all().length, 2, 'en het gebeurt maar één keer');
});

for (const uitgelogd of [false, true]) test('alles gewist terwijl de app in de reserve draaide: wat in IndexedDB nog niet verstuurd was, komt daarna niet terug' + (uitgelogd ? ' (ook niet als je daar eerst uitlogde)' : ''), async () => {
  const wie = uitgelogd ? 'acc-7u' : 'acc-7', server = nepServer({ user_id: wie, start: Date.now(), loopt: true }), start = async sync => { await store.init(); await store.wisselNaar(wie); if (!sync) return async () => {}; const s = store.koppelSync(server); await store.syncNu(); return s };
  let stop = await start(true); await store.films.put(nieuweFilm(1, { watch: true, watchAt: Date.now() })); await store.syncNu(); await stop();
  await start(false); await store.films.put(nieuweFilm(2, { watch: true, watchAt: Date.now() }));   // zonder internet
  openMislukt = 3; stop = await start(true); assert.deepEqual([store.status().opslag, store.films.all().length], ['reserve', 1]); await new Promise(r => setTimeout(r, 5));
  if (uitgelogd) { await store.wisAccount(); assert.ok(!mem.get('kb-sync-' + wie).includes('films'), 'IndexedDB haalt straks alles opnieuw op'); await store.wisselNaar(wie); stop = store.koppelSync(server); await store.syncNu(); assert.equal(store.films.all().length, 1) }
  await store.leegAccount(await server.wisAlles()); assert.equal(store.films.all().length, 0); await stop();
  stop = await start(true); assert.deepEqual([store.status().opslag, store.films.all().length, server.tabellen.films.size], ['toestel', 0, 0], 'gewist is gewist'); await stop();
  openMislukt = 3; stop = await start(true); assert.equal(store.status().opslag, 'reserve'); await store.wisAccount({ ookKopie: true }); assert.deepEqual([...mem.keys()].filter(k => k.includes(wie)), [], 'account verwijderd: niets blijft staan');
});

test('uitReserve: dezelfde kijkbeurt opnieuw ingevuld telt één keer; een ander account blijft apart', async () => {
  const { uitReserve } = await import('../src/core/store/naopenen.js'), l = (id, extra) => ({ id, user_id: 'a', film_key: 'm1', d: '2026-01-01', r: 80, rev: '', dirty: 1, updated_at: '2', ...extra });
  const uit = uitReserve({ logs: [l('n1'), l('n2', { r: 60 }), l('n3', { user_id: 'b' }), l('n4', { rev: 'Nu met review' }), l('n5', { dirty: 0, r: 40 }), l('oud', { r: 100, updated_at: '3' })], films_v3: [{ id: 'x', user_id: 'b', key: 'm1', dirty: 1 }] },
    { logs: [l('t1', { dirty: 0 }), l('oud', { r: 20 })], films_v3: [{ id: 'y', user_id: 'a', key: 'm1' }] });
  assert.deepEqual(uit.logs.map(x => x.id), ['n2', 'n3', 'n4', 'oud']); assert.deepEqual(uit.films_v3.map(x => x.id), ['x']);
});

test('de database is weg en opnieuw gemaakt: ook als je meteen iets toevoegt, komen al je films terug van de server', async () => {
  const server = nepServer({ user_id: 'acc-4' }); await store.init(); await store.wisselNaar('acc-4'); let stop = store.koppelSync(server);
  for (const n of [1, 2, 3]) { server.zetKlok(Date.parse(`2026-12-0${n}T12:00:00Z`)); await store.films.put(nieuweFilm(n, { watch: true })); await store.syncNu() }
  await stop(); valWeg(); await new Promise((res, rej) => { const r = indexedDB.deleteDatabase('kijkboek'); r.onsuccess = () => res(); r.onerror = () => rej(r.error) });
  await store.init(); await store.wisselNaar('acc-4'); assert.equal(store.films.all().length, 0);
  await store.films.put(nieuweFilm(9, { watch: true })); stop = store.koppelSync(server); await store.syncNu(); await stop();
  assert.deepEqual(store.films.all().map(f => f.key).sort(), ['m1', 'm2', 'm3', 'm9']);
});

test('de films zijn niet te lezen: niets bewaren en niets synchroniseren, en de volgende start is alles er gewoon', async () => {
  await store.init(); await store.wisselNaar('acc-2');
  await store.films.put({ key: 'm1', id: 1, t: 'X', custom: false, rating: 80, watch: false, logs: [] });
  const echt = IDBIndex.prototype.getAll; IDBIndex.prototype.getAll = () => { throw Object.assign(new Error('kapot'), { name: 'DataError' }) };
  const fout = console.error; console.error = () => {};
  try { assert.deepEqual(await store.init(), { filmsOk: false }) } finally { IDBIndex.prototype.getAll = echt; console.error = fout }
  assert.equal(store.status().opslag, 'niet-klaar');
  await assert.rejects(store.films.put({ key: 'm1', id: 1, t: 'X', custom: false, rating: null, watch: true, logs: [] }));
  assert.throws(() => store.koppelSync(nepServer()), /niet klaar/);
  await store.init(); await store.wisselNaar('acc-2');
  assert.equal(store.films.get('m1').rating, 80);
});
