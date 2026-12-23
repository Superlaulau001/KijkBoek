// Uitloggen, alles wissen of een ander account, terwijl er nog iets bewaard wordt (core/store, schrijf en haalWeg): dat komt nooit terug, en nooit bij
// wie daarna inlogt. Elke proef op elk moment: er begint steeds een stapje later iets tussendoor. Draait ook zoals in de iOS-app (tools/test.mjs).
import './hulp/browser.js';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

const { flags } = await import('../src/flags.js'); flags.accounts = false;
const { store } = await import('../src/core/store/index.js');
const local = await import('../src/core/store/local.js');
const film = (id, o = {}) => ({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: null, watch: true, logs: [], ...o });
/** Wat er van een account op het toestel staat. */
const staat = async wie => (await local.alleRecords('films_v3')).filter(r => r.user_id === wie && !r.deleted_at).map(r => r.key).sort();
const stapjes = async i => { while (i--) await new Promise(r => setImmediate(r)) };
const MOMENTEN = 14; let n = 0;
/** Alle beloftes klaar, gelukt of niet: 'ok', of de foutmelding. */
const klaar = async (...p) => (await Promise.allSettled(p)).map(u => (u.status === 'fulfilled' ? 'ok' : u.reason.message));

before(() => store.init());

test('uitloggen terwijl er nieuwe titels van TMDB binnenkomen: er blijft niets van dat account staan', async () => {
  for (let j = 0; j < 2 * MOMENTEN; j++) {
    const i = j >> 1, ookKopie = j % 2 === 1;   // uitloggen, en account verwijderd
    const wie = 'acc-a' + ++n; await store.wisselNaar(wie); await store.films.putMany([film(1), film(2)]);
    const weg = store.wisAccount({ ookKopie }); await stapjes(i);
    const titels = store.films.putMany(() => store.films.all().map(d => ({ ...d, t: 'Nieuwe titel' })));
    await klaar(weg, titels);
    assert.deepEqual([await staat(wie), store.films.all().length, store.status().gebruiker], [[], 0, 'lokaal'], 'na ' + i + ' stapjes');
    assert.deepEqual(await staat('lokaal'), []);
  }
});

test('een film bewaren terwijl je uitlogt en iemand anders inlogt: hij komt niet bij die ander, en de app zegt dat hij niet bewaard is', async () => {
  const uitkomsten = [];
  for (let i = 0; i < MOMENTEN; i++) {
    const wie = 'acc-b' + ++n, ander = 'acc-c' + n; await store.wisselNaar(wie); await store.films.put(film(1));
    const om = store.wisAccount().then(() => store.wisselNaar(ander)); await stapjes(i);
    if (store.status().gebruiker !== wie) break;   // vanaf hier is wat je bewaart van een ander: de poort staat er dan allang
    const [f, l, p] = await klaar(store.films.put(film(9)), store.lists.put({ name: 'Van mij', items: [], at: 1, upd: 1 }), store.prefs.set('diensten', [8])); await om;
    uitkomsten.push(f); assert.deepEqual([l, p], [f, f]);
    assert.deepEqual([await staat(ander), await staat(wie), store.films.all().length, store.lists.all().length, store.prefs.get('diensten')], [[], [], 0, 0, undefined], 'na ' + i + ' stapjes');
  }
  assert.ok(uitkomsten.some(u => /Niet bewaard/.test(u)), 'niet stil weg: ' + uitkomsten);
});

test('alles wissen terwijl er nog een film bewaard wordt: weg is weg, en daarna gaat alles gewoon verder', async () => {
  const wie = 'acc-d'; await store.wisselNaar(wie);
  for (let i = 0; i < MOMENTEN; i++) {
    await store.films.putMany([film(1), film(2)]); const gewist = store.leegAccount('2026-12-23T10:00:00Z');
    await stapjes(i); const titels = store.films.putMany(() => store.films.all().map(d => ({ ...d, t: 'Nieuwe titel' }))); await klaar(gewist, titels);
    assert.deepEqual([await staat(wie), store.films.all().length], [[], 0], 'na ' + i + ' stapjes');
  }
  await store.films.put(film(3)); assert.deepEqual(await staat(wie), ['m3']); assert.equal(store.status().gebruiker, wie);
});
