// Stap 6: omzetten van de oude opslag (v2) naar records (v3), en het vergelijken van kijkbeurten.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { migreerV2, snapshotVan, heeftV2 } from '../src/core/store/migrate.js';
import { docVan, filmWijzigingen, isUuid, lijstVan, opAangemaakt, isoVan } from '../src/core/store/records.js';

const TS = '2026-12-09T20:00:00.000Z', U = 'lokaal';
const AT1 = 1796256890579, AT2 = 1796647828499;   // tijdstempels zoals in de echte backup
const v2 = () => ({
  films: [
    { key: 'm100402', id: 100402, t: 'Captain America', custom: false, rating: 80, watch: false, logs: [{ d: '2025-08-20', r: 80, rev: '', at: AT2 }, { d: '2024-01-01', r: 60, rev: 'eerst', at: AT1 }], upd: AT2 },
    { key: 'm603', id: 603, t: 'The Matrix', custom: false, rating: null, watch: true, watchAt: AT1, logs: [], upd: AT1 },
    { key: 'meigen1', id: 'eigen1', t: 'Mijn film', custom: true, rating: null, watch: false, logs: [], upd: AT1, fav: 3 }
  ],
  lijsten: [{ id: 'lmxadusbecgh', name: 'Favorieten', items: [{ id: 603, t: 'The Matrix', at: AT1 }], at: AT1, upd: AT2 },
    { id: 'lnieuwer', name: 'Later', items: [], at: AT2, upd: AT2 }],
  mensen: [{ id: 287, n: 'Brad Pitt' }], diensten: [8, 337], swipeNee: null
});
const aantalLogs = films => films.reduce((n, d) => n + (d.logs || []).length, 0);
const FILMVELDEN = ['id', 'user_id', 'created_at', 'updated_at', 'deleted_at', 'dirty'];

function controleerRecords(r) {
  for (const s of ['films_v3', 'logs', 'lists', 'prefs']) for (const x of r[s]) {
    for (const v of FILMVELDEN) assert.ok(v in x, `${s}: ${v} ontbreekt`);
    assert.ok(isUuid(x.id), `${s}: id is geen uuid`);
    assert.equal(x.user_id, U); assert.equal(x.deleted_at, null); assert.equal(x.dirty, 1);
    assert.ok(!Number.isNaN(Date.parse(x.created_at)) && !Number.isNaN(Date.parse(x.updated_at)));
  }
}

test('migratie: zelfde aantallen, alle velden, eigen id per kijkbeurt', () => {
  const r = migreerV2(v2(), { user_id: U, ts: TS });
  assert.equal(r.films_v3.length, 3);
  assert.equal(r.logs.length, aantalLogs(v2().films));
  assert.equal(r.lists.length, 2);
  assert.deepEqual(r.prefs.map(p => p.name).sort(), ['diensten', 'mensen']);   // swipeNee bestond niet
  controleerRecords(r);
  assert.equal(new Set(r.logs.map(l => l.id)).size, r.logs.length, 'kijkbeurt-id’s zijn uniek');
  assert.ok(r.logs.every(l => r.films_v3.some(f => f.key === l.film_key)), 'elke kijkbeurt hoort bij een film');
  assert.ok(r.lists.every(l => isUuid(l.id)), 'oude lijst-id’s worden een uuid');
});

test('migratie: terug omzetten geeft dezelfde filmdocumenten', () => {
  const r = migreerV2(v2(), { user_id: U, ts: TS });
  for (const oud of v2().films) {
    const rec = r.films_v3.find(f => f.key === oud.key);
    const doc = docVan(rec, r.logs.filter(l => l.film_key === oud.key));
    const zonderIds = { ...doc, logs: doc.logs.map(({ id, ...l }) => l) };
    const verwacht = { ...oud, logs: [...oud.logs].sort((a, b) => a.at - b.at) };
    assert.deepEqual(zonderIds, verwacht);
    assert.equal(rec.film_id, oud.id);
  }
});

test('created_at: oorspronkelijke datum, anders migratietijd', () => {
  const r = migreerV2(v2(), { user_id: U, ts: TS });
  const f = k => r.films_v3.find(x => x.key === k);
  assert.equal(f('m100402').created_at, isoVan(AT1), 'film: vroegste kijkbeurt');
  assert.equal(f('m603').created_at, isoVan(AT1), 'film zonder kijkbeurt: watchAt');
  assert.equal(f('meigen1').created_at, TS, 'film zonder datum: migratietijd');
  assert.deepEqual(r.logs.map(l => l.created_at).sort(), [isoVan(AT1), isoVan(AT2)], 'kijkbeurt: at');
  assert.equal(r.lists.find(l => l.name === 'Favorieten').created_at, isoVan(AT1), 'lijst: at');
  assert.ok(r.prefs.every(p => p.created_at === TS), 'voorkeur: migratietijd');
  const kapot = migreerV2({ films: [{ key: 'm1', id: 1, t: 'x', logs: [{ d: '', r: null, rev: '', at: 0 }] }] }, { user_id: U, ts: TS });
  assert.equal(kapot.logs[0].created_at, TS, 'at = 0 telt niet als datum');
});

test('lijsten sorteren op created_at, nieuwste eerst', () => {
  const r = migreerV2(v2(), { user_id: U, ts: TS });
  assert.deepEqual([...r.lists].sort(opAangemaakt).map(lijstVan).map(l => l.name), ['Later', 'Favorieten']);
});

test('migratie: dubbele films (reserve-opslag) → de nieuwste wint; rommel wordt overgeslagen', () => {
  const r = migreerV2({ films: [{ key: 'm1', id: 1, t: 'oud', logs: [], upd: 1 }, { key: 'm1', id: 1, t: 'nieuw', logs: [], upd: 2 }, null, { t: 'zonder key' }] }, { user_id: U, ts: TS });
  assert.deepEqual(r.films_v3.map(f => f.t), ['nieuw']);
});

test('snapshot bevat alle v2-gegevens', () => {
  const s = JSON.parse(snapshotVan(v2(), TS));
  assert.equal(s.films.length, 3); assert.equal(s.lijsten.length, 2); assert.deepEqual(s.diensten, [8, 337]);
  assert.equal(heeftV2(v2()), true); assert.equal(heeftV2({ films: [] }), false);
});

// ---------- vergelijken bij opslaan ----------
function opslaan(doc, state, ts) {
  const w = filmWijzigingen(doc, state, U, ts);
  if (w.film) state.film = w.film;
  for (const l of w.logs) state.logs.set(l.id, l);
  return w;
}

test('kijkbeurten: toevoegen, ongewijzigd, bewerken, zacht verwijderen', () => {
  const st = { film: undefined, logs: new Map() };
  const doc = { key: 'm9', id: 9, t: 'Film', rating: 80, watch: false, logs: [{ d: '2026-01-01', r: 80, rev: '', at: AT1 }] };
  let w = opslaan(doc, st, 'T1');
  assert.ok(w.film && isUuid(w.film.id)); assert.equal(w.logs.length, 1);
  assert.ok(isUuid(doc.logs[0].id), 'de kijkbeurt in het document krijgt zijn id');
  const filmId = w.film.id, logId = doc.logs[0].id;

  w = opslaan(doc, st, 'T2');
  assert.equal(w.film, null); assert.equal(w.logs.length, 0, 'niets veranderd → niets schrijven');

  doc.logs[0] = { ...doc.logs[0], r: 90 };   // zoals film/logic.js bij bewerken (id blijft)
  doc.logs.push({ d: '2026-02-01', r: 70, rev: '', at: AT2 });
  w = opslaan(doc, st, 'T3');
  assert.equal(w.logs.length, 2); assert.equal(st.logs.get(logId).r, 90); assert.equal(st.logs.get(logId).updated_at, 'T3');

  doc.logs.splice(0, 1);
  w = opslaan(doc, st, 'T4');
  assert.equal(w.logs.length, 1); assert.equal(w.logs[0].id, logId); assert.equal(w.logs[0].deleted_at, 'T4'); assert.equal(w.logs[0].dirty, 1);
  assert.equal(docVan(st.film, [...st.logs.values()]).logs.length, 1, 'verwijderde kijkbeurt telt niet mee');
  assert.equal(st.film.id, filmId);
});

test('verwijderde film krijgt bij opnieuw opslaan zijn oude uuid terug', () => {
  const st = { film: undefined, logs: new Map() };
  opslaan({ key: 'm5', id: 5, t: 'F', watch: true, logs: [] }, st, 'T1');
  const id = st.film.id, created = st.film.created_at;
  st.film = { ...st.film, deleted_at: 'T2' };
  const w = opslaan({ key: 'm5', id: 5, t: 'F', watch: true, logs: [] }, st, 'T3');
  assert.equal(w.film.id, id); assert.equal(w.film.deleted_at, null); assert.equal(w.film.created_at, created);
});

test('dubbele of ongeldige kijkbeurt-id’s worden vervangen', () => {
  const st = { film: undefined, logs: new Map() };
  const doc = { key: 'm7', id: 7, t: 'F', logs: [{ id: 'x', d: '', at: 1 }] };
  opslaan(doc, st, 'T1');
  doc.logs.push({ ...doc.logs[0] });   // kopie met dezelfde id
  opslaan(doc, st, 'T2');
  assert.notEqual(doc.logs[0].id, doc.logs[1].id); assert.ok(doc.logs.every(l => isUuid(l.id)));
});

const ECHT = 'backups/kijkboek-backup-2026-12-09.json';
test('echte backup: zelfde aantallen na migratie', { skip: !existsSync(ECHT) && 'geen echte backup in backups/' }, () => {
  const b = JSON.parse(readFileSync(ECHT, 'utf8'));
  const r = migreerV2({ films: b.films, lijsten: b.lijsten, mensen: b.mensen, diensten: b.diensten }, { user_id: U, ts: TS });
  assert.equal(r.films_v3.length, b.films.length);
  assert.equal(r.logs.length, aantalLogs(b.films));
  assert.equal(r.lists.length, b.lijsten.length);
  controleerRecords(r);
});

test('alleen een andere titel bij een TMDB-film: lokaal bewaard, maar niet opnieuw versturen; eigen film wel', () => {
  const st = { film: undefined, logs: new Map() };
  const doc = { key: 'm9', id: 9, t: 'Le Samouraï', rating: 80, watch: false, logs: [] };
  opslaan(doc, st, 'T1');
  st.film = { ...st.film, dirty: 0 };   // verstuurd
  let w = opslaan({ ...doc, t: 'The Samurai' }, st, 'T2');
  assert.equal(w.film.t, 'The Samurai', 'nieuwe titel lokaal');
  assert.equal(w.film.dirty, 0, 'niet opnieuw versturen');
  assert.equal(w.film.updated_at, 'T1', 'zelfde tijd');
  w = opslaan({ ...doc, t: 'Weer anders', rating: 90 }, st, 'T3');
  assert.equal(w.film.dirty, 1, 'titel én cijfer anders: wel versturen'); assert.equal(w.film.updated_at, 'T3');
  const eigen = { st: { film: undefined, logs: new Map() } }, d2 = { key: 'c1', id: 1e12, t: 'Mijn film', custom: true, rating: 0, watch: false, logs: [] };
  opslaan(d2, eigen.st, 'T1'); eigen.st.film = { ...eigen.st.film, dirty: 0 };
  w = opslaan({ ...d2, t: 'Mijn film (2)' }, eigen.st, 'T2');
  assert.equal(w.film.dirty, 1, 'eigen film: de titel gaat wel naar de server');
});
