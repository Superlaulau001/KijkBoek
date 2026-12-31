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

test('later nog eens gezien, op Letterboxd zonder cijfer: het cijfer dat je in Fillem gaf blijft dat van de film', async () => {
  const rij = (dag, cijfer = '') => `${dag},Film Cijfer,1979,,${cijfer},Yes,,${dag}\n`, KOP = 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n', film = () => store.films.get('m' + idVan('Film Cijfer'));
  await eigen('Film Cijfer', { rating: 90, logs: [{ d: '2020-03-03', r: 90, rev: '', at: Date.parse('2020-03-03') }] });
  await doe({ 'diary.csv': KOP + rij('2023-06-01') }); assert.equal(film().rating, 90); assert.deepEqual(logs('Film Cijfer').sort(), [['2020-03-03', 90, ''], ['2023-06-01', 90, '']]);
  await store.syncNu(); const voor = JSON.stringify(film()); await doe({ 'diary.csv': KOP + rij('2023-06-01') }); assert.equal(JSON.stringify(film()), voor, 'nog eens importeren verandert niets');
  // een oudere zonder cijfer blijft zonder; en geeft het bestand wel een cijfer, dan telt dat
  await doe({ 'diary.csv': KOP + rij('2023-06-01') + rij('2010-01-01') + rij('2024-01-01', '2') }); assert.equal(film().rating, 40); assert.deepEqual(logs('Film Cijfer').sort()[0], ['2010-01-01', null, '']);
  // nooit een cijfer gegeven: dan komt er ook geen
  await doe({ 'diary.csv': KOP + rij('2023-06-01').replace('Film Cijfer', 'Film Geen') }); assert.equal(store.films.get('m' + idVan('Film Geen')).rating, null);
});

const wijzig = async (n, f) => { const d = store.films.kopie(store.films.get('m' + idVan(n))); f(d); await store.films.put(d) };
const DAGBOEK = 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n';

test('de datum in Fillem verbeterd en nog eens importeren: geen tweede kijkbeurt, ook niet de derde keer', async () => {
  const bestand = { 'diary.csv': DAGBOEK + '2024-06-02,Datum A,1979,,3,,,2024-06-01\n' };
  await doe(bestand); await wijzig('Datum A', d => { d.logs[0].d = '2024-05-28' });
  await doe(bestand); await doe(bestand); assert.deepEqual(logs('Datum A'), [['2024-05-28', 60, '']]);
  // een nieuwer bestand, waarin je hem nog eens zag
  await doe({ 'diary.csv': bestand['diary.csv'] + '2024-07-02,Datum A,1979,,4,Yes,,2024-07-01\n' });
  assert.deepEqual(logs('Datum A').sort(), [['2024-05-28', 60, ''], ['2024-07-01', 80, '']]);
});

test('op Letterboxd iets weggehaald, waardoor de rijen verschuiven: een verbeterde datum wordt nog steeds herkend', async () => {
  const rij = '2024-06-02,Datum E,1979,,3,,,2024-06-01\n', samen = '2024-06-02,Datum F,1979,,3,,,2019-01-01\n2024-06-02,Datum F,1979,,5,Yes,,2020-01-01\n';
  await doe({ 'diary.csv': DAGBOEK + '2024-01-01,Datum Weg,1979,,3,,,2024-01-01\n' + rij + samen }); await wijzig('Datum E', d => { d.logs[0].d = '2024-05-28' }); await wijzig('Datum F', d => { d.logs.find(l => l.r === 100).d = '2021-05-05' });
  await doe({ 'diary.csv': DAGBOEK + rij + samen }); assert.deepEqual(logs('Datum E'), [['2024-05-28', 60, '']]);
  assert.deepEqual(logs('Datum F').sort(), [['2019-01-01', 60, ''], ['2021-05-05', 100, '']], 'op één dag ingevoerd: elk bij zijn eigen');
});

test('twee kijkbeurten op dezelfde dag ingevuld, en de rijen schoven op: elk cijfer blijft bij zijn eigen kijkbeurt', async () => {
  // keuring 29 december 2026, nummer 96: de tweede kreeg in het nieuwere bestand het rijnummer dat de eerste eerst had
  const weg = '2024-05-01,Datum Weg,1979,,3,,,2024-04-30\n', twee = (n, d1, c1, d2, c2) => `2024-05-01,${n},1979,,${c1},,,${d1}\n2024-05-01,${n},1979,,${c2},Yes,,${d2}\n`;
  const rijen = twee('Datum K', '2019-01-01', '', '2021-01-01', '5') + twee('Datum L', '2021-01-01', '', '2021-01-01', '4');
  await doe({ 'diary.csv': DAGBOEK + weg + rijen }); const goed = [[['2019-01-01', null, ''], ['2021-01-01', 100, '']], [['2021-01-01', null, ''], ['2021-01-01', 80, '']]], nu = () => ['Datum K', 'Datum L'].map(n => logs(n).sort());
  assert.deepEqual(nu(), goed); await doe({ 'diary.csv': DAGBOEK + rijen }); assert.deepEqual(nu(), goed);
  await wijzig('Datum K', d => { d.logs.find(l => l.r === 100).d = '2022-02-02' }); await doe({ 'diary.csv': DAGBOEK + weg + weg + rijen }); assert.deepEqual(logs('Datum K').sort(), [['2019-01-01', null, ''], ['2022-02-02', 100, '']], 'ook met een datum die je hier verbeterde');
});

test('je gaf een kijkbeurt de datum van een andere, en die andere ook een nieuwe: er komt er geen bij', async () => {
  const rij = '2019-01-03,Datum G,1979,,4,,,2019-01-01\n2021-05-06,Datum G,1979,,2,Yes,,2021-05-05\n', bestand = { 'diary.csv': DAGBOEK + '2018-01-01,Datum Weg,1979,,3,,,2018-01-01\n' + rij };
  await doe(bestand); await wijzig('Datum G', d => { const [a, b] = [...d.logs].sort((x, y) => (x.d < y.d ? -1 : 1)); a.d = '2021-05-05'; b.d = '2020-02-02' });
  await doe(bestand); assert.deepEqual(logs('Datum G').sort(), [['2020-02-02', 40, ''], ['2021-05-05', 80, '']]);
  await doe({ 'diary.csv': DAGBOEK + rij }); assert.deepEqual(logs('Datum G').sort(), [['2020-02-02', 40, ''], ['2021-05-05', 80, '']], 'ook niet als de rijen verschoven');
});

test('de datums van twee kijkbeurten omgewisseld in Fillem: een review uit een nieuwer bestand komt bij de goede', async () => {
  const bestand = { 'diary.csv': DAGBOEK + '2024-06-02,Datum I,1979,,3,,,2024-06-01\n2024-07-02,Datum I,1979,,5,Yes,,2024-07-01\n' };
  await doe(bestand); await wijzig('Datum I', d => { const [a, b] = d.logs.sort((x, y) => x.at - y.at); [a.d, b.d] = [b.d, a.d] });
  await doe({ ...bestand, 'reviews.csv': RKOP + '2024-06-02,Datum I,1979,,3,,Eerste keer,,2024-06-01\n' }); assert.deepEqual(logs('Datum I').sort(), [['2024-06-01', 100, ''], ['2024-07-01', 60, 'Eerste keer']]);
});

test('twee keer op één dag in Fillem en één keer op Letterboxd: het cijfer van de film blijft dat van je laatste kijkbeurt', async () => {
  const nu = Date.now(); await eigen('Datum J', { rating: 90, logs: [{ d: '2024-07-01', r: 90, rev: '', at: nu + 1 }, { d: '2024-07-01', r: 60, rev: '', at: nu }] });
  await doe({ 'diary.csv': DAGBOEK + '2024-07-02,Datum J,1979,,1,,,2024-07-01\n' }); assert.equal(store.films.get('m' + idVan('Datum J')).rating, 90); assert.equal(logs('Datum J').length, 2);
});

test('twee kijkbeurten, en in Fillem kreeg de ene de datum van de andere: het blijven er twee, elk met zijn eigen cijfer en review', async () => {
  const bestand = { 'diary.csv': DAGBOEK + '2024-06-02,Datum B,1979,,3,,,2024-06-01\n2024-07-02,Datum B,1979,,5,Yes,,2024-07-01\n' };
  await doe(bestand); await wijzig('Datum B', d => { d.logs.find(l => l.d === '2024-06-01').d = '2024-07-01' });
  await doe({ ...bestand, 'reviews.csv': RKOP + '2024-06-02,Datum B,1979,,3,,Eerste keer,,2024-06-01\n2024-07-02,Datum B,1979,,5,Yes,Tweede keer,,2024-07-01\n' });
  assert.deepEqual(logs('Datum B').sort(), [['2024-07-01', 100, 'Tweede keer'], ['2024-07-01', 60, 'Eerste keer']]);
});

test('zelf ingevuld in Fillem, daarna geïmporteerd en pas toen de datum verbeterd: nog eens importeren maakt geen tweede', async () => {
  const bestand = { 'diary.csv': DAGBOEK + ['Datum C', 'Datum D'].map(n => `2024-06-02,${n},1979,,3,,,2024-06-01`).join('\n') + '\n' };
  await eigen('Datum C', { rating: 90, logs: [{ d: '', r: 90, rev: '', at: Date.now() }] });            // op Start gekozen
  await eigen('Datum D', { rating: 90, logs: [{ d: '2024-06-01', r: 90, rev: '', at: Date.now() }] });  // zelf op dezelfde dag gezet
  await doe(bestand); for (const n of ['Datum C', 'Datum D']) await wijzig(n, d => { d.logs[0].d = '2024-05-28' });
  await doe(bestand); for (const n of ['Datum C', 'Datum D']) assert.deepEqual(logs(n), [['2024-05-28', 90, '']]);
});

test('nog eens hetzelfde bestand: niets verandert, dus er gaat niets opnieuw naar de server', async () => {
  const rijen = Array.from({ length: 30 }, (_, i) => `2024-01-0${i % 9 + 1},Zelfde ${i},1990,,4,,,2024-01-0${i % 9 + 1}`).join('\n') + '\n';
  const bestand = { 'diary.csv': DAGBOEK + rijen, 'watched.csv': WKOP + '2024-01-01,Zelfde gezien,1990,\n', 'watchlist.csv': WKOP + '2024-01-01,Zelfde lijst,1990,\n', 'reviews.csv': RKOP + '2024-01-01,Zelfde 0,1990,,4,,Mooi,,2024-01-01\n2024-03-01,Zelfde 1,1990,,4,,Zonder datum,,\n' };
  await doe(bestand); await store.syncNu(); assert.equal(store.status().nietVerstuurd, 0);
  const stand = () => JSON.stringify(store.films.all().filter(d => d.t.startsWith('Zelfde'))), voor = stand();
  const r = await doe(bestand); assert.equal(store.status().nietVerstuurd, 0); assert.equal(stand(), voor);
  assert.deepEqual([r.films, r.logs, r.revs, r.watch], [31, 31, 2, 1], 'de samenvatting vertelt gewoon wat er in het bestand staat');
  await doe({ ...bestand, 'reviews.csv': bestand['reviews.csv'] + '2024-01-03,Zelfde 2,1990,,4,,Later erbij,,2024-01-03\n' });
  assert.equal(store.status().nietVerstuurd, 2, 'alleen de film en de kijkbeurt die echt veranderden'); await store.syncNu();
  await doe({ ...bestand, 'diary.csv': DAGBOEK + rijen.slice(rijen.indexOf('\n') + 1) }); assert.equal(store.status().nietVerstuurd, 0, 'ook als op Letterboxd iets weg is, en alles erna een rij opschoof');
});

test('een review zonder kijkdatum komt er in een nieuwer bestand niet nog eens bij', async () => {
  const review = RKOP + '2023-03-10,Los A,1990,,3,,Zonder datum,,\n2024-03-10,Los B,1990,,3,,Ook zonder,,\n';
  await doe({ 'watched.csv': WKOP + '2023-03-10,Los A,1990,\n', 'diary.csv': DAGBOEK + '2020-01-01,Los B,1990,,3,,,2020-01-01\n', 'reviews.csv': review });
  const oud = [logs('Los A'), logs('Los B')]; assert.deepEqual(oud, [[['2023-03-10', 60, 'Zonder datum']], [['2020-01-01', 60, 'Ook zonder']]]);
  // daarna op Letterboxd: Los A nog eens gezien, en bij Los B een oudere kijkbeurt ingevuld
  await doe({ 'diary.csv': DAGBOEK + '2020-01-01,Los B,1990,,3,,,2020-01-01\n2024-05-05,Los A,1990,,3,,,2024-05-05\n2024-05-06,Los B,1990,,3,,,2022-02-02\n', 'reviews.csv': review });
  assert.deepEqual(logs('Los A'), [...oud[0], ['2024-05-05', 60, '']]); assert.deepEqual(logs('Los B'), [...oud[1], ['2022-02-02', 60, '']]);
  // staat die review er al, dan blijft een andere kijkbeurt zonder cijfer zonder cijfer
  await eigen('Los F', { logs: [{ d: '2010-05-05', r: null, rev: '', at: 1 }, { d: '2011-05-05', r: 80, rev: 'Al in Fillem', at: 2 }] });
  await doe({ 'reviews.csv': RKOP + '2023-03-10,Los F,1990,,3,,Al in Fillem,,\n', 'watched.csv': WKOP + '2023-03-10,Los F,1990,\n' }); assert.deepEqual(logs('Los F'), [['2010-05-05', null, ''], ['2011-05-05', 80, 'Al in Fillem']]);
});

test('een review zonder kijkdatum komt bij de kijkbeurt die je in Fillem al had, tenzij daar al een review staat', async () => {
  const bestand = { 'watched.csv': WKOP + ['Los C', 'Los D', 'Los E'].map(n => `2023-03-10,${n},1990,`).join('\n') + '\n', 'reviews.csv': RKOP + ['Los C', 'Los D', 'Los E'].map(n => `2023-03-10,${n},1990,,3,,Van Letterboxd,,`).join('\n') + '\n' };
  await eigen('Los C', { logs: [{ d: '2010-05-05', r: 80, rev: '', at: 1 }] }); await eigen('Los D', { logs: [{ d: '2010-05-05', r: 80, rev: 'Van mij', at: 1 }] });
  await eigen('Los E', { logs: [{ d: '2025-05-05', r: 80, rev: '', at: 1 }] });   // pas later in Fillem gezien: daar ging die review niet over
  await doe(bestand); await wijzig('Los C', d => { d.logs[0].rev = 'Verbeterd' }); await doe(bestand);
  assert.deepEqual(logs('Los C'), [['2010-05-05', 80, 'Verbeterd']]);
  assert.deepEqual(logs('Los D').sort(), [['2010-05-05', 80, 'Van mij'], ['2023-03-10', 60, 'Van Letterboxd']]);
  assert.deepEqual(logs('Los E').sort(), [['2023-03-10', 60, 'Van Letterboxd'], ['2025-05-05', 80, '']]);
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

test('cijfer zonder datum én een eigen kijkbeurt met datum: de kijkbeurt van Letterboxd die over is hoort bij dat cijfer, maar een latere niet', async () => {
  await eigen('Dag A', { logs: [{ d: '', r: 90, rev: '', at: Date.now() }, { d: '2024-08-08', r: 70, rev: '', at: Date.now() + 1 }] });
  await doe({ 'diary.csv': DAGBOEK + '2019-01-01,Dag A,1995,,3,,,2019-01-01\n' }); assert.deepEqual(logs('Dag A').sort(), [['2019-01-01', 90, ''], ['2024-08-08', 70, '']]);
  // hier hoorde alles al ergens bij: het cijfer zonder datum blijft over. Een nieuwe kijkbeurt in een nieuwer bestand is een andere.
  const een = DAGBOEK + '2019-01-01,Dag B,1995,,3,,,2019-01-01\n'; await eigen('Dag B', { logs: [{ d: '', r: 90, rev: '', at: Date.now() }, { d: '2019-01-01', r: 70, rev: '', at: Date.now() + 1 }] });
  await doe({ 'diary.csv': een }); await doe({ 'diary.csv': een + '2025-01-04,Dag B,1995,,4,Yes,,2025-01-04\n' });
  assert.deepEqual(logs('Dag B').sort(), [['', 90, ''], ['2019-01-01', 70, ''], ['2025-01-04', 80, '']]);
});

test('kijklijst zoals op Letterboxd: ook een film die je nog eens wilt zien, maar niet als je hem daarna in Fillem al zag', async () => {
  const lijst = { 'watchlist.csv': WKOP + ['Film Q', 'Film T', 'Film U'].map(n => `2024-01-01,${n},1995,`).join('\n') };
  await eigen('Film T', { logs: [{ d: '2024-02-02', r: 80, rev: '', at: 1 }] });   // na het toevoegen op Letterboxd gezien
  await eigen('Film V', { watch: true, watchAt: 5 }); await eigen('Film W', { watch: true, watchAt: Date.parse('2022-01-01'), logs: [{ d: '2020-01-01', r: 80, rev: '', at: 1 }] });   // W: om nog eens te zien
  const r = await doe({ ...lijst, 'diary.csv': csv(['Film Q', 'Film V', 'Film W'].map(n => ['2021-10-01', n, '1995', '', '4', '', '', '2021-10-01'])) });
  const op = n => store.films.get('m' + idVan(n)).watch;
  assert.deepEqual({ Q: op('Film Q'), T: op('Film T'), U: op('Film U'), V: op('Film V'), W: op('Film W') }, { Q: true, T: false, U: true, V: false, W: true });
  assert.equal(r.watch, 3, 'Q, U en W');
});

test('zelf op je kijklijst gezet om nog eens te zien: hij blijft staan als je hem volgens Letterboxd jaren geleden al zag', async () => {
  for (const n of ['Lijst A', 'Lijst B', 'Lijst C']) await eigen(n, { rating: null, watch: true, watchAt: Date.parse('2024-06-01T18:00') });
  await doe({ 'diary.csv': DAGBOEK + '2019-03-02,Lijst A,1979,,4,,,2019-03-01\n2024-06-09,Lijst B,1979,,4,,,2024-06-08\n', 'watched.csv': WKOP + '2019-03-01,Lijst C,1979,\n' });
  const op = n => { const d = store.films.get('m' + idVan(n)); return [d.logs.length, d.watch, !!d.watchAt] };
  assert.deepEqual([op('Lijst A'), op('Lijst B'), op('Lijst C')], [[1, true, true], [1, false, false], [1, true, true]], 'B zag je ná het toevoegen');
  // al gezien, daarna op je kijklijst gezet, en volgens een nieuwer bestand zag je hem toen nog eens: dezelfde dag telt ook
  const rij = '2019-03-02,Lijst D,1979,,4,,,2019-03-01\n2019-03-02,Lijst E,1979,,4,,,2019-03-01\n'; await doe({ 'diary.csv': DAGBOEK + rij });
  for (const n of ['Lijst D', 'Lijst E']) await wijzig(n, d => { d.watch = true; d.watchAt = new Date(2024, 5, 1, 18).getTime() });
  await doe({ 'diary.csv': DAGBOEK + rij + '2024-06-02,Lijst D,1979,,4,Yes,,2024-06-01\n' }); assert.deepEqual([op('Lijst D'), op('Lijst E')], [[2, false, false], [1, true, true]]);
  // in Fillem gezien en dezelfde avond op je kijklijst gezet, voor nog een keer: een oude kijkbeurt uit het bestand verandert daar niets aan
  await eigen('Lijst F', { watch: true, watchAt: new Date(2024, 5, 1, 23).getTime(), logs: [{ d: '2024-06-01', r: 80, rev: '', at: 1 }] });
  await doe({ 'diary.csv': DAGBOEK + rij.replace('Lijst D', 'Lijst F') }); assert.deepEqual(op('Lijst F'), [2, true, true]);
});

test('de samenvatting telt als gezien alleen wat het bestand zelf als gezien noemt', async () => {
  await eigen('Telling A', { logs: [{ d: '2020-01-01', r: 80, rev: '', at: 1 }] });
  const r = await doe({ 'diary.csv': DAGBOEK + ['Telling B', 'Telling C', 'Telling D'].map(n => `2024-01-01,${n},1990,,4,,,2024-01-01`).join('\n') + '\n', 'watchlist.csv': WKOP + '2024-01-01,Telling A,1990,\n' });
  assert.deepEqual([r.films, r.logs, r.watch], [3, 3, 1]);
});

test('vond TMDB een film eerst niet en later wel, dan staat hij er bij nog eens importeren niet twee keer', async () => {
  // steeds een ander jaar: een zoekopdracht die al eens gedaan is, komt een kwartier lang uit het geheugen (core/tmdb/geheugen.js)
  const bestand = (jaar, eerst = '') => ({ 'diary.csv': DAGBOEK + eerst + `2024-06-02,Eerst Onbekend,${jaar},,3,,,2024-06-01\n`, 'watchlist.csv': WKOP + `2024-06-02,Eerst Onbekend Ook,${jaar},\n` });
  const van = () => store.films.all().filter(d => d.t.startsWith('Eerst Onbekend')).map(d => [d.t, d.custom, d.logs.length, d.watch]).sort();
  zoekNep = () => []; try { await doe(bestand(1979)) } finally { zoekNep = null }
  const eerst = van(); assert.deepEqual(eerst, [['Eerst Onbekend Ook', true, 0, true], ['Eerst Onbekend', true, 1, false]]);
  const d = store.films.kopie(store.films.all().find(x => x.t === 'Eerst Onbekend')); d.logs[0].d = '2024-05-28'; await store.films.put(d);
  await doe(bestand(1980)); assert.deepEqual(van(), eerst, 'ook niet als je de datum intussen verbeterde');
  await doe(bestand(1981, '2024-01-01,Eerder,1979,,3,,,2024-01-01\n')); assert.deepEqual(van(), eerst, 'ook niet als de rijen verschoven');
  // een eigen film die toevallig zo heet, is een andere film
  await store.films.put({ key: 'm1800000000001', id: 1800000000001, t: 'Zelfde naam', custom: true, rating: null, watch: false, logs: [{ d: '2020-01-01', r: 80, rev: '', at: 1 }] });
  await doe({ 'diary.csv': DAGBOEK + '2024-06-02,Zelfde naam,1979,,3,,,2020-01-01\n' }); assert.equal(store.films.get('m' + idVan('Zelfde naam')).logs.length, 1); assert.equal(store.films.get('m1800000000001').logs.length, 1);
});

// Tot 13.57 las de app een CSV die Excel op Windows bewaarde verkeerd: 'Amélie' werd 'Am\uFFFDlie', en een eigen film (bij nummer 41 van de keuring van 29 december 2026)
test('een bestand dat de app vroeger verkeerd las, nog eens: dezelfde films, en de accenten staan er nu goed', async () => {
  const eerst = s => s.replace(/[\u0080-\uFFFF]/g, '\uFFFD').replace('\uFFFD\uFFFD!', '\uFFFD!'), tekst = 'Eén van de “mooiste”. Wat een café”!';   // twee kapotte tekens naast elkaar kunnen er één worden
  const bestand = jaar => ({ 'diary.csv': DAGBOEK + `2024-06-02,Amélie Proef,${jaar},,4,,,2024-06-01\n2024-06-03,Gewoon Proef,${jaar},,4,,,2024-06-03\n`, 'watchlist.csv': WKOP + `2024-06-05,Così Proef,${jaar},\n`,
    'reviews.csv': RKOP + `2024-06-02,Amélie Proef,${jaar},,4,,${tekst},,2024-06-01\n2024-06-03,Gewoon Proef,${jaar},,4,,Één keer is genoeg,,2024-06-03\n` });
  const van = () => store.films.all().filter(d => d.t.endsWith(' Proef')).map(d => [d.t, d.custom, d.watch, ...d.logs.map(l => l.rev)]).sort();
  zoekNep = p => (/^Gewoon/.test(p.query) ? [{ id: 987, title: 'Gewoon Proef', release_date: '1979-01-01' }] : []);
  try {
    await doe(Object.fromEntries(Object.entries(bestand(1979)).map(([k, v]) => [k, eerst(v)])));
    assert.deepEqual(van(), [['Am\uFFFDlie Proef', true, false, eerst(tekst)], ['Cos\uFFFD Proef', true, true], ['Gewoon Proef', false, false, '\uFFFD\uFFFDn keer is genoeg']]); zoekNep = null;
    zoekNep = p => [{ id: /^Gewoon/.test(p.query) ? 987 : idVan(p.query), title: p.query, release_date: '1980-01-01' }]; await doe(bestand(1980));
  } finally { zoekNep = null }
  assert.deepEqual(van(), [['Amélie Proef', true, false, tekst], ['Così Proef', true, true], ['Gewoon Proef', false, false, 'Één keer is genoeg']]);
  // een andere film die er alleen op lijkt, en een tekst die je hier zelf anders maakte
  const d = store.films.kopie(store.films.all().find(x => x.t === 'Amélie Proef')); d.t = 'B\uFFFDb Proef'; d.logs[0].rev = 'M\uFFFDn eigen tekst'; await store.films.put(d);
  await doe({ 'diary.csv': DAGBOEK + '2024-06-02,Bob Proef,1981,,4,,,2024-06-01\n', 'reviews.csv': RKOP + '2024-06-02,Bob Proef,1981,,4,,Mijn tekst,,2024-06-01\n' });
  assert.deepEqual(van().slice(0, 2), [['Bob Proef', false, false, 'Mijn tekst'], ['B\uFFFDb Proef', true, false, 'M\uFFFDn eigen tekst']]);
});

test('staat zo een film in een lijst, dan staat de titel daarna ook daar goed (die zien je vrienden). En een review zonder datum komt er niet nog eens bij', async () => {
  const eerst = s => s.replace(/[\u0080-\uFFFF]/g, '\uFFFD'), bestand = { 'watched.csv': WKOP + '2024-06-10,Vélo Proef,1979,\n', 'reviews.csv': RKOP + '2024-06-10,Vélo Proef,1979,,4,,Een café om nooit te vergeten,,\n' };
  zoekNep = () => [];
  try {
    await doe(Object.fromEntries(Object.entries(bestand).map(([k, v]) => [k, eerst(v)]))); const d = store.films.all().find(x => x.t === 'V\uFFFDlo Proef'), lid = crypto.randomUUID();
    await store.lists.put({ id: lid, name: 'Fietsen', items: [{ id: 5, t: 'Heat', at: 2 }, { id: d.id, t: d.t, at: 1 }], at: 1, upd: 1 });
    await doe({ ...bestand, 'diary.csv': DAGBOEK + '2024-06-20,Vélo Proef,1979,,4,,,2024-06-01\n' });   // en later zette je hem ook in je dagboek
    const nu = store.films.get(d.key), L = store.lists.get(lid); assert.deepEqual([nu.t, nu.logs.length, nu.logs.map(l => l.rev).filter(Boolean)], ['Vélo Proef', 2, ['Een café om nooit te vergeten']]);
    assert.deepEqual(L.items.map(i => i.t), ['Heat', 'Vélo Proef']); assert.ok(L.upd > 1, 'zo gaat het ook naar je andere toestellen');
  } finally { zoekNep = null }
});

test('twee eigen films met dezelfde titel: nog eens importeren maakt er geen vier van', async () => {
  const bestand = { 'diary.csv': DAGBOEK + '2024-06-02,Nergens Tweeling,1950,,3,,,2024-06-01\n2024-06-02,Nergens Tweeling,2015,,4,,,2024-06-02\n' };
  const van = () => store.films.all().filter(d => d.t === 'Nergens Tweeling').map(d => d.logs.map(l => [l.d, l.r, l.rev])).sort();
  await doe(bestand); assert.deepEqual(van(), [[['2024-06-01', 60, '']], [['2024-06-02', 80, '']]]);
  await doe({ ...bestand, 'reviews.csv': RKOP + '2024-06-02,Nergens Tweeling,2015,,4,,Van 2015,,2024-06-02\n' }); assert.deepEqual(van(), [[['2024-06-01', 60, '']], [['2024-06-02', 80, 'Van 2015']]]);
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
  await assert.rejects(importeer(later, () => {}), e => e.onderbroken && e.films); assert.equal(store.films.all().length, 0);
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
