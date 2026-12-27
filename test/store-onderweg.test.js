// Je logt een film en vergrendelt meteen je telefoon: het kwam aan, maar het antwoord niet meer. Het toestel denkt dan dat het nog weg moet. Verander je er
// intussen iets aan op je laptop, dan mag de oude versie van je telefoon daar niet overheen gaan (core/store/onderweg.js). De laptop schrijft hier
// rechtstreeks op de nep-server; dit toestel is de echte opslag met de echte sync.
import './hulp/browser.js';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

const { store } = await import('../src/core/store/index.js');
const { gaatWeg } = await import('../src/core/store/onderweg.js');
const local = await import('../src/core/store/local.js');
console.warn = () => {};   // 'Sync mislukt: Load failed' hoort bij deze proeven
const DAG = 864e5, wacht = (ms = 5) => new Promise(r => setTimeout(r, ms));
let stop = () => {}, nr = 0, server, val = null;
after(() => stop());

/** Een vers account op dit toestel. voor = hoeveel de klok van de server voorloopt op die van dit toestel. val: 'heen' = het verzoek komt niet aan, 'terug' =
 *  het komt aan, maar het antwoord niet. Eerst gaat er één film gewoon mee: daarna weet het toestel hoe de klokken verschillen. */
async function begin(voor = 0, opties = {}) {
  await stop(); const id = 'acc-' + ++nr; server = nepServer({ user_id: id, start: Date.now() + voor, loopt: true, ...opties }); val = null;
  const { stuur } = server;
  server.stuur = async (tabel, ...r) => {
    if (val?.tabel === tabel && val.kant === 'heen') throw new TypeError('Load failed');
    const uit = await stuur(tabel, ...r); if (val?.tabel === tabel) throw new TypeError('Load failed'); return uit;
  };
  await store.init(); await store.wisselNaar(id); stop = store.koppelSync(server);
  await log(99, 'gewoon verstuurd'); await ronde();
}
const ronde = async (n = 1) => { while (n--) { await store.syncNu(); await wacht() } };
const log = (id, rev, o = {}) => store.films.put({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: 80, watch: false, upd: Date.now(), logs: [{ d: '2026-12-22', r: 80, rev, at: id }], ...o });
/** Zoals een knop op het filmscherm: een eigen kopie, en die bewaren. */
const pasAan = async (id, fn) => { const d = store.films.kopie(store.films.get('m' + id)); fn(d); d.upd = Date.now(); await store.films.put(d, { leegWeg: true }) };
const metUitval = async (tabel, kant) => { val = { tabel, kant }; await ronde(); val = null; await wacht() };
const filmOp = id => [...server.tabellen.films.values()].find(r => r.key === 'm' + id), logOp = id => [...server.tabellen.kijkbeurten.values()].find(r => r.film_key === 'm' + id);
const opLaptop = async (tabel, rij, o) => { await server.stuur(tabel, [{ ...rij, ...o }]); await wacht() };
const hier = id => { const d = store.films.get('m' + id); return d ? [d.rating, d.logs.map(l => l.rev).join()] : null };

for (const [klok, voor] of [['gelijk', 0], ['een dag achter', DAG], ['een dag voor', -DAG]]) {
  test(`klok van het toestel ${klok}: aangekomen, antwoord kwijt, en op je laptop schreef je de review: die blijft`, async () => {
    await begin(voor); await log(1, ''); await metUitval('kijkbeurten', 'terug');
    assert.equal(store.status().nietVerstuurd, 1, 'het toestel denkt dat de kijkbeurt nog weg moet');
    await opLaptop('kijkbeurten', logOp(1), { rev: 'op de laptop geschreven', r: 90 }); await ronde();
    assert.deepEqual([hier(1), logOp(1).rev, store.status().nietVerstuurd], [[90, 'op de laptop geschreven'], 'op de laptop geschreven', 0]);
  });

  test(`klok van het toestel ${klok}: op je laptop haalde je hem juist weg: hij blijft weg`, async () => {
    await begin(voor); await log(2, 'vergissing'); await metUitval('kijkbeurten', 'terug'); const weg = new Date().toISOString();
    await opLaptop('kijkbeurten', logOp(2), { deleted_at: weg }); await opLaptop('films', filmOp(2), { deleted_at: weg }); await ronde(3);
    assert.deepEqual([hier(2), !!filmOp(2).deleted_at, !!logOp(2).deleted_at, store.status().nietVerstuurd], [null, true, true, 0]);
  });

  test(`klok van het toestel ${klok}: niet aangekomen: dan telt wat je hier als laatste deed`, async () => {
    await begin(voor); await log(3, 'eerst'); await ronde();
    await opLaptop('kijkbeurten', logOp(3), { r: 20 });   // dit toestel weet dat nog niet
    await pasAan(3, d => { d.logs[0].rev = 'hier geschreven' }); await metUitval('kijkbeurten', 'heen'); assert.equal(logOp(3).rev, 'eerst');
    await ronde(); assert.deepEqual([hier(3), logOp(3).rev, store.status().nietVerstuurd], [[80, 'hier geschreven'], 'hier geschreven', 0]);
  });
}

test('aangekomen en nergens veranderd: niet nog eens versturen', async () => {
  await begin(); await log(4, 'een keer'); await metUitval('kijkbeurten', 'terug'); const toen = logOp(4).updated_at, vragen = [], { haal } = server;
  server.haal = (tabel, o) => { vragen.push([tabel, o.vanaf]); return haal(tabel, o) };
  await ronde(2); assert.deepEqual([hier(4), logOp(4).updated_at, store.status().nietVerstuurd], [[80, 'een keer'], toen, 0]);
  assert.equal(vragen[0][0], 'kijkbeurten'); assert.ok(vragen[0][1], 'alleen kijken naar wat er sindsdien bij kwam, niet alles opnieuw ophalen');
});

test('veranderde je het hier intussen zelf weer, dan gaat dat gewoon mee', async () => {
  await begin(); await log(5, 'eerste versie'); await metUitval('kijkbeurten', 'terug');
  await pasAan(5, d => { d.logs[0].rev = 'tweede versie' }); await ronde(); assert.deepEqual([hier(5), logOp(5).rev], [[80, 'tweede versie'], 'tweede versie']);
});

test('dezelfde film stond er al van je laptop, met een ander id: dat id telt, en hier staat hij niet dubbel', async () => {
  await begin(); await opLaptop('films', { id: crypto.randomUUID(), key: 'm6', film_id: 6, custom: false, rating: null, watch: true, watch_at: 5, extra: {}, created_at: new Date().toISOString(), deleted_at: null }, {});
  await log(6, 'hier gelogd'); await metUitval('films', 'terug'); await opLaptop('films', filmOp(6), { fav: 7 }); await ronde();
  const recs = (await local.recordsVan('films_v3', 'acc-' + nr)).filter(r => r.key === 'm6');
  assert.deepEqual([recs.map(r => r.id), store.films.get('m6').fav, store.films.get('m6').t, hier(6)], [[filmOp(6).id], 7, 'Film 6', [80, 'hier gelogd']]); assert.equal(logOp(6).rev, 'hier gelogd');
});

test('de verbinding blijft weg: het toestel blijft weten wat er onderweg was', async () => {
  await begin(); await log(7, ''); await metUitval('kijkbeurten', 'terug'); await opLaptop('kijkbeurten', logOp(7), { rev: 'van de laptop' });
  server.zetOffline(true); await ronde(3); server.zetOffline(false); assert.deepEqual(hier(7), [80, '']);
  const { haal } = server; server.haal = async () => { throw new TypeError('Load failed') }; await ronde(2); server.haal = haal; assert.equal(logOp(7).rev, 'van de laptop', 'pas versturen als hij het zeker weet');
  await ronde(); assert.deepEqual(hier(7), [80, 'van de laptop']);
});

// ---------- het ontvangstbewijs (migratie 42): niet meer schatten met de klok ----------
test('niet aangekomen, en op je laptop veranderde je intussen iets: wat je hier deed verdwijnt niet', async () => {
  await begin(); const id = crypto.randomUUID(), lijst = () => [...server.tabellen.lijsten.values()].find(l => l.id === id);
  await store.lists.put({ id, name: 'Zomer', items: [{ id: 10, at: 1 }], at: 1, upd: 1 }); await ronde();
  val = { tabel: 'lijsten', kant: 'heen' }; await store.lists.put({ ...store.lists.get(id), items: [{ id: 10, at: 1 }, { id: 11, at: 2 }], upd: 2 }); await ronde(); val = null; await wacht();
  await opLaptop('lijsten', lijst(), { name: 'Zomer 2027' }); await ronde();
  assert.deepEqual([store.lists.get(id).items.map(x => x.id), lijst().items.map(x => x.id), store.status().nietVerstuurd], [[10, 11], [10, 11], 0]);
});

test('wel aangekomen, maar de klok is verkeerd geschat: de nieuwere versie van je laptop blijft', async () => {
  await begin(); const { stuur } = server, kijk = id => log(id, '', { rating: null, watch: true, logs: [] });
  server.stuur = async (...a) => { await wacht(400); return stuur(...a) }; await kijk(21); await ronde(); server.stuur = stuur;   // nu denkt dit toestel dat de server voorloopt
  await kijk(22); await metUitval('films', 'terug'); await opLaptop('films', filmOp(22), { fav: 7 }); await ronde();
  assert.deepEqual([store.films.get('m22').fav, filmOp(22).fav, store.status().nietVerstuurd], [7, 7, 0]);
});

test('het brok ging in stukken, omdat de server één rij weigerde: per stuk weten of het aankwam', async () => {
  await begin(); server.weiger((t, r) => (r.rev === 'mag niet' ? '23514' : null)); const { stuur } = server; let n = 0;
  await log(31, 'mag niet'); await log(32, 'gewoon');
  server.stuur = async (tabel, rijen, o) => { if (tabel === 'kijkbeurten' && ++n === 3) throw new TypeError('Load failed'); return stuur(tabel, rijen, o) };   // eerst samen (geweigerd), dan los: het tweede komt niet aan
  await ronde(); server.stuur = stuur; assert.equal(logOp(32), undefined); await wacht(); await ronde();
  assert.equal(logOp(32).rev, 'gewoon'); assert.equal(store.films.get('m31').logs[0].rev, 'mag niet');
});

test('in stukken, en het eerste stuk was aangekomen: dat gaat niet nog eens over je laptop heen', async () => {
  await begin(); let stukken = true, n = 0; const { stuur } = server; await log(41, ''); await log(42, '');
  server.stuur = async (tabel, rijen, o) => {
    if (tabel !== 'kijkbeurten' || !stukken) return stuur(tabel, rijen, o);
    if (rijen.length > 1) throw Object.assign(new Error('samen niet'), { code: '21000' });
    if (++n === 2) throw new TypeError('Load failed'); return stuur(tabel, rijen, o);
  };
  await ronde(); stukken = false; const eerste = [41, 42].find(id => logOp(id)); assert.ok(eerste); await wacht();
  await opLaptop('kijkbeurten', logOp(eerste), { rev: 'van de laptop' }); await ronde();
  assert.deepEqual([logOp(41)?.rev, logOp(42)?.rev].sort(), ['', 'van de laptop']); assert.equal(store.status().nietVerstuurd, 0);
});

test('een server die het ontvangstbewijs nog niet kent: schatten met de klok, zoals eerst', async () => {
  await begin(0, { bonnen: false }); await log(51, ''); await metUitval('kijkbeurten', 'terug'); await opLaptop('kijkbeurten', logOp(51), { rev: 'van de laptop' }); await ronde();
  assert.deepEqual(hier(51), [80, 'van de laptop']);
});

test('het antwoord wordt pas na uren gelezen, omdat de telefoon in slaap viel: het verschil tussen de klokken blijft goed', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1e12 }); const m = new Map(), cursors = { get: k => m.get(k) || null, set: (k, v) => m.set(k, v) }, r = [{ id: 'a', updated_at: 'x' }];
  const klaar = gaatWeg(cursors, 'logs', r); assert.deepEqual(m.get('onderweg').brok, { store: 'logs', op: 1e12, rijen: [['a', 'x']] });
  t.mock.timers.tick(3 * 36e5); klaar([{ id: 'a', updated_at: new Date(1e12 + 200).toISOString() }]);
  assert.deepEqual(m.get('onderweg'), { verschil: 200, gezien: { logs: new Date(1e12 + 200).toISOString() } }, 'en er is niets meer onderweg');
  gaatWeg(cursors, 'logs', r); assert.equal(m.get('onderweg').brok.op, 1e12 + 3 * 36e5 + 200);
});
