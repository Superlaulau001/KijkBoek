// Een nieuw toestel dat nog nooit iets ophaalde, en waarop je toch al iets deed (het ophalen lukte eerst niet). Dan eerst ophalen en samenvoegen, en pas daarna versturen
// (core/store/sync.js, eerstHalen). Anders ging één hartje als hele lijst over al je favoriete makers heen, op al je toestellen (keuring 29 december 2026, nummer 39).
import './hulp/zonder-toeval.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncEenKeer } from '../src/core/store/sync.js';
import { nepServer, nepToestel } from './hulp/nepserver.js';

let n = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
const T0 = '2026-12-01T10:00:00.000Z', T1 = '2026-12-10T12:20:00.000Z', NU = Date.parse('2026-12-10T12:30:00Z');
const meta = (o = {}) => ({ user_id: 'acc-1', created_at: T1, updated_at: T1, deleted_at: null, dirty: 1, ...o });
const film = (o = {}) => ({ id: uuid(), key: 'm550', film_id: 550, t: 'Titel', custom: false, rating: null, watch: false, upd: 9, ...meta(), ...o });
const daar = (o = {}) => ({ extra: {}, user_id: 'acc-1', created_at: T0, updated_at: '2026-12-09T10:00:00.000Z', deleted_at: null, ...o });
const ctx = (toestel, server) => ({ lokaal: toestel.lokaal, server, cursors: toestel.cursors });
const een = m => { assert.equal(m.size, 1); return [...m.values()][0] };
const makers = v => v.map(p => p.id).sort();

test('één hartje op een nieuw toestel: al je andere favoriete makers blijven, hier en daar', async () => {
  const s = nepServer(), id = uuid(); s.zet('voorkeuren', daar({ id, name: 'mensen', value: [{ id: 1, at: 1 }, { id: 2, at: 2 }, { id: 3, at: 3 }] }));
  const a = nepToestel({ prefs: [{ id: uuid(), name: 'mensen', value: [{ id: 9, at: 9, name: 'Negen' }], ...meta() }] });
  await syncEenKeer(ctx(a, s), NU);
  const hier = een(a.st.prefs); assert.deepEqual([hier.id, hier.dirty, makers(hier.value)], [id, 0, [1, 2, 3, 9]]); assert.equal(hier.value.find(p => p.id === 9).name, 'Negen');
  assert.deepEqual(makers(een(s.tabellen.voorkeuren).value), [1, 2, 3, 9]);
});
test('lukt het ophalen weer niet, dan gaat er ook niets weg: eerst weten wat er al stond', async () => {
  const s = nepServer(); s.zet('voorkeuren', daar({ id: uuid(), name: 'mensen', value: [{ id: 1, at: 1 }] }));
  const a = nepToestel({ prefs: [{ id: uuid(), name: 'mensen', value: [{ id: 9, at: 9 }], ...meta() }] }), haal = s.haal; s.haal = async () => { throw new Error('geen verbinding') };
  await assert.rejects(syncEenKeer(ctx(a, s), NU)); assert.deepEqual([s.keerGestuurd, makers(een(s.tabellen.voorkeuren).value), een(a.st.prefs).dirty], [0, [1], 1]);
  s.haal = haal; await syncEenKeer(ctx(a, s), NU); assert.deepEqual(makers(een(s.tabellen.voorkeuren).value), [1, 9]);
});
test('een film op je kijklijst zetten die al een favoriet was: hij blijft je favoriet, met zijn cijfer en zijn kijkbeurt', async () => {
  const s = nepServer(), id = uuid(); s.zet('films', daar({ id, key: 'm550', film_id: 550, custom: false, rating: 80, watch: false, fav: 123, upd: 1 }));
  s.zet('kijkbeurten', daar({ id: uuid(), film_key: 'm550', d: '2026-01-01', r: 80, rev: 'Mooi', at: 5, openbaar: false }));
  const a = nepToestel({ films_v3: [film({ watch: true, watchAt: 7 })] }); await syncEenKeer(ctx(a, s), NU);
  const f = een(a.st.films_v3), d = een(s.tabellen.films); assert.deepEqual([f.id, f.fav, f.rating, f.watch, f.watchAt, f.t, f.dirty], [id, 123, 80, true, 7, 'Titel', 0]);
  assert.deepEqual([d.fav, d.rating, d.watch, d.watch_at], [123, 80, true, 7]); assert.equal(een(a.st.logs).rev, 'Mooi');
});
test('je logt hier een film die op je kijklijst stond: hij is van je kijklijst af, zoals altijd', async () => {
  const s = nepServer(); s.zet('films', daar({ id: uuid(), key: 'm550', film_id: 550, custom: false, rating: null, watch: true, watch_at: 3, fav: 123, upd: 1 }));
  const a = nepToestel({ films_v3: [film({ rating: 90 })], logs: [{ id: uuid(), film_key: 'm550', d: '2026-12-10', r: 90, rev: '', at: 8, ...meta() }] }); await syncEenKeer(ctx(a, s), NU);
  const f = een(s.tabellen.films); assert.deepEqual([f.watch, f.watch_at ?? null, f.rating, f.fav], [false, null, 90, 123]); assert.equal(een(a.st.films_v3).watch, false); assert.equal(s.tabellen.kijkbeurten.size, 1);
});
test('hier erop en er weer af: er verandert op de server niets. Daar ooit weggehaald en hier opnieuw gekozen: hij staat er weer', async () => {
  const s = nepServer(), id = uuid(); s.zet('films', daar({ id, key: 'm550', film_id: 550, custom: false, rating: 80, watch: true, watch_at: 3, upd: 1 }));
  const a = nepToestel({ films_v3: [film({ deleted_at: T1 })] }); await syncEenKeer(ctx(a, s), NU);
  let f = een(a.st.films_v3); assert.deepEqual([f.id, f.deleted_at, f.watch, f.rating, f.t], [id, null, true, 80, 'Titel']); assert.equal(een(s.tabellen.films).deleted_at, null);
  const s2 = nepServer(); s2.zet('films', daar({ id, key: 'm550', film_id: 550, custom: false, rating: 80, watch: false, fav: 1, upd: 1, deleted_at: '2026-12-09T10:00:00.000Z' }));
  const b = nepToestel({ films_v3: [film({ watch: true, watchAt: 7 })] }); await syncEenKeer(ctx(b, s2), NU);
  f = een(s2.tabellen.films); assert.deepEqual([f.id, f.deleted_at, f.watch, f.rating ?? null, f.fav ?? null], [id, null, true, null, null]);
});
test('je diensten: die van allebei. Eén keuze (het maatje): wat je hier koos', async () => {
  const s = nepServer(); s.zet('voorkeuren', daar({ id: uuid(), name: 'diensten', value: [8, 337] })); s.zet('voorkeuren', daar({ id: uuid(), name: 'mascotte', value: 'stil' }));
  const a = nepToestel({ prefs: [{ id: uuid(), name: 'diensten', value: [119, 8], ...meta() }, { id: uuid(), name: 'mascotte', value: 'druk', ...meta() }] }); await syncEenKeer(ctx(a, s), NU);
  const van = naam => [...s.tabellen.voorkeuren.values()].filter(r => r.name === naam).map(r => r.value); assert.deepEqual(van('diensten').map(v => [...v].sort((x, y) => x - y)), [[8, 119, 337]]); assert.deepEqual(van('mascotte'), ['druk']);
});
test('wie al eens iets ophaalde, of niets op de server heeft, merkt er niets van: geen vraag erbij', async () => {
  const vragen = async (s, a) => { const voor = s.keerGehaald; await syncEenKeer(ctx(a, s), NU); return s.keerGehaald - voor };
  const s = nepServer(), a = nepToestel({ prefs: [{ id: uuid(), name: 'mensen', value: [{ id: 9, at: 9 }], ...meta() }] });
  assert.equal(await vragen(s, a), 3, 'het overzicht, en na het versturen de voorkeuren (en of er nog meer is)');
  const [p] = a.st.prefs.values(); a.st.prefs.set(p.id, { ...p, value: [{ id: 9, at: 9 }, { id: 10, at: 10 }], updated_at: '2026-12-10T12:29:00.000Z', dirty: 1 });
  assert.equal(await vragen(s, a), 3); assert.deepEqual(makers(een(s.tabellen.voorkeuren).value), [10, 9]);
});
