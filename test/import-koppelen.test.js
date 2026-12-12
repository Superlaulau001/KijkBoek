// Letterboxd-import (features/import/logic.js): zoeken via de server met tijdelijke fouten, bewaren per deel, de
// samenvatting over alle delen, pauzeren als de server lang wegblijft en nog eens importeren zonder dubbelingen. Nep-fetch en nep-Supabase, geen netwerk; de filmgegevens zijn verzonnen.
import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';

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
globalThis.fetch = async (url, opt = {}) => {
  if (!opt.body) return new Response('nee', { status: 404 });   // alleen de Edge Function (POST) hoort te antwoorden
  const body = JSON.parse(opt.body);
  aanroepen.push(body.verzoeken.length);
  if (storing) return new Response('{"fout":"druk"}', { status: 503 });
  if (druk > 0) { druk--; return new Response('{"fout":"druk"}', { status: 503 }) }
  return new Response(JSON.stringify({ antwoorden: body.verzoeken.map(v => {
    const q = v.params.query || '', jaar = v.params.primary_release_year || '2000';
    const results = q.startsWith('Nergens') ? [] : [{ id: idVan(q), title: q, original_title: q, release_date: jaar + '-05-05', poster_path: '/p.jpg' }];
    return { status: 200, data: { page: 1, results }, at: Date.now() };
  }) }), { status: 200 });
};
Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true });   // Node heeft navigator, maar zonder onLine

const { store } = await import('../src/core/store/index.js');
await store.init();
const { importeer, nieuweImport, IMPORT, collectFilms } = await import('../src/features/import/logic.js');
IMPORT.wacht = 5; IMPORT.deel = 4;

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

test('reviews uit de import zijn privé, ook als ze een openbare review vervangen (S4)', async () => {
  const key = 'm' + idVan('Film R');
  await store.films.put({ key, id: idVan('Film R'), t: 'Film R', rating: 80, logs: [{ d: '2024-08-01', r: 80, rev: 'Mijn openbare review', at: 1, openbaar: true, openbaarGekozen: true }] });
  const kop = 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date\n';
  const dagboek = csv([['2024-08-01', 'Film R', '1970', '', '4', '', '', '2024-08-01'], ['2024-08-02', 'Film S', '1970', '', '3', '', '', '2024-08-02']]);
  await importeer(nieuweImport(collectFilms({ 'diary.csv': dagboek, 'reviews.csv': kop + '2024-08-01,Film R,1970,,4,,Tekst van Letterboxd,,2024-08-01\n2024-08-02,Film S,1970,,3,,Nieuwe review,,2024-08-02' })), () => {});
  const l = store.films.get(key).logs[0];
  assert.equal(l.rev, 'Tekst van Letterboxd'); assert.equal(l.openbaar, false, 'nieuwe tekst uit de import: privé');
  const s = store.films.get('m' + idVan('Film S')).logs[0];
  assert.equal(s.rev, 'Nieuwe review'); assert.notEqual(s.openbaar, true, 'nieuwe kijkbeurt uit de import: privé');
});
