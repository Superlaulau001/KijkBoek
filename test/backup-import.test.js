// Backup terugzetten (features/dev): kapotte, lege, verkeerde of te grote bestanden worden geweigerd
// zonder dat er iets verandert; rommel in een goede backup wordt netjes gemaakt.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null,
  get length() { return mem.size; }
};
mem.set('kb-docs', JSON.stringify([{ key: 'm1', id: 1, t: 'Iron Man', logs: [{ d: '2026-12-01', r: 80, at: 1 }], rating: 80, upd: 5 }]));

const { store } = await import('../src/core/store/index.js');
const { importBackup, onBackupImport, validDoc, cleanDoc, MAX_BACKUP, backupBlob } = await import('../src/features/dev/logic.js');

// alles wat een import kan veranderen (zonder 'gemaakt', dat is de tijd van nu)
const stand = () => { const { gemaakt, ...rest } = store.exportAll(); return JSON.stringify(rest) };

before(async () => { assert.equal((await store.init()).filmsOk, true) });

test('kapot, leeg, verkeerd of te groot: geweigerd, niets veranderd', async () => {
  const voor = stand();
  const gevallen = [
    ['', 'geenBackup'], ['   \n', 'geenBackup'], [undefined, 'geenBackup'],
    ['{"films": [', 'geenBackup'],                         // afgebroken bestand
    ['Date,Name,Year\n2024-01-01,Alien,1979', 'geenBackup'], // Letterboxd-CSV in plaats van een backup
    ['null', 'geenBackup'], ['42', 'geenBackup'], ['"tekst"', 'geenBackup'],
    ['[]', 'geenFilms'], ['{}', 'geenFilms'], ['{"films": "geen lijst"}', 'geenFilms'],
    ['{"films": [{"id": 2}, {"t": "zonder id"}, {"id": -3, "t": "x"}, {"id": 1.5, "t": "x"}, null, 7]}', 'geenFilms'],
    [' '.repeat(MAX_BACKUP + 1), 'teGroot']
  ];
  for (const [tekst, reden] of gevallen) {
    const r = await importBackup(tekst);
    assert.deepEqual(r, { ok: false, reden }, String(JSON.stringify(tekst)).slice(0, 60));
  }
  assert.equal(stand(), voor, 'gegevens ongewijzigd');
});

test('validDoc: alleen echte film-id\'s en een titel', () => {
  assert.ok(validDoc({ id: 550, t: 'Fight Club' }));
  assert.ok(validDoc({ id: 'c-eigen', t: 'Eigen film' }));
  for (const x of [null, 5, { id: 550 }, { id: 0, t: 'x' }, { id: NaN, t: 'x' }, { id: '', t: 'x' }, { id: {}, t: 'x' }, { id: 'x'.repeat(101), t: 'x' }])
    assert.equal(validDoc(x), false, JSON.stringify(x));
});

test('cleanDoc: rommel in getallen wordt geen NaN', () => {
  const d = cleanDoc({ id: '550', t: 'Fight Club', rating: 'abc', upd: 'gisteren', watch: true, watchAt: 'x', fav: 'ja', logs: [{ d: 'kapot', r: 'veel', at: 'nu' }, 5] });
  assert.equal(d.id, 550); assert.equal(d.key, 'm550');
  assert.equal(d.rating, null);
  assert.ok(Number.isFinite(d.upd) && d.upd > 0);
  assert.equal(d.watchAt, d.upd);
  assert.ok(Number.isFinite(d.fav));
  assert.equal(d.logs.length, 1);
  assert.equal(d.logs[0].r, null); assert.equal(d.logs[0].at, 0);
  assert.match(d.logs[0].d, /^\d{4}-\d\d-\d\d$/);
  assert.equal(cleanDoc({ id: 1, t: 'x', rating: 73 }).rating, 74, 'gewone cijfers zoals altijd');
});

test('een review die openbaar stond is dat na het terugzetten ook, maar alleen uit een backup van je eigen account', async () => {
  const film = (id, l) => ({ id, t: 'Film ' + id, upd: Date.now() + id, logs: [{ d: '2026-01-01', r: 80, rev: 'Mooi', at: 1, ...l }] }), stand = id => { const l = store.films.get('m' + id).logs[0]; return [l.openbaar, l.openbaarGekozen] };
  const zet = (films, account) => importBackup(JSON.stringify({ films, ...(account ? { account } : {}) })), wie = store.status().gebruiker, open = { openbaar: true, openbaarGekozen: true };
  await zet([film(501, open), film(502, { openbaar: false, openbaarGekozen: true }), film(503, { openbaar: 'ja' })], wie);
  assert.deepEqual([501, 502, 503].map(stand), [[true, true], [false, true], [undefined, undefined]]);
  await zet([film(504, open)], 'iemand-anders'); await zet([film(505, open)]); assert.deepEqual([504, 505].map(stand), [[undefined, undefined], [undefined, undefined]], 'van een ander, of onbekend van wie: nooit vanzelf openbaar');
  const { id } = store.films.get('m504').logs[0]; await zet([{ ...film(504, { ...open, id }), upd: Date.now() + 9999 }]); assert.deepEqual(stand(504), [true, true], 'een kijkbeurt van jezelf, ook uit een oudere backup');
  assert.equal(JSON.parse(await backupBlob().text()).account, wie);
});

test('cleanDoc: een lange review blijft heel bij het terugzetten (vroeger na 1.000 tekens afgeknipt)', () => {
  const rev = 'c'.repeat(3000);
  assert.equal(cleanDoc({ id: 1, t: 'x', logs: [{ d: '2024-01-01', r: 80, rev, at: 1 }] }).logs[0].rev, rev);
});

test('kijkbeurten uit een backup: die van jou houden hun id, die van een ander account krijgen er een nieuw', async () => {
  const eigen = store.films.get('m1').logs[0].id, vreemd = crypto.randomUUID(), upd = Date.now();
  const films = [
    { id: 1, t: 'Iron Man', upd: 8, logs: [{ id: eigen, d: '2026-12-01', r: 90, at: 1 }, { id: vreemd, d: '2026-12-02', r: 60, at: 2 }] },
    { id: 77, t: 'Alleen bij de ander', upd, logs: [{ id: crypto.randomUUID(), d: '2026-11-01', r: 40, rev: 'Tja', at: 3 }] }
  ];
  assert.deepEqual(await importBackup(JSON.stringify({ films })), { ok: true, added: 1, updated: 1, lijsten: 0 });
  const [a, b] = store.films.get('m1').logs, c = store.films.get('m77').logs[0];
  assert.deepEqual([a.id, a.r, b.r], [eigen, 90, 60]); assert.notEqual(b.id, vreemd, 'de server weigert een id van een ander');
  assert.notEqual(c.id, films[1].logs[0].id); assert.equal(c.rev, 'Tja');
  await store.films.remove('m77');
});

test('goede backup: nieuwste wint, dubbele film één keer, fout in een onderdeel houdt de rest niet tegen', async () => {
  let gezien = 0;
  onBackupImport(() => { gezien++; throw new Error('kapot onderdeel') });
  onBackupImport(() => { gezien++; return { lijsten: 2 } });
  const fout = console.error; console.error = () => {};
  const r = await importBackup(JSON.stringify({ films: [
    { id: 1, t: 'Iron Man', rating: 100, upd: 9 },   // nieuwer dan wat er staat
    { id: 2, t: 'Oud', upd: 3 }, { id: 2, t: 'Nieuw', upd: 4 }   // twee keer in het bestand
  ] }));
  assert.deepEqual(r, { ok: true, added: 1, updated: 1, lijsten: 2 });
  assert.equal(gezien, 2);
  assert.equal(store.films.get('m1').rating, 100);
  assert.equal(store.films.get('m2').t, 'Nieuw');
  const ouder = await importBackup(JSON.stringify([{ id: 1, t: 'Iron Man', rating: 20, upd: 1 }]));
  console.error = fout;
  assert.deepEqual([ouder.added, ouder.updated], [0, 0], 'oudere versie wint niet');
  assert.equal(store.films.get('m1').rating, 100);
});
