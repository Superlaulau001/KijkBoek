// Samenvoegen bij ophalen (sync) en overzetten (adopt): core/store/samenvoegen.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bijOphalen, zoekLokaal, vulTmdbAan, filmSamen, logsSamen, lijstSamen, voorkeurSamen } from '../src/core/store/samenvoegen.js';

const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const film = (o = {}) => ({ id: A, key: 'm550', film_id: 550, t: 'Fight Club', custom: false, rating: 60, watch: false, upd: 1, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', deleted_at: null, dirty: 0, ...o });

test('ophalen: nieuw record wordt bewaard; verwijderd en nooit gehad = niets', () => {
  const b = film({ t: '' });
  assert.deepEqual(bijOphalen('films_v3', undefined, b), { record: b, weg: null });
  assert.deepEqual(bijOphalen('films_v3', undefined, film({ deleted_at: '2026-12-01T00:00:00Z' })), { record: null, weg: null });
});

test('ophalen: server wint, TMDB-titel komt uit de lokale versie', () => {
  const r = bijOphalen('films_v3', film(), film({ t: '', rating: 90, dirty: 0 }));
  assert.equal(r.record.rating, 90); assert.equal(r.record.t, 'Fight Club'); assert.equal(r.weg, null);
});

test('ophalen: lokaal nog niet verstuurd (dirty) wint', () => {
  assert.deepEqual(bijOphalen('films_v3', film({ dirty: 1, rating: 40 }), film({ rating: 90 })), { record: null, weg: null });
});

test('ophalen: zelfde film met een ander id → het id van de server', () => {
  const schoon = bijOphalen('films_v3', film({ id: B }), film({ t: '' }));
  assert.equal(schoon.record.id, A); assert.equal(schoon.weg, B); assert.equal(schoon.record.t, 'Fight Club');
  const vuil = bijOphalen('films_v3', film({ id: B, dirty: 1, rating: 40 }), film());
  assert.equal(vuil.record.id, A); assert.equal(vuil.record.rating, 40); assert.equal(vuil.record.dirty, 1); assert.equal(vuil.weg, B);
});

test('zoekLokaal: eerst op id, dan op key of naam', () => {
  const opId = new Map([[B, film({ id: B, key: 'm1' })]]), opSleutel = new Map([['m550', film({ id: B })]]);
  assert.equal(zoekLokaal('films_v3', film({ id: B }), opId, opSleutel).key, 'm1');
  assert.equal(zoekLokaal('films_v3', film(), opId, opSleutel).id, B);
  assert.equal(zoekLokaal('logs', { id: A }, opId, opSleutel), undefined);
});

test('vulTmdbAan: titels in lijsten en namen van makers terug', () => {
  const lijst = vulTmdbAan('lists', { items: [{ id: 550, at: 1 }, { id: 9, at: 2 }] }, { items: [{ id: 550, t: 'Fight Club', at: 1 }] });
  assert.deepEqual(lijst.items, [{ id: 550, at: 1, t: 'Fight Club' }, { id: 9, at: 2 }]);
  const m = vulTmdbAan('prefs', { name: 'mensen', value: [{ id: 138, at: 5 }] }, { value: [{ id: 138, name: 'Quentin Tarantino', ph: '/x.jpg', at: 4 }] });
  assert.deepEqual(m.value, [{ id: 138, name: 'Quentin Tarantino', ph: '/x.jpg', at: 5 }]);
});

test('overzetten: films met dezelfde key → nieuwste upd, id van de server, oudste aanmaakdatum', () => {
  const s = film({ id: B, t: '', rating: 50, upd: 10, created_at: '2026-03-01T00:00:00Z' });
  const nieuwLokaal = filmSamen(film({ rating: 90, upd: 20 }), s);
  assert.equal(nieuwLokaal.id, B); assert.equal(nieuwLokaal.rating, 90); assert.equal(nieuwLokaal.created_at, '2026-01-01T00:00:00Z');
  const nieuwServer = filmSamen(film({ rating: 90, upd: 5 }), s);
  assert.equal(nieuwServer.rating, 50); assert.equal(nieuwServer.t, 'Fight Club');
});

test('overzetten: kijkbeurten allebei houden, echte dubbelen één keer', () => {
  const l = (id, o = {}) => ({ id, film_key: 'm550', d: '2026-12-01', r: 80, at: 100, deleted_at: null, ...o });
  const uit = logsSamen([l('x1'), l('x2', { d: '2026-12-05' })], [l('s1'), l('s2', { r: 60 })]);
  assert.deepEqual(uit.map(x => x.id).sort(), ['s1', 's2', 'x2']);
  assert.deepEqual(logsSamen([l('x1', { deleted_at: '2026-12-02' })], []), []);
});

test('overzetten: lijsten de nieuwste, voorkeuren samengevoegd', () => {
  assert.equal(lijstSamen({ id: A, name: 'Nieuw', items: [], upd: 9 }, { id: A, name: 'Oud', items: [], upd: 3 }).name, 'Nieuw');
  assert.equal(lijstSamen({ id: A, name: 'Oud', items: [], upd: 1 }, { id: A, name: 'Server', items: [], upd: 3 }).name, 'Server');
  assert.deepEqual(voorkeurSamen({ name: 'diensten', value: [8, 337] }, { name: 'diensten', value: [8, 119] }).value, [8, 119, 337]);
  const m = voorkeurSamen({ name: 'mensen', value: [{ id: 1, name: 'A', at: 2 }] }, { name: 'mensen', value: [{ id: 1, at: 1 }, { id: 2, at: 3 }] });
  assert.deepEqual(m.value, [{ id: 1, name: 'A', at: 2 }, { id: 2, at: 3 }]);
  assert.equal(voorkeurSamen({ name: 'mascotte', value: 'spoel', updated_at: '2026-12-10' }, { name: 'mascotte', value: 'klapper', updated_at: '2026-12-01' }).value, 'spoel');
});

test('dezelfde kijkbeurt op allebei, maar de review alleen op het toestel: die blijft, en niet vanzelf openbaar', () => {
  const l = (id, o = {}) => ({ id, film_key: 'm1', d: '2026-12-01', r: 80, rev: '', at: 1, deleted_at: null, dirty: 0, ...o });
  const [een, ...rest] = logsSamen([l('x1', { rev: 'mijn review' })], [l('s1', { openbaar: true })]);
  assert.deepEqual([een.id, een.rev, een.openbaar, een.dirty, rest.length], ['s1', 'mijn review', false, 1, 0]);
  assert.deepEqual(logsSamen([l('s1', { rev: 'zelfde id' })], [l('s1')]).map(x => [x.id, x.rev, x.dirty]), [['s1', 'zelfde id', 1]]);
  assert.deepEqual(logsSamen([l('x1', { rev: 'a' })], [l('s1', { rev: 'a' })]).map(x => [x.id, x.dirty]), [['s1', 0]], 'gelijk: niets te doen');
  assert.deepEqual(logsSamen([l('x1', { rev: 'a' })], [l('s1', { rev: 'b' })]).map(x => x.rev).sort(), ['a', 'b'], 'twee verschillende reviews: allebei houden');
  assert.deepEqual(logsSamen([l('x1')], [l('s1', { rev: 'b' })]).map(x => [x.id, x.rev, x.dirty]), [['s1', 'b', 0]]);
});
