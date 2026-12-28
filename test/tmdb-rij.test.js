// De rij van core/tmdb/meta.js (want): de film die je opent gaat meteen, lijsten blijven in de rij en worden gebundeld
// getekend, geen dubbele verzoeken, en geen kringetje als de klok van het toestel voorloopt.
// Via de server (flags.tmdbServer) met nep-fetch en nep-Supabase; geen netwerk, de filmgegevens zijn verzonnen.
import './hulp/zonder-toeval.js';
import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
if (!('onLine' in navigator)) Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
const { flags } = await import('../src/flags.js');
flags.accounts = true; flags.tmdbServer = true;
mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok-1' } } }) } });

const DAG = 864e5;
let serverAt = () => Date.now();   // ophaaldatum die de nep-server meegeeft
let ophouden = null;               // zolang dit een Promise is, wacht de nep-server met antwoorden
let tAntwoord = 0;
let landen = false;                // geeft de nep-server het land mee? (de oude serverfunctie niet)
let afbreken = 0;                  // zoveel volgende antwoorden breken halverwege af (iOS: app even weg, ander netwerk)
const aanroepen = [];              // per aanroep de paden; '+' = met extra's (volledig)
globalThis.fetch = async (url, opt = {}) => {
  const body = JSON.parse(opt.body);
  aanroepen.push(body.verzoeken.map(v => v.pad + (v.params.append_to_response ? '+' : '')));
  if (ophouden) await ophouden;
  if (afbreken > 0) { afbreken--; return new Response(new ReadableStream({ start(c) { c.error(new TypeError('Load failed')) } }), { status: 200 }) }
  tAntwoord = Date.now();
  return new Response(JSON.stringify({ antwoorden: body.verzoeken.map(v => {
    const id = +v.pad.split('/')[2], data = { id, title: 'Verzonnen ' + id, backdrop_path: null };
    if (v.params.append_to_response) { data.translations = { translations: [] }; if (landen) data.origin_country = ['FI'] }
    return { status: 200, data, at: serverAt() };
  }) }), { status: 200 });
};

const { store } = await import('../src/core/store/index.js');
await store.init();   // meta.js bewaart binnengekomen gegevens in store.tmdbCache
const { want, wantMetLand, META, onMetaChange, tmdbRustig, hasFailed, OPNIEUW, refreshWatchlist, bewaarRonde, aanraders, loadMetaCache } = await import('../src/core/tmdb/meta.js');
const slaap = ms => new Promise(r => setTimeout(r, ms));
async function wachtTot(f, ms = 3000) { const t0 = Date.now(); while (!f()) { if (Date.now() - t0 > ms) throw new Error('te lang gewacht'); await slaap(3) } }
const rustig = () => wachtTot(() => tmdbRustig());
const keer = id => aanroepen.flat().filter(p => p === '/movie/' + id || p === '/movie/' + id + '+').length;

test('de film die je opent gaat vóór een volle rij en wordt meteen getekend', async () => {
  aanroepen.length = 0;
  for (let id = 1001; id <= 1040; id++) want(id, false);   // 40 posters in de rij
  let getekend = 0;
  const uit = onMetaChange(() => { if (!getekend) getekend = Date.now() });
  want(2001, true, true, true);
  await wachtTot(() => META.get(2001) && META.get(2001).full && getekend);
  uit();
  assert.ok(aanroepen[0].includes('/movie/2001+'), 'in de eerste aanroep');
  assert.ok(getekend - tAntwoord < 100, `meteen getekend, niet 180 ms gewacht (${getekend - tAntwoord} ms)`);
  await rustig();
  for (let id = 1001; id <= 1040; id++) assert.equal(keer(id), 1, 'elke poster één keer');
});

test('urgent (kijklijst verversen): vooraan in de rij, maar samen getekend in plaats van per film', async () => {
  await rustig(); aanroepen.length = 0;
  for (let id = 3001; id <= 3030; id++) want(id, false);
  const urgent = []; for (let id = 4001; id <= 4010; id++) { urgent.push(id); want(id, true, true) }
  let getekend = 0;
  const uit = onMetaChange(() => getekend++);
  await rustig();
  uit();
  for (const id of urgent) assert.ok(aanroepen[0].includes('/movie/' + id + '+'), `${id} vooraan`);
  assert.ok(Math.max(...aanroepen.map(a => a.length)) <= 20, 'hooguit 20 per aanroep');
  assert.ok(getekend <= 4, `samen getekend (${getekend} keer voor 40 films)`);
});

test('dezelfde film terwijl hij al wordt opgehaald: geen tweede verzoek', async () => {
  await rustig(); aanroepen.length = 0;
  let los; ophouden = new Promise(r => { los = r });
  want(5001, true, true, true);
  await wachtTot(() => aanroepen.length === 1);
  want(5001, true, true, true); want(5001, false); want(5001, true); want(5001, true, true);   // opnieuw tekenen tijdens het laden
  await slaap(40);
  assert.equal(aanroepen.length, 1, 'nog steeds één aanroep');
  ophouden = null; los();
  await rustig();
  assert.equal(keer(5001), 1);
  assert.ok(META.get(5001).full);
});

test('klok van het toestel loopt voor: niet in een kringetje opnieuw vragen, wel bij een andere regio', async () => {
  await rustig(); aanroepen.length = 0;
  serverAt = () => Date.now() - 8 * DAG;   // de kopie van de server lijkt voor dit toestel ouder dan een week
  try {
    want(6001, true, true, true);
    await rustig();
    for (let i = 0; i < 5; i++) { want(6001, true, true, true); want(6001, true); await rustig() }   // steeds opnieuw openen
    assert.equal(keer(6001), 1, 'één keer opgehaald, niet steeds opnieuw');
    const { setSetting } = await import('../src/core/settings.js');
    flags.regioUS = true; setSetting('regio', 'US');
    try {
      want(6001, true, true, true);
      await rustig();
      assert.equal(keer(6001), 2, 'andere regio: streaminggegevens wel opnieuw');
    } finally { setSetting('regio', 'NL'); flags.regioUS = false }
  } finally { serverAt = () => Date.now() }
});

test('antwoord breekt halverwege af: de films niet als kapot onthouden, en vanzelf opnieuw (zonder opnieuw tekenen)', async () => {
  await rustig(); aanroepen.length = 0;
  const oud = { ...OPNIEUW }; OPNIEUW.min = 20; OPNIEUW.max = 80;
  try {
    afbreken = 2;   // ook de eerste nieuwe poging breekt af: dan wacht de app langer en probeert het nog eens
    const ids = [7001, 7002, 7003, 7004, 7005];
    ids.forEach(id => want(id, false));
    await wachtTot(() => ids.every(id => META.get(id)), 3000);
    assert.equal(aanroepen.length, 3, 'twee keer afgebroken, de derde keer binnen');
    for (const id of ids) assert.equal(hasFailed(id), false, `${id} niet als kapot onthouden`);
    for (const id of ids) assert.equal(keer(id), 3);
  } finally { Object.assign(OPNIEUW, oud); afbreken = 0 }
});

test('een gewone poster daarna: geen extra verzoek voor een film die al volledig binnen is', async () => {
  await rustig(); aanroepen.length = 0;
  want(5001, false); want(2001, false);
  await rustig();
  assert.equal(aanroepen.length, 0);
});

test('import van duizenden films (achtergrondrij): een poster die je nu ziet gaat ervoor, en alles komt één keer binnen', async () => {
  await rustig(); aanroepen.length = 0;
  for (let id = 8001; id <= 8200; id++) want(id, true, false, false, true);   // zoals wantAllDocs na een import
  want(8190, false);                                                           // staat in beeld (een scherm tekent hem)
  want(9001, false);                                                           // ook in beeld, niet in je films
  await wachtTot(() => aanroepen.length >= 2);
  const eerste = aanroepen.slice(0, 2).flat();
  assert.ok(eerste.includes('/movie/8190+'), 'naar voren gehaald, en nog steeds volledig');
  assert.ok(eerste.includes('/movie/9001'), 'nieuwe poster in de eerste ronde');
  want(8001, true, false, false, true); want(8150, true, false, false, true);  // nog eens wantAllDocs: niets dubbel
  await rustig();
  for (let id = 8001; id <= 8200; id++) assert.equal(keer(id), 1, `${id} één keer`);
  assert.ok(Math.max(...aanroepen.map(a => a.length)) <= 20, 'hooguit 20 per aanroep');
});

test('wantMetLand: een volledig bewaarde film zonder land gaat één keer opnieuw, ook als de server het land niet geeft', async () => {
  const oud = id => META.set(id, { id, t: 'Bewaard ' + id, full: 1, b: '', wpr: 'NL', at: Date.now() - 20 * DAG });
  landen = false; oud(7001);
  want(7001, true); await slaap(20); assert.equal(keer(7001), 0, 'gewoon vragen: goed genoeg');
  for (let i = 0; i < 3; i++) { wantMetLand(7001); await rustig() }
  assert.equal(keer(7001), 1, 'oude server: één keer, daarna niet meer');
  assert.equal(META.get(7001).land, undefined);

  landen = true; oud(7002);
  for (let i = 0; i < 3; i++) { wantMetLand(7002); await rustig() }
  assert.equal(keer(7002), 1); assert.equal(META.get(7002).land, 'FI');
  META.set(7003, { ...META.get(7002), id: 7003, land: '' }); wantMetLand(7003); await slaap(20);
  assert.equal(keer(7003), 0, 'TMDB weet geen land: niet blijven vragen');
  landen = false;
});

test('kijklijst verversen en een storing: films op je scherm komen altijd eerst, en tijdens de storing blijft het stil', async () => {
  await rustig(); aanroepen.length = 0;
  const oudOp = Date.now() - 9 * DAG, ids = Array.from({ length: 120 }, (_, i) => 11001 + i), oud = { ...OPNIEUW };
  for (const id of ids) META.set(id, { id, t: 'Kijklijst ' + id, full: 1, b: '', wpr: 'NL', at: oudOp, wp: { flat: [], free: [], rent: [], buy: [] } });
  await store.films.putMany(ids.map(id => ({ key: 'm' + id, id, t: 'Kijklijst ' + id, custom: false, rating: null, watch: true, watchAt: 1, logs: [] })));
  refreshWatchlist(); want(12001, false);   // en ondertussen staat er een nieuwe poster in beeld
  await wachtTot(() => META.get(12001)); assert.ok(aanroepen.slice(0, 2).flat().includes('/movie/12001'), 'in de eerste ronde');
  await rustig(); assert.equal(aanroepen.flat().filter(p => p.startsWith('/movie/110')).length, 99); aanroepen.length = 0;

  OPNIEUW.min = 60; OPNIEUW.max = 60; afbreken = 1e9;   // niets komt nog heel binnen
  try {
    for (let id = 13001; id <= 13200; id++) want(id, true, false, false, true);
    await slaap(200); const n = aanroepen.length; assert.ok(n <= 6, `hooguit één bundel per poging, niet alle tien achter elkaar (${n})`);
    want(12002, false); await slaap(5); afbreken = 0; const vanaf = aanroepen.length;   // de storing is voorbij
    await wachtTot(() => META.get(12002)); assert.ok(aanroepen.slice(vanaf, vanaf + 2).flat().includes('/movie/12002'), 'wat je ziet gaat voor de 200 andere');
    await rustig(); await wachtTot(() => META.get(13200)?.full, 5000);
  } finally { Object.assign(OPNIEUW, oud); afbreken = 0 }
});

test('bewaarronde: een film zonder ophaaldatum (uit de Top 10) wordt niet vergeten, een verlopen film wel', async () => {
  await rustig(); META.set(14001, { id: 14001, t: 'Uit de Top 10', p: '/a.jpg' }); META.set(14002, { id: 14002, t: 'Heel oud', at: Date.now() - 200 * DAG });
  await bewaarRonde(); assert.ok(META.has(14001)); assert.equal(META.has(14002), false);
});

test('een lange stroom snelle antwoorden: er wordt tussendoor getekend en bewaard, niet pas als alles binnen is', async () => {
  await rustig(); await slaap(250);
  let seintjes = 0; const uit = onMetaChange(() => { seintjes++ });
  for (let i = 0; i < 10; i++) { want(5001 + i, false); await slaap(100) }   // steeds binnen 180 ms weer een film erbij
  const bewaard = (await store.tmdbCache.all()).filter(m => m.id >= 5001 && m.id <= 5010).length;
  uit();
  assert.ok(seintjes >= 3, `${seintjes} keer getekend`); assert.ok(bewaard >= 5, `${bewaard} al bewaard`);
  await rustig(); await slaap(250);
});

test('aanraders staan klein in de film zelf, niet als losse records op het toestel; oude films houden hun losse records', async () => {
  const { fullOf } = await import('../src/core/tmdb/map.js');
  const { m, recs } = fullOf({ id: 6001, title: 'Met aanraders', recommendations: { results: [{ id: 6002, title: 'Lijkt erop', release_date: '2020-01-01', poster_path: '/p.jpg' }] } });
  assert.deepEqual([m.rec, m.recs], [[6002], [{ id: 6002, t: 'Lijkt erop', y: '2020', p: '/p.jpg' }]]); assert.equal(recs.length, 1);
  await store.tmdbCache.putMany([m, { id: 6003, t: 'Oud', full: 1, at: Date.now(), rec: [6004, 6005] }, { id: 6004, t: 'Los bewaard', at: Date.now() }]);
  META.clear(); await loadMetaCache();
  assert.equal(META.has(6002), false);
  assert.deepEqual(aanraders(META.get(6001)).map(r => [r.t, r.p, r.at === m.at]), [['Lijkt erop', '/p.jpg', true]]);
  assert.equal(META.get(6002).t, 'Lijkt erop', 'een tik heeft meteen een titel');
  assert.deepEqual(aanraders(META.get(6003)).map(r => r.t), ['Los bewaard']);
  assert.deepEqual(aanraders({ id: 6009 }), []);
});
