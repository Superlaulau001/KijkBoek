// Twee tabbladen naast elkaar (stap 1 van docs/plan-website.md): wat je in het ene bewaart, raakt in het andere nooit iets kwijt.
// Elk 'tabblad' is een eigen exemplaar van core/store op dezelfde opslag (test/hulp/tabblad.js). Alles twee keer: met IndexedDB, en met de
// reserve (alleen localStorage). De proeven in een echte browser staan in tools/rooktest/tabbladen.mjs.
import { tabblad, tot, rust } from './hulp/tabblad.js';
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';

let n = 0;
const log = (r, o = {}) => ({ d: '2026-12-01', r, rev: '', at: ++n, ...o });
const film = (id, o = {}) => ({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: null, watch: false, logs: [], ...o });
const metCijfer = (id, r) => film(id, { rating: r, logs: [log(r)] });

for (const reserve of [false, true]) describe(reserve ? 'reserve (localStorage)' : 'IndexedDB', () => {
  let a, b, doof, id = reserve ? 5000 : 100;
  /** Wat er echt bewaard is: een vers tabblad openen en kijken. */
  const vers = async () => (await tabblad({ reserve })).store;
  const cijfer = (x, d) => { d.logs[0].r = x; d.rating = x; return d };
  /** Een film die alle tabbladen kennen. */
  async function nieuw(o) {
    const d = { ...metCijfer(++id, 40), ...o }; await a.store.films.put(d);
    await tot(() => b.store.films.has(d.key), 'tabblad B kent de film'); await doof.store.bijwerken();
    return d.key;
  }
  before(async () => { a = await tabblad({ reserve }); b = await tabblad({ reserve }); doof = await tabblad({ reserve, doof: true }) });

  test('zelfde film: cijfer in A, kijklijst in B, tegelijk', async () => {
    const k = await nieuw(), da = a.store.films.get(k), db = b.store.films.get(k);
    db.watch = true; db.watchAt = 7;
    await Promise.all([a.store.films.put(cijfer(90, da)), b.store.films.put(db)]);
    const d = (await vers()).films.get(k);
    assert.deepEqual([d.rating, d.logs[0].r, d.watch, d.watchAt], [90, 90, true, 7]);
    await tot(() => a.store.films.get(k).watch && b.store.films.get(k).rating === 90, 'allebei laten het zien');
  });

  test('zelfde film: B wist nog niets van de wijziging in A', async () => {
    const k = await nieuw();
    await a.store.films.put(cijfer(90, a.store.films.get(k)));
    const d = doof.store.films.get(k); assert.equal(d.rating, 40, 'dit tabblad loopt achter');
    d.watch = true; await doof.store.films.put(d);
    const e = (await vers()).films.get(k); assert.deepEqual([e.rating, e.watch, e.logs.length], [90, true, 1]);
    assert.equal(doof.store.films.get(k).rating, 90, 'na het bewaren ziet het ook wat A deed');
    assert.ok(doof.gebeurtenissen.some(g => g.type === 'sync' && g.tabblad), 'en de schermen tekenen opnieuw');
  });

  test('zelfde film: een open filmscherm werkt met een eigen kopie, ook na een wijziging in A', async () => {
    const k = await nieuw(), scherm = b.store.films.kopie(b.store.films.get(k));
    await a.store.films.put(cijfer(90, a.store.films.get(k)));
    await tot(() => b.store.films.get(k).rating === 90);
    assert.ok(b.store.films.anders(scherm), 'het scherm loopt achter');
    scherm.fav = 5; await b.store.films.put(scherm);
    const d = (await vers()).films.get(k); assert.deepEqual([d.rating, d.fav], [90, 5]);
    // nog een keer bewaren met hetzelfde scherm: het oude cijfer dat er nog staat, is geen wijziging van jou
    scherm.fav = undefined; scherm.watch = true; await b.store.films.put(scherm);
    const e = (await vers()).films.get(k); assert.deepEqual([e.rating, e.fav, e.watch], [90, undefined, true]);
  });

  /** Even wachten: i keer een stapje van de opslag. Zo raakt een proef elk moment tijdens het schrijven. */
  const stapjes = async i => { while (i--) await new Promise(r => setImmediate(r)) };
  test('zelfde film: nog iets veranderen terwijl hij net met die van A wordt samengevoegd', async () => {
    for (let i = 0; i < 12; i++) {
      const k = await nieuw(), d = doof.store.films.get(k); await a.store.films.put(cijfer(90, a.store.films.get(k)));
      d.watch = true; const een = doof.store.films.put(d); await stapjes(i);
      d.fav = 5; await Promise.all([een, doof.store.films.put(d)]);
      const e = (await vers()).films.get(k); assert.deepEqual([e.rating, e.watch, e.fav], [90, true, 5], 'na ' + i + ' stapjes');
    }
  });

  test('een kijkbeurt erbij, en vóór hij bewaard is een kopie voor het filmscherm: geen dubbele kijkbeurt', async () => {
    const k = await nieuw(), d = a.store.films.get(k); d.logs = [...d.logs, log(70)]; const een = a.store.films.put(d);
    const scherm = a.store.films.kopie(a.store.films.get(k)); scherm.fav = 5; await Promise.all([een, a.store.films.put(scherm)]);
    const e = (await vers()).films.get(k); assert.deepEqual([e.logs.map(l => l.r), e.fav], [[40, 70], 5]);
  });

  test('zelfde lijst: nog iets veranderen terwijl hij net met die van A wordt samengevoegd', async () => {
    for (let i = 0; i < 12; i++) {
      const L = { id: crypto.randomUUID(), name: 'Mooi', items: [{ id: 1, t: 'Een', at: 1 }], at: 1, upd: 1 }, vind = s => s.lists.all().find(x => x.id === L.id);
      await a.store.lists.put(L); await tot(() => vind(b.store)); await doof.store.bijwerken();
      const hier = vind(doof.store), daar = vind(a.store); daar.items = [...daar.items, { id: 2, t: 'Twee', at: 2 }]; await a.store.lists.put(daar);
      hier.name = 'Mooier'; const een = doof.store.lists.put(hier); await stapjes(i);
      hier.name = 'Mooist'; await Promise.all([een, doof.store.lists.put(hier)]);
      const e = vind(await vers()); assert.deepEqual([e.name, e.items.map(x => x.id).sort()], ['Mooist', [1, 2]], 'na ' + i + ' stapjes');
    }
  });

  test('zelfde nieuwe film in twee tabbladen: één film, allebei de kijkbeurten', async () => {
    const x = ++id;
    await Promise.all([a.store.films.put(metCijfer(x, 60)), b.store.films.put(metCijfer(x, 80)), doof.store.films.put(film(x, { watch: true }))]);
    const s = await vers(), d = s.films.get('m' + x);
    assert.deepEqual([d.logs.map(l => l.r).sort(), d.rating, d.watch], [[60, 80], 80, true]);
    assert.equal(s.films.all().filter(f => f.id === x).length, 1);
  });

  test('film weggehaald in A: B past hem niet per ongeluk terug, maar een echte wijziging blijft', async () => {
    const k = await nieuw(), k2 = await nieuw(), d1 = doof.store.films.get(k), d2 = doof.store.films.get(k2);
    await a.store.films.remove(k); await a.store.films.remove(k2);
    await tot(() => !b.store.films.has(k) && !b.store.films.has(k2), 'B laat hem ook niet meer zien');
    d1.upd = 99; await doof.store.films.put(d1);
    d2.fav = 5; await doof.store.films.put(d2);
    const s = await vers(); assert.equal(s.films.get(k), undefined);
    assert.deepEqual([s.films.get(k2).fav, s.films.get(k2).rating, s.films.get(k2).logs], [5, null, []]);
    assert.ok(!doof.store.films.has(k));
  });

  test('de laatste kijkbeurt eraf terwijl A de film op de kijklijst zette: de film blijft op de kijklijst', async () => {
    const k = await nieuw(), da = a.store.films.get(k); da.watch = true; await a.store.films.put(da);
    const d = doof.store.films.get(k); d.logs = []; d.rating = null; await doof.store.films.put(d, { leegWeg: true });
    const e = (await vers()).films.get(k); assert.deepEqual([e.watch, e.logs, e.rating], [true, [], null]);
    assert.equal(doof.store.films.get(k).watch, true);
  });

  test('de film echt leeg: hij gaat weg, in alle tabbladen', async () => {
    const k = await nieuw(), d = b.store.films.get(k); d.logs = []; d.rating = null; await b.store.films.put(d, { leegWeg: true });
    assert.equal((await vers()).films.get(k), undefined);
    await tot(() => !a.store.films.has(k));
  });

  test('snel aan en weer uit, met losse kopieën, zonder te wachten: het blijft uit', async () => {
    const k = await nieuw(), s = b.store;
    const aan = { ...s.films.get(k), watch: true }, p1 = s.films.put(aan), uit = { ...s.films.get(k), watch: false }, p2 = s.films.put(uit);
    const k1 = s.films.kopie(s.films.get(k)); k1.fav = 1; const p3 = s.films.put(k1), k2 = s.films.kopie(k1); k2.fav = undefined;
    await Promise.all([p1, p2, p3, s.films.put(k2)]);
    const d = (await vers()).films.get(k); assert.deepEqual([d.watch, d.fav, d.rating], [false, undefined, 40]);
  });

  test('twee keer bewaren vlak na elkaar, met hetzelfde document: niets extra naar de schermen', async () => {
    const k = await nieuw(), d = b.store.films.get(k), voor = b.gebeurtenissen.length;
    d.watch = true; const p = b.store.films.put(d); d.fav = 3; await Promise.all([p, b.store.films.put(d)]);
    assert.deepEqual(b.gebeurtenissen.slice(voor).map(g => g.type), ['films', 'films']);
    assert.equal(b.store.films.get(k), d, 'het document van het scherm blijft het document');
    const e = (await vers()).films.get(k); assert.deepEqual([e.watch, e.fav], [true, 3]);
  });

  test('lijsten: in A een film erbij, in B een andere naam', async () => {
    const L = { name: 'Lijst', items: [{ id: 1, at: 1 }], at: 1, upd: 1 }; await a.store.lists.put(L);
    await tot(() => b.store.lists.get(L.id)); await doof.store.bijwerken();
    L.items.unshift({ id: 2, at: 2 }); await a.store.lists.put(L);
    const M = doof.store.lists.get(L.id); M.name = 'Nieuw'; await doof.store.lists.put(M);
    const x = (await vers()).lists.get(L.id); assert.deepEqual([x.name, x.items.map(i => i.id)], ['Nieuw', [2, 1]]);
    await tot(() => a.store.lists.get(L.id).name === 'Nieuw' && b.store.lists.get(L.id).items.length === 2);
    assert.equal(doof.store.lists.get(L.id).items.length, 2);
    // weg in B: ook weg in A
    await b.store.lists.remove(L.id); await tot(() => !a.store.lists.get(L.id));
    assert.equal((await vers()).lists.get(L.id), undefined);
  });

  test('voorkeuren: een maker erbij in A en een andere in B, ook als de rij ter plekke is aangepast', async () => {
    const p = i => ({ id: i, at: i }); await a.store.prefs.set('mensen', [p(1)]); await doof.store.bijwerken();
    const mijn = doof.store.prefs.get('mensen'); await a.store.prefs.set('mensen', [p(1), p(2)]);
    mijn.push(p(3)); await doof.store.prefs.set('mensen', mijn);
    const ids = l => l.map(x => x.id).sort();
    assert.deepEqual(ids((await vers()).prefs.get('mensen')), [1, 2, 3]);
    assert.deepEqual(ids(doof.store.prefs.get('mensen')), [1, 2, 3]);
    await tot(() => a.store.prefs.get('mensen').length === 3);
    // snel erbij en weer eraf, zonder te wachten
    const l = a.store.prefs.get('mensen'), p1 = a.store.prefs.set('mensen', [...l, p(4)]), p2 = a.store.prefs.set('mensen', l);
    await Promise.all([p1, p2]); assert.deepEqual(ids((await vers()).prefs.get('mensen')), [1, 2, 3]);
    assert.deepEqual(ids(a.store.prefs.get('mensen')), [1, 2, 3]);
  });

  test('een import in A terwijl B cijfers geeft: alles blijft', async () => {
    const begin = id + 1; id += 200; await nieuw();
    const lijst = Array.from({ length: 200 }, (_, i) => metCijfer(begin + i, 60)), los = [begin + 5, begin + 150].map(i => film(i, { watch: true }));
    const [aantal] = await Promise.all([a.store.films.putMany(lijst), ...los.map(d => b.store.films.put(d))]);
    assert.equal(aantal, 200);
    const s = await vers();
    for (let i = 0; i < 200; i++) assert.equal(s.films.get('m' + (begin + i)).rating, 60);
    for (const d of los) assert.deepEqual([s.films.get(d.key).watch, s.films.get(d.key).logs.length], [true, 1]);
    await tot(() => b.store.films.get('m' + (begin + 199)), 'B ziet de import');
  });

  test('bijwerken: alleen als er iets gemist is', async () => {
    await rust(); await doof.store.bijwerken(); const voor = doof.gebeurtenissen.length;
    await doof.store.bijwerken(); assert.equal(doof.gebeurtenissen.length, voor, 'niets gemist: niets doen');
    const k = await nieuw(); assert.ok(doof.store.films.has(k));
    assert.ok(doof.gebeurtenissen.length > voor);
    await rust(); const vb = b.gebeurtenissen.length; await b.store.bijwerken();
    assert.equal(b.gebeurtenissen.length, vb, 'B kreeg elk seintje, dus hoeft niets opnieuw te lezen');
  });

  test('de browser zet een tabblad stil: het begint nergens aan, en haalt alles in zodra het weer loopt', async () => {
    const doc = globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'visible' });
    const c = await tabblad({ reserve }); delete globalThis.document;
    const { omDeBeurt } = await c.module('core/store/tabbladen.js'), k1 = await nieuw(), k2 = await nieuw(), stand = k => c.store.films.get(k)?.rating;
    await tot(() => stand(k1) === 40 && stand(k2) === 40);
    doc.dispatchEvent(new Event('freeze')); let beurt = false;
    // een leesactie van een stilstaand tabblad blijft openstaan, en houdt dan alle andere tabbladen tegen
    const echt = globalThis.IDBDatabase.prototype.transaction; let gelezen = 0;
    const sloten = globalThis.navigator?.locks, wacht = sloten ? omDeBeurt(async () => { beurt = true }) : null;
    await a.store.films.put(cijfer(90, a.store.films.get(k1))); await tot(() => b.store.films.get(k1).rating === 90); await rust();
    globalThis.IDBDatabase.prototype.transaction = function (...x) { gelezen++; return echt.apply(this, x) }; await rust(); globalThis.IDBDatabase.prototype.transaction = echt;
    assert.deepEqual([stand(k1), beurt, gelezen], [40, false, 0], 'stil is stil');
    if (sloten) assert.deepEqual((await sloten.query()).held.map(l => l.name), [], 'en de andere hoeven niet op hem te wachten');
    // weer wakker, en meteen een seintje over iets anders: ook wat het miste komt binnen
    doc.dispatchEvent(new Event('resume')); await a.store.films.put(cijfer(70, a.store.films.get(k2)));
    await tot(() => stand(k1) === 90 && stand(k2) === 70, 'alles ingehaald'); await wacht; if (wacht) assert.equal(beurt, true);
    // stilgezet midden in zijn beurt: het slot gaat los, het werk maakt hij later af
    if (!sloten) return; let verder; const half = omDeBeurt(() => new Promise(r => { verder = r })); await tot(() => verder);
    assert.equal((await sloten.query()).held.length, 1); doc.dispatchEvent(new Event('freeze')); await rust(5);
    assert.equal((await sloten.query()).held.length, 0); doc.dispatchEvent(new Event('resume')); verder('af'); assert.equal(await half, 'af');
    await assert.rejects(omDeBeurt(async () => { throw new Error('mis') }), /mis/); assert.equal((await sloten.query()).held.length, 0);
    // stilgezet terwijl een ander aan de beurt is: uit de rij, anders krijgt hij straks een beurt waar hij niets mee kan
    let los, gedaan = 0; const ander = sloten.request('kb-sync', () => new Promise(r => { los = r })); await tot(() => los); const rij = omDeBeurt(async () => ++gedaan); await rust(5);
    assert.equal((await sloten.query()).pending.length, 1); doc.dispatchEvent(new Event('freeze')); await rust(5); los(); await ander; await rust(5);
    assert.deepEqual([(await sloten.query()).held.length, (await sloten.query()).pending.length, gedaan], [0, 0, 0], 'niet meer in de rij');
    doc.dispatchEvent(new Event('resume')); assert.equal(await rij, 1, 'weer wakker: één keer');
  });

  test('alles wissen in A: ook leeg in B', async () => {
    await nieuw(); await a.store.wisAlles();
    await tot(() => b.store.films.all().length === 0, 'B is leeg');
    await doof.store.bijwerken(); assert.equal(doof.store.films.all().length, 0);
    assert.equal((await vers()).films.all().length, 0);
  });
});

test('om vaste opslag vragen we pas als er films staan (Firefox laat daar een vraag voor zien)', async () => {
  let vragen = 0; const was = Object.getOwnPropertyDescriptor(globalThis, 'navigator'), { locks } = navigator;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { locks, onLine: true, storage: { persist: async () => { vragen++; return true } } } });
  try {
    await (await tabblad()).store.wisAlles(); vragen = 0;
    const leeg = await tabblad(); assert.equal(vragen, 0, 'nieuwe bezoeker: geen vraag');
    await leeg.store.films.put(metCijfer(9001, 80)); await tabblad(); assert.equal(vragen, 1, 'er staat een film');
  } finally { Object.defineProperty(globalThis, 'navigator', was) }
});
