// Pure omzetfuncties van core/store/records.js die migratie.test.js niet al dekt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isoVan, aangemaaktFilm, zelfdeInhoud, meta, filmRecord, logRecord, logVan, docVan,
  zachtWeg, lijstRecord, lijstVan, voorkeurRecord, isUuid
} from '../src/core/store/records.js';

const TS = '2026-12-10T03:00:00.000Z';

test('isoVan: ms (ook als tekst) naar ISO, rommel → null', () => {
  assert.equal(isoVan(0), null); assert.equal(isoVan(-5), null); assert.equal(isoVan(NaN), null);
  assert.equal(isoVan('abc'), null); assert.equal(isoVan(null), null); assert.equal(isoVan(8.64e15 + 1), null, 'buiten het datumbereik');
  assert.equal(isoVan(Date.UTC(2024, 0, 2)), '2024-01-02T00:00:00.000Z');
  assert.equal(isoVan(String(Date.UTC(2024, 0, 2))), '2024-01-02T00:00:00.000Z');
});

test('aangemaaktFilm: vroegste kijkbeurt, anders op de kijklijst gezet, anders nu', () => {
  assert.equal(aangemaaktFilm({ logs: [{ at: Date.UTC(2024, 5, 1) }, { at: Date.UTC(2023, 0, 1) }, { at: 0 }] }, TS), '2023-01-01T00:00:00.000Z');
  assert.equal(aangemaaktFilm({ logs: [], watchAt: Date.UTC(2022, 1, 1) }, TS), '2022-02-01T00:00:00.000Z');
  assert.equal(aangemaaktFilm({}, TS), TS);
});

test('zelfdeInhoud: volgorde, updated_at, dirty en undefined tellen niet', () => {
  assert.ok(zelfdeInhoud({ a: 1, b: 2, updated_at: 'x', dirty: 1 }, { b: 2, a: 1, updated_at: 'y', dirty: 0, c: undefined }));
  assert.ok(!zelfdeInhoud({ a: 1 }, { a: 2 }));
  assert.ok(!zelfdeInhoud({ a: 1, deleted_at: null }, { a: 1, deleted_at: TS }), 'verwijderd telt wel');
  assert.ok(!zelfdeInhoud({ r: [1, 2] }, { r: [2, 1] }));
});

test('film en kijkbeurt heen en terug: zelfde document', () => {
  const doc = { key: 'm550', id: 550, t: 'Fight Club', rating: 90, watch: false, upd: 7, logs: [{ id: 'a0000000-0000-4000-8000-000000000001', d: '2024-01-01', r: 90, rev: 'Top', at: 5 }] };
  const m = meta('lokaal', TS, TS);
  assert.deepEqual(m, { user_id: 'lokaal', created_at: TS, updated_at: TS, deleted_at: null, dirty: 1 });
  const f = filmRecord(doc, 'f-uuid', m);
  assert.equal(f.film_id, 550); assert.equal(f.id, 'f-uuid'); assert.equal(f.logs, undefined);
  const l = logRecord(doc.logs[0], doc.key, m);
  assert.equal(l.film_key, 'm550');
  assert.deepEqual(logVan(l), doc.logs[0]);
  assert.deepEqual(docVan(f, [l]), doc);
  assert.deepEqual(docVan(f, [zachtWeg(l, TS)]).logs, [], 'verwijderde kijkbeurt telt niet');
});

test('zachtWeg: record blijft, met deleted_at en dirty', () => {
  const r = zachtWeg({ id: 'x', updated_at: 'oud', dirty: 0 }, TS);
  assert.deepEqual(r, { id: 'x', updated_at: TS, deleted_at: TS, dirty: 1 });
});

test('lijstRecord: oude id wordt uuid (ook in de lijst zelf), created_at blijft bij bewerken', () => {
  const L = { id: 'l1', name: 'Favorieten', items: [], at: Date.UTC(2023, 0, 1) };
  const r = lijstRecord(L, undefined, 'lokaal', TS);
  assert.ok(isUuid(r.id)); assert.equal(L.id, r.id);
  assert.equal(r.created_at, '2023-01-01T00:00:00.000Z');
  const r2 = lijstRecord({ ...L, name: 'Top' }, { created_at: 'eerder' }, 'lokaal', TS);
  assert.equal(r2.id, r.id); assert.equal(r2.created_at, 'eerder');
  assert.deepEqual(lijstVan(r2), { id: r.id, name: 'Top', items: [], at: L.at });
});

test('voorkeurRecord: zelfde id en created_at bij bijwerken', () => {
  const a = voorkeurRecord('diensten', [8], undefined, 'lokaal', TS);
  assert.ok(isUuid(a.id)); assert.equal(a.created_at, TS);
  const b = voorkeurRecord('diensten', [8, 337], a, 'lokaal', '2026-12-11T00:00:00.000Z');
  assert.deepEqual([b.id, b.created_at, b.updated_at, b.value], [a.id, TS, '2026-12-11T00:00:00.000Z', [8, 337]]);
});
