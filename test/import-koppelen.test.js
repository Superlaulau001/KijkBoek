// Letterboxd-import (features/import/logic.js): zoeken via de server met tijdelijke fouten, bewaren per deel, de
// samenvatting over alle delen, pauzeren als de server lang wegblijft en nog eens importeren zonder dubbelingen. Nep-fetch en nep-Supabase, geen netwerk; de filmgegevens zijn verzonnen.
import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
const { flags } = await import('../src/flags.js');
flags.accounts = true; flags.tmdbServer = true;
mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok-1' } } }) } });

const idVan = q => 1000 + [...q].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 90000, 7);
let druk = 0;                 // zoveel volgende aanroepen: de server is even te druk (503)
let storing = false;          // de server blijft weg (503), tot de test hem weer aanzet
const aanroepen = [];
let zoekNep = null, tmdbUit = false;   // eigen zoekresultaten; de noodknop op de server
globalThis.fetch = async (url, opt = {}) => {
  if (!opt.body) return new Response('nee', { status: 404 });   // alleen de Edge Function (POST) hoort te antwoorden
  const body = JSON.parse(opt.body);
  aanroepen.push(body.verzoeken.length);
  if (storing) return new Response('{"fout":"druk"}', { status: 503 });
  if (tmdbUit) return new Response('{"fout":"tmdb-uit"}', { status: 503 });
  if (druk > 0) { druk--; return new Response('{"fout":"druk"}', { status: 503 }) }
  return new Response(JSON.stringify({ antwoorden: body.verzoeken.map(v => {
    const q = v.params.query || '', jaar = v.params.primary_release_year || '2000';
    const results = zoekNep ? zoekNep(v.params) : q.startsWith('Nergens') ? [] : [{ id: idVan(q), title: q, original_title: q, release_date: jaar + '-05-05', poster_path: '/p.jpg' }];
    return { status: 200, data: { page: 1, results }, at: Date.now() };
  }) }), { status: 200 });
};
Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true });   // Node heeft navigator, maar zonder onLine

const { store } = await import('../src/core/store/index.js');
await store.init();
const { T } = await import('../src/core/tmdb/client.js');
const { importeer, nieuweImport, IMPORT, collectFilms } = await import('../src/features/import/logic.js');
IMPORT.wacht = 5; IMPORT.deel = 4;
const server = nepServer({ user_id: 'acc-1' }); store.koppelSync(server);

const csv = rijen => 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n' + rijen.map(r => r.join(',')).join('\n');

test('server even te druk: opnieuw proberen in plaats van eigen films zonder poster; bewaren per deel, samenvatting klopt', async () => {
  const namen = Array.from({ length: 10 }, (_, i) => 'Film ' + String.fromCharCode(65 + i));
  const diary = csv([...namen.map((n, i) => ['2024-01-0' + (i % 9 + 1), n, '1999', '', '4', '', '', '2024-01-0' + (i % 9 + 1)]),
    ['2024-03-01', 'Film A', '1999', '', '5', 'Yes', '', '2024-03-01']]);   // Film A twee keer gezien
  const list = collectFilms({ 'diary.csv': diary, 'watchlist.csv': 'Date,Name,Year,Letterboxd URI\n2024-02-02,Later Kijken,2001,' });
  druk = 3;
  let stappen = 0;
  const r = await importeer(nieuweImport(list), () => stappen++);
  assert.equal(stappen, 11, 'elke film één stap');
  for (const x of list) assert.equal(x.id, idVan(x.name), `${x.name}: TMDB-id, geen eigen film`);
  assert.deepEqual({ films: r.films, logs: r.logs, watch: r.watch, own: r.own }, { films: 10, logs: 11, watch: 1, own: 0 });
  assert.equal(store.films.get('m' + idVan('Film A')).logs.length, 2);
  assert.ok(aanroepen.length > 3, 'na de drukte gewoon verder');
});

test('blijft de server weg: pauze in plaats van eigen films; daarna verder waar hij was', async () => {
  const namen = Array.from({ length: 6 }, (_, i) => 'Pauze ' + i);
  const list = collectFilms({ 'diary.csv': csv(namen.map((n, i) => ['2024-06-0' + (i + 1), n, '1990', '', '3', '', '', '2024-06-0' + (i + 1)])) });
  const imp = nieuweImport(list);
  let stappen = 0;
  // na het eerste deel (4 films) valt de server weg
  await assert.rejects(importeer(imp, () => { if (++stappen === 4) storing = true }), e => e.onderbroken);
  assert.equal(imp.klaar, 4, 'het eerste deel is bewaard');
  assert.equal(stappen, 4, 'geen stappen voor films die niet gekoppeld zijn');
  for (const n of namen.slice(0, 4)) assert.equal(store.films.get('m' + idVan(n)).logs.length, 1);
  assert.ok(!store.films.all().some(d => d.custom && namen.includes(d.t)), 'geen eigen films door de storing');
  storing = false; stappen = 0;
  const r = await importeer(imp, () => stappen++);
  assert.equal(stappen, 2, 'alleen de rest');
  assert.deepEqual({ films: r.films, logs: r.logs, own: r.own }, { films: 6, logs: 6, own: 0 });
  for (const n of namen) assert.equal(store.films.get('m' + idVan(n)).logs.length, 1);
});

test('nog eens importeren: geen tweede eigen film en geen dubbele kijkbeurten', async () => {
  const bestand = { 'diary.csv': csv([['2024-07-01', 'Nergens Te Vinden', '1970', '', '2', '', '', '2024-07-01'], ['2024-07-02', 'Film Z', '1970', '', '4', '', '', '2024-07-02']]) };
  const r1 = await importeer(nieuweImport(collectFilms(bestand)), () => {});
  const r2 = await importeer(nieuweImport(collectFilms(bestand)), () => {});
  assert.equal(r1.own, 1); assert.equal(r2.own, 1);
  const eigen = store.films.all().filter(d => d.custom && d.t === 'Nergens Te Vinden');
  assert.equal(eigen.length, 1, 'één eigen film');
  assert.equal(eigen[0].logs.length, 1, 'één kijkbeurt');
  assert.equal(store.films.get('m' + idVan('Film Z')).logs.length, 1);
});

const RKOP = 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date\n', WKOP = 'Date,Name,Year,Letterboxd URI\n';
const doe = async bestanden => importeer(nieuweImport(collectFilms(bestanden)), () => {});
const logs = n => store.films.get('m' + idVan(n)).logs.map(l => [l.d, l.r, l.rev]);
const eigen = (n, o) => store.films.put({ key: 'm' + idVan(n), id: idVan(n), t: n, custom: false, rating: 80, watch: false, logs: [], ...o });

test('nog eens importeren zet niets terug wat je in Fillem hebt aangepast; lege velden vult hij wel', async () => {
  const bestand = { 'diary.csv': csv([['2024-06-02', 'Film K', '1979', '', '3', '', '', '2024-06-01'], ['2024-06-03', 'Film L', '1979', '', '4', '', '', '2024-06-03']]), 'reviews.csv': RKOP + '2024-06-02,Film K,1979,,3,,Oude tekst,,2024-06-01\n' };
  await doe(bestand); assert.deepEqual(logs('Film K'), [['2024-06-01', 60, 'Oude tekst']]);
  const d = store.films.kopie(store.films.get('m' + idVan('Film K'))); d.logs[0].r = d.rating = 96; d.logs[0].rev = 'Mijn nieuwe tekst'; await store.films.put(d);
  await doe({ ...bestand, 'reviews.csv': bestand['reviews.csv'] + '2024-06-03,Film L,1979,,4,,Later geschreven,,2024-06-03\n' });
  assert.deepEqual(logs('Film K'), [['2024-06-01', 96, 'Mijn nieuwe tekst']]); assert.equal(store.films.get('m' + idVan('Film K')).rating, 96);
  assert.deepEqual(logs('Film L'), [['2024-06-03', 80, 'Later geschreven']]);
});

test('twee keer dezelfde film op één dag blijven twee kijkbeurten, ook na nog eens importeren', async () => {
  const bestand = { 'diary.csv': csv([['2024-07-01', 'Film M', '1995', '', '4', '', '', '2024-07-01'], ['2024-07-01', 'Film M', '1995', '', '5', 'Yes', '', '2024-07-01']]), 'reviews.csv': RKOP + '2024-07-01,Film M,1995,,4,,Middag,,2024-07-01\n2024-07-01,Film M,1995,,5,Yes,Avond,,2024-07-01\n' };
  await doe(bestand); await doe(bestand);
  assert.deepEqual(logs('Film M'), [['2024-07-01', 80, 'Middag'], ['2024-07-01', 100, 'Avond']]);
});

test('een cijfer zonder datum (Start, Snel raten) krijgt de laatste kijkdatum: geen dubbele kijkbeurt', async () => {
  await eigen('Film N', { rating: 90, logs: [{ d: '', r: 90, rev: '', at: Date.now() }] });
  await doe({ 'diary.csv': csv([['2019-01-01', 'Film N', '1995', '', '3', '', '', '2019-01-01'], ['2020-01-01', 'Film N', '1995', '', '4', '', '', '2020-01-01']]) });
  assert.deepEqual(logs('Film N').sort(), [['2019-01-01', 60, ''], ['2020-01-01', 90, '']]);
});

test("alleen 'gezien' op Letterboxd (niet in het dagboek) is geen extra kijkbeurt als je hem al gezien had", async () => {
  await eigen('Film O', { logs: [{ d: '2010-05-05', r: 80, rev: '', at: 1 }] });
  await doe({ 'watched.csv': WKOP + '2024-01-01,Film O,1995,\n2024-01-01,Film P,1995,\n' });
  assert.deepEqual(logs('Film O'), [['2010-05-05', 80, '']]); assert.deepEqual(logs('Film P'), [['2024-01-01', null, '']]);
});

test('kijklijst zoals op Letterboxd: ook een film die je nog eens wilt zien, maar niet als je hem daarna in Fillem al zag', async () => {
  const lijst = { 'watchlist.csv': WKOP + ['Film Q', 'Film T', 'Film U'].map(n => `2024-01-01,${n},1995,`).join('\n') };
  await eigen('Film T', { logs: [{ d: '2024-02-02', r: 80, rev: '', at: 1 }] });   // na het toevoegen op Letterboxd gezien
  await eigen('Film V', { watch: true, watchAt: 5 }); await eigen('Film W', { watch: true, watchAt: 5, logs: [{ d: '2020-01-01', r: 80, rev: '', at: 1 }] });
  const r = await doe({ ...lijst, 'diary.csv': csv(['Film Q', 'Film V', 'Film W'].map(n => ['2021-10-01', n, '1995', '', '4', '', '', '2021-10-01'])) });
  const op = n => store.films.get('m' + idVan(n)).watch;
  assert.deepEqual({ Q: op('Film Q'), T: op('Film T'), U: op('Film U'), V: op('Film V'), W: op('Film W') }, { Q: true, T: false, U: true, V: false, W: true });
  assert.equal(r.watch, 3, 'Q, U en W');
});

test('Letterboxd en TMDB schelen een jaar: dezelfde titel gaat voor een andere film uit het goede jaar', async () => {
  zoekNep = p => (p.query === 'Niet precies' ? [{ id: 333, title: 'Iets anders', release_date: '2001-01-01' }] : p.primary_release_year ? [{ id: 111, title: 'The Raid on Something Else', release_date: '2011-02-02' }] : [{ id: 222, title: 'The Raid', release_date: '2012-03-08' }]);
  try { await doe({ 'watched.csv': WKOP + '2024-01-01,The Raid,2011,\n2024-01-01,Niet precies,2001,\n' }) } finally { zoekNep = null }
  assert.ok(store.films.get('m222')); assert.equal(store.films.get('m111'), undefined); assert.ok(store.films.get('m333'), 'geen precieze titel: het beste resultaat uit dat jaar');
});

test('de noodknop gaat om tijdens het importeren: pauze, geen eigen films', async () => {
  tmdbUit = true; const imp = nieuweImport(collectFilms({ 'watched.csv': WKOP + '2024-01-01,Film Noodknop,1995,\n' }));
  await assert.rejects(importeer(imp, () => {}), e => e.onderbroken); await new Promise(r => setTimeout(r, 50));
  assert.equal(flags.tmdbUit, true); await assert.rejects(importeer(imp, () => {}), e => e.onderbroken, 'ook als hij vanzelf verder wil');
  tmdbUit = flags.tmdbUit = false; T.key = 'server';
  assert.ok(!store.films.all().some(d => d.t === 'Film Noodknop'));
});

test('gestopt (uitgelogd, alles gewist) of iemand anders ingelogd: er komt niets meer bij', async () => {
  const lijst = t => collectFilms({ 'watched.csv': WKOP + Array.from({ length: 9 }, (_, i) => `2024-01-01,${t} ${i},1995,`).join('\n') }), n = t => store.films.all().filter(d => d.t.startsWith(t)).length;
  const imp = nieuweImport(lijst('Stop')); let k = 0;
  assert.equal(await importeer(imp, () => { if (++k === 6) imp.stop = true }), null); assert.equal(n('Stop'), 4, 'alleen het deel dat al bewaard was');
  const b = nieuweImport(lijst('Ander')); await store.wisselNaar('acc-2'); assert.equal(await importeer(b, () => {}), null); assert.equal(n('Ander'), 0);
  await store.wisselNaar('acc-1'); assert.equal(n('Ander'), 0); assert.equal(n('Stop'), 4);
});

test('een nieuw toestel waar je films nog binnenkomen: de import wacht daarop, dus geen dubbele kijkbeurten en je hartje blijft', async () => {
  const eigen = nepServer({ user_id: 'acc-9' }), rij = o => ({ id: crypto.randomUUID(), created_at: '2026-01-01T00:00:00Z', deleted_at: null, extra: {}, ...o }), id = idVan('Al Gezien'), key = 'm' + id; let los; const weg = new Promise(r => { los = r });
  await eigen.stuur('films', [rij({ key, film_id: id, custom: false, rating: 90, watch: false, fav: 4 })]); await eigen.stuur('kijkbeurten', [rij({ film_key: key, d: '2024-04-04', r: 90, rev: 'van je vorige telefoon', at: 1, openbaar: false })]);
  const traag = { ...eigen, haal: async (...a) => { await weg; return eigen.haal(...a) } }, list = () => collectFilms({ 'diary.csv': csv([['2024-04-04', 'Al Gezien', '2000', '', '3', '', '', '2024-04-04']]) });
  await store.wisAccount(); await store.wisselNaar('acc-9'); store.koppelSync(traag); const imp = importeer(nieuweImport(list()), () => {}); await new Promise(r => setTimeout(r, 20));
  assert.equal(store.films.has(key), false, 'nog niets bewaard'); los(); assert.equal((await imp).films, 1);
  const d = store.films.get(key); assert.deepEqual([d.logs.length, d.logs[0].rev, d.rating, d.fav], [1, 'van je vorige telefoon', 90, 4]);
  // komt er niets binnen (geen verbinding), dan is het een gewone pauze
  eigen.zetOffline(true); await store.wisAccount(); await store.wisselNaar('acc-9'); console.warn = () => {}; store.koppelSync(eigen); const later = nieuweImport(list());
  await assert.rejects(importeer(later, () => {}), e => e.onderbroken); assert.equal(store.films.all().length, 0);
  eigen.zetOffline(false); assert.equal((await importeer(later, () => {})).films, 1); assert.equal(store.films.get(key).logs.length, 1); store.koppelSync(eigen)();
});

test('reviews uit de import zijn privé; een review die er al stond, openbaar of niet, blijft staan (S4)', async () => {
  const key = 'm' + idVan('Film R');
  await store.films.put({ key, id: idVan('Film R'), t: 'Film R', rating: 80, logs: [{ d: '2024-08-01', r: 80, rev: 'Mijn openbare review', at: 1, openbaar: true, openbaarGekozen: true }] });
  const kop = 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date\n';
  const dagboek = csv([['2024-08-01', 'Film R', '1970', '', '4', '', '', '2024-08-01'], ['2024-08-02', 'Film S', '1970', '', '3', '', '', '2024-08-02']]);
  await importeer(nieuweImport(collectFilms({ 'diary.csv': dagboek, 'reviews.csv': kop + '2024-08-01,Film R,1970,,4,,Tekst van Letterboxd,,2024-08-01\n2024-08-02,Film S,1970,,3,,Nieuwe review,,2024-08-02' })), () => {});
  const l = store.films.get(key).logs[0];
  assert.equal(l.rev, 'Mijn openbare review'); assert.equal(l.openbaar, true);
  const s = store.films.get('m' + idVan('Film S')).logs[0];
  assert.equal(s.rev, 'Nieuwe review'); assert.notEqual(s.openbaar, true, 'nieuwe kijkbeurt uit de import: privé');
});
