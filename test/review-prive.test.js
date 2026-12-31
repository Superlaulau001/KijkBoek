// Een review die je op je telefoon privé zette, wordt niet weer openbaar als je op je tablet, die dat nog niet weet, je cijfer aanpast (keuring 29 december
// 2026, nummer 2). Dit toestel is de tablet, met de echte opslag en de echte sync; de telefoon schrijft rechtstreeks op de nep-server.
import './hulp/browser.js';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer, nepToestel } from './hulp/nepserver.js';
import { naarServer } from '../src/core/store/servervorm.js';
import { syncEenKeer } from '../src/core/store/sync.js';

const { store } = await import('../src/core/store/index.js');
const server = nepServer({ user_id: 'acc-1' });
const beurt = key => [...server.tabellen.kijkbeurten.values()].find(r => r.film_key === key), hier = key => store.films.get(key).logs[0];
const opTelefoon = (key, mee) => server.stuur('kijkbeurten', [{ ...beurt(key), ...mee, ...('openbaar' in mee ? { openbaar_zelf: true } : {}) }]);
const ronde = async () => { await store.syncNu(); await new Promise(r => setTimeout(r, 5)) };
/** Eerst een tel wachten: de opslag herkent een nieuwe versie aan de tijd, en geen mens verandert twee dingen in dezelfde milliseconde. */
const pasAan = async (key, mee) => { await new Promise(r => setTimeout(r, 2)); const d = store.films.kopie(store.films.get(key)); Object.assign(d.logs[0], mee); if (mee.r) d.rating = mee.r; await store.films.put(d) };
const nieuw = (id, openbaar) => store.films.put({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: 70, watch: false, logs: [{ d: '2026-12-01', r: 70, rev: 'mijn tekst', at: id, openbaar, openbaarGekozen: true }] });

let stop;
before(async () => { await store.init(); await store.wisselNaar('acc-1'); stop = store.koppelSync(server); await ronde() });
after(() => stop && stop());

test('privé gezet op je telefoon, en op je tablet alleen je cijfer veranderd: het blijft privé, en dat zie je daar ook', async () => {
  await nieuw(1, true); await ronde(); assert.equal(beurt('m1').openbaar, true);
  await opTelefoon('m1', { openbaar: false }); assert.equal(hier('m1').openbaar, true, 'de tablet weet nog van niets');
  await pasAan('m1', { r: 90 }); await ronde();
  assert.deepEqual([beurt('m1').r, beurt('m1').openbaar], [90, false], 'je cijfer komt aan, je review blijft privé'); assert.deepEqual([hier('m1').r, hier('m1').openbaar], [90, false]);
  await pasAan('m1', { rev: 'mijn tekst, langer' }); await ronde(); assert.deepEqual([beurt('m1').rev, beurt('m1').openbaar], ['mijn tekst, langer', false]);
});

test('andersom ook: openbaar gemaakt op je telefoon blijft openbaar', async () => {
  await nieuw(2, false); await ronde(); await opTelefoon('m2', { openbaar: true }); await pasAan('m2', { r: 50 }); await ronde();
  assert.deepEqual([beurt('m2').openbaar, hier('m2').openbaar], [true, true]);
});

test('wat je zelf kiest telt gewoon, ook als je er daarna nog iets bij verandert voordat het verstuurd is', async () => {
  await nieuw(3, true); await ronde(); await pasAan('m3', { openbaar: false }); await pasAan('m3', { r: 60 }); await ronde(); assert.deepEqual([beurt('m3').r, beurt('m3').openbaar], [60, false]);
  await pasAan('m3', { openbaar: true }); await pasAan('m3', { rev: 'nog wat' }); await ronde(); assert.deepEqual([beurt('m3').rev, beurt('m3').openbaar, hier('m3').openbaar], ['nog wat', true, true]);
});

test('je koos iets terwijl een ander cijfer net onderweg was: die keuze blijft staan', async () => {
  await nieuw(4, true); await ronde(); await pasAan('m4', { r: 80 });
  server.voorStuur(async tabel => { if (tabel === 'kijkbeurten') { server.voorStuur(null); await pasAan('m4', { openbaar: false }) } });
  await ronde(); assert.equal(hier('m4').openbaar, false); await ronde(); assert.deepEqual([beurt('m4').r, beurt('m4').openbaar], [80, false]);
});

test('en veranderde je toen alleen nog een cijfer, dan zie je hier wat je op je telefoon koos', async () => {
  await nieuw(5, true); await ronde(); await opTelefoon('m5', { openbaar: false }); await pasAan('m5', { r: 80 });
  server.voorStuur(async tabel => { if (tabel === 'kijkbeurten') { server.voorStuur(null); await pasAan('m5', { r: 82 }) } });
  await ronde(); assert.deepEqual([hier('m5').r, hier('m5').openbaar], [82, false]); await ronde(); assert.deepEqual([beurt('m5').r, beurt('m5').openbaar], [82, false]);
});

test('schreef je op je telefoon intussen een openbare review, dan blijft wat je hier privé schrijft gewoon privé', async () => {
  await store.films.put({ key: 'm7', id: 7, t: 'Film 7', custom: false, rating: 70, watch: false, logs: [{ d: '2026-12-01', r: 70, rev: '', at: 7 }] });
  await ronde(); await opTelefoon('m7', { r: 72 }); await ronde(); assert.equal(hier('m7').openbaar, false, 'zoals hij van de server komt');
  await opTelefoon('m7', { rev: 'van de telefoon', openbaar: true }); await pasAan('m7', { rev: 'alleen voor mij', openbaar: false, openbaarGekozen: true }); await ronde();
  assert.deepEqual([beurt('m7').rev, beurt('m7').openbaar, hier('m7').openbaar], ['alleen voor mij', false, false]);
  await opTelefoon('m7', { openbaar: true }); await pasAan('m7', { rev: 'alleen voor mij, en nog wat' }); await ronde();
  assert.deepEqual([beurt('m7').rev, beurt('m7').openbaar], ['alleen voor mij, en nog wat', false], 'ook als je er later iets bij schrijft');
});

test('haal je hier een kijkbeurt weg en zet je hem terug, dan blijft privé wat je op je telefoon privé zette', async () => {
  await nieuw(8, true); await ronde(); await opTelefoon('m8', { openbaar: false });
  const d = store.films.kopie(store.films.get('m8')), l = d.logs[0]; d.logs = []; d.watch = true; await store.films.put(d); await new Promise(r => setTimeout(r, 2));
  const e = store.films.kopie(store.films.get('m8')); e.logs = [l]; e.watch = false; await store.films.put(e); await ronde(); assert.deepEqual([beurt('m8').deleted_at, beurt('m8').openbaar], [null, false]);
});

test('een wijziging die nog wachtte toen de app werd bijgewerkt, maakt je review niet weer openbaar; privé maken kan wel', async () => {
  for (const [toen, daar, na] of [[true, false, false], [false, true, false], [true, true, true]]) {
    const s = nepServer({ user_id: 'acc-1' }), id = crypto.randomUUID(), t = '2026-12-05T10:00:00.000Z';
    const rij = { id, film_key: 'm9', d: '2026-12-01', r: 70, rev: 'mijn tekst', at: 9, created_at: t, updated_at: t, deleted_at: null };
    s.zet('kijkbeurten', { ...rij, user_id: 'acc-1', extra: {}, openbaar: daar });
    const a = nepToestel({ logs: [{ ...rij, user_id: 'acc-1', r: 80, openbaar: toen, dirty: 1 }] });   // zo bewaarde een oudere app hem: zonder te zeggen of jij dat koos
    await syncEenKeer({ lokaal: a.lokaal, server: s, cursors: a.cursors }, Date.parse('2026-12-10T12:30:00Z'));
    assert.deepEqual([s.tabellen.kijkbeurten.get(id).r, s.tabellen.kijkbeurten.get(id).openbaar, (await a.lokaal.alle('logs'))[0].openbaar], [80, na, na], `hier ${toen}, op de server ${daar}`);
  }
});

test('het hulpveld blijft op het toestel: niet naar de server en niet naar de schermen', async () => {
  await nieuw(6, true); await ronde(); await pasAan('m6', { r: 40 });
  assert.deepEqual(Object.keys(hier('m6')).sort(), ['at', 'd', 'id', 'openbaar', 'openbaarGekozen', 'r', 'rev']);
  const stuurt = r => { const { openbaar, openbaar_zelf: zelf, extra } = naarServer('logs', { id: 'x', film_key: 'm6', ...r }); return [openbaar, zelf, extra] }, niet = undefined;
  assert.deepEqual(stuurt({ openbaar: true, keuze: 0 }), [niet, niet, {}], 'hier niet gekozen'); assert.deepEqual(stuurt({ openbaar: true, keuze: 1 }), [true, true, {}], 'hier gekozen');
  assert.deepEqual(stuurt({ openbaar: true }), [true, niet, {}], 'nog van een oudere app'); assert.deepEqual(stuurt({ keuze: 1 }), [niet, niet, {}], 'geen review');
  await ronde();
});
