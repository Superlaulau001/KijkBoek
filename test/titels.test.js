// Filmtitels staan niet op de server (TMDB-regel, core/store/servervorm.js). Een film die via de sync binnenkomt heeft er dus
// geen: de app vult hem aan uit de TMDB-gegevens, ook als ze de film al kende en er niets opgehaald hoeft te worden.
import 'fake-indexeddb/auto';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
const { store } = await import('../src/core/store/index.js');
const { syncNow } = await import('../src/core/store/sync.js');
const { META, loadMetaCache, onMetaChange } = await import('../src/core/tmdb/meta.js');
const { titelVan } = await import('../src/core/films.js');

const server = nepServer({ user_id: 'acc-1' });
const meta = (id, t) => ({ id, t, ot: t, y: '2020', p: '/p' + id, b: '', full: 1, rt: 100, g: [], dir: [], cast: [], wp: {}, wpr: 'NL', ovt: {}, at: Date.now() });
const opServer = (nr, extra = {}) => server.stuur('films', [{ id: '00000000-0000-4000-8000-' + String(nr).padStart(12, '0'), key: 'm' + nr, film_id: nr, extra: {},
  created_at: '2026-12-01T00:00:00Z', deleted_at: null, custom: false, rating: 80, watch: false, upd: 1, ...extra }]);
const slaap = ms => new Promise(r => setTimeout(r, ms));
async function wachtTot(f, ms = 2000) { const t0 = Date.now(); while (!f()) { if (Date.now() - t0 > ms) return false; await slaap(5) } return true }

await store.init();
await store.wisselNaar('acc-1');
const stop = store.koppelSync(server);
await syncNow();
after(() => stop());

test('film van een ander toestel die de app al kent: de titel komt er vanzelf bij, en het scherm krijgt daarna een seintje', async () => {
  META.set(9001, meta(9001, 'Verzonnen film'));
  const bijSeintje = []; const uit = onMetaChange(() => bijSeintje.push(store.films.get('m9001')?.t));
  await opServer(9001);
  await syncNow();
  assert.ok(await wachtTot(() => store.films.get('m9001').t === 'Verzonnen film'), 'titel ingevuld zonder iets op te halen');
  assert.ok(await wachtTot(() => bijSeintje.includes('Verzonnen film')), 'opnieuw tekenen pas als de titel er staat');
  uit();
  assert.equal(store.status().nietVerstuurd, 0, 'een titel hoeft niet naar de server');
});

test('stond de film al zonder titel op het toestel: bij het openen van de app wordt hij aangevuld', async () => {
  await opServer(9002);
  await syncNow();
  assert.equal(store.films.get('m9002').t, '', 'de app kent hem nog niet');
  await store.tmdbCache.putMany([meta(9002, 'Tweede film')]);
  await loadMetaCache();
  assert.ok(await wachtTot(() => store.films.get('m9002').t === 'Tweede film'));
});

test('een eigen film houdt zijn eigen naam', async () => {
  await opServer(1765000000001, { custom: true, t: 'Thuisvideo' });
  META.set(1765000000001, meta(1765000000001, 'Iets van TMDB'));
  await syncNow();
  await slaap(30);
  assert.equal(store.films.get('m1765000000001').t, 'Thuisvideo');
  META.delete(1765000000001);
});

test('titelVan: eerst je eigen record, anders wat de app van TMDB weet, en leeg zolang dat nog laadt', () => {
  META.set(9003, meta(9003, 'Derde film'));
  assert.equal(titelVan({ id: 9003, t: 'Zoals jij hem bewaarde' }), 'Zoals jij hem bewaarde');
  assert.equal(titelVan({ id: 9003, t: '' }), 'Derde film');
  assert.equal(titelVan({ id: 9004, t: '' }), '');
});

test('een titel invullen draait een wijziging die er net voor in de rij stond niet terug', async () => {
  await store.films.putMany([{ key: 'm9006', id: 9006, t: '', custom: false, rating: 60, watch: false, logs: [] }]);
  const wijziging = store.films.putMany([{ ...store.films.get('m9006'), rating: 90 }]);   // bijv. een sync: nog niet klaar
  const titel = store.films.putMany(() => [{ ...store.films.get('m9006'), t: 'Zesde film' }]);
  await Promise.all([wijziging, titel]);
  assert.deepEqual([store.films.get('m9006').rating, store.films.get('m9006').t], [90, 'Zesde film']);
  assert.equal(await store.films.putMany(() => []), 0, 'niets te doen: geen schrijfactie');
});
