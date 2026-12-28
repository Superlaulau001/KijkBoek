// core/store in Node: geen IndexedDB, dus de reserve-opslag (localStorage) wordt gebruikt.
// Test van begin tot eind: oude gegevens (v2) → omzetten → lezen, schrijven, zacht verwijderen, alles wissen.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

// nep-localStorage in het geheugen
const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null,
  get length() { return mem.size; }
};
// bestaande gegevens zoals de oude app ze bewaarde
mem.set('kb-docs', JSON.stringify([{ key: 'm1', id: 1, t: 'Iron Man', logs: [{ d: '2026-12-01', r: 80, at: 1 }], rating: 80 }]));
mem.set('kb-lijsten', JSON.stringify([{ id: 'l1', name: 'Favorieten', items: [{ id: 1 }] }]));
mem.set('kb-services', JSON.stringify([8, 337]));
mem.set('kb-fix-rw1', '1'); mem.set('kb-instellingen', '{}'); mem.set('kb-provlist', '[]');

const { store } = await import('../src/core/store/index.js');
const { getUser } = await import('../src/core/auth/index.js');
const recs = s => JSON.parse(mem.get('kb3-' + s) || '[]');

before(async () => { const r = await store.init(); assert.equal(r.filmsOk, true); });

test('oude gegevens worden omgezet en geladen', () => {
  assert.equal(store.status().opslag, 'reserve');
  assert.equal(store.films.get('m1').t, 'Iron Man');
  assert.equal(store.films.get('m1').logs.length, 1);
  assert.deepEqual(store.prefs.get('diensten', []), [8, 337]);
  assert.equal(store.lists.all()[0].name, 'Favorieten');
  assert.ok(mem.has('kb-voor-v3'), 'snapshot gemaakt');
  assert.ok(mem.has('kb-docs') && mem.has('kb-lijsten'), 'oude sleutels blijven staan');
  assert.equal(recs('films').length, 1); assert.equal(recs('logs').length, 1);
});

test('gebruiker is lokaal', async () => {
  assert.equal((await getUser()).id, 'lokaal');
  assert.equal(store.status().gebruiker, 'lokaal');
});

test('put, remove (zacht) en subscribe', async () => {
  const seen = [];
  const stop = store.subscribe(e => seen.push(e.type));
  await store.films.put({ key: 'm2', id: 2, t: 'Heat', logs: [{ d: '2026-01-01', r: 70, rev: '', at: 5 }] });
  assert.equal(recs('films').length, 2);
  await store.films.remove('m2');
  assert.equal(store.films.has('m2'), false);
  const f = recs('films').find(x => x.key === 'm2');
  assert.ok(f.deleted_at, 'film is zacht verwijderd'); assert.equal(f.dirty, 1);
  assert.ok(recs('logs').filter(l => l.film_key === 'm2').every(l => l.deleted_at), 'zijn kijkbeurten ook');
  stop();
  await store.films.put({ key: 'm2', id: 2, t: 'Heat', watch: true, logs: [] });
  assert.equal(recs('films').filter(x => x.key === 'm2').length, 1, 'zelfde record terug, geen dubbele');
  assert.deepEqual(seen, ['films', 'films']);
});

test('putMany bewaart ook de nieuwe films in de reserve-opslag', async () => {
  await store.films.putMany([{ key: 'm4', id: 4, t: 'A', logs: [] }, { key: 'm5', id: 5, t: 'B', logs: [] }]);
  const opgeslagen = recs('films').filter(f => !f.deleted_at).map(d => d.key).sort();
  assert.deepEqual(opgeslagen, ['m1', 'm2', 'm4', 'm5']);
});

test('lijsten: nieuw, oude id wordt uuid, zacht verwijderen', async () => {
  const L = store.lists.all()[0];
  assert.match(L.id, /^[0-9a-f-]{36}$/);
  const N = { id: crypto.randomUUID(), name: 'Nieuw', items: [], at: Date.now(), upd: Date.now() };
  await store.lists.put(N);
  assert.deepEqual(store.lists.all().map(x => x.name), ['Nieuw', 'Favorieten'], 'nieuwste eerst');
  await store.lists.remove(N.id);
  assert.ok(recs('lists').find(x => x.id === N.id).deleted_at);
  assert.equal(store.lists.all().length, 1);
});

test('voorkeuren bewaren', async () => {
  await store.prefs.set('swipeNee', [10, 11]);
  assert.deepEqual(recs('prefs').find(p => p.name === 'swipeNee').value, [10, 11]);
  assert.equal(mem.get('kb-swipe-nee'), undefined, 'niet meer naar de oude sleutel');
  await assert.rejects(store.prefs.set('bestaatniet', 1));
});

test('exportAll heeft de vorm van de backup (versie 2), kijkbeurten met id', () => {
  const x = store.exportAll();
  assert.deepEqual(Object.keys(x), ['app', 'versie', 'gemaakt', 'films', 'lijsten', 'diensten', 'mensen', 'swipeNee', 'mascotte', 'import', 'overMij', 'instellingen']);
  assert.equal(x.versie, 2);
  assert.deepEqual(x.swipeNee, [10, 11], 'de swipe-nee-lijst gaat mee');
  assert.deepEqual(Object.keys(x.instellingen).sort(), ['geluid', 'kijkVolg', 'quizMeedoen', 'quizOpgeven', 'regio', 'taal', 'trillen']);
  x.instellingen.taal = 'xx';
  assert.notEqual(store.exportAll().instellingen.taal, 'xx', 'een kopie, niet de instellingen zelf');
  assert.equal(x.films.length, 4);
  assert.ok(x.films.find(d => d.key === 'm1').logs[0].id);
});

test('alles wissen: echt weg, ook archief en alle kb-* (ook de fix-vlaggen)', async () => {
  const seen = []; const stop = store.subscribe(e => seen.push(e.type));
  await store.wisAlles();
  stop();
  assert.deepEqual(seen, ['wis']);
  assert.equal(store.films.all().length, 0); assert.equal(store.lists.all().length, 0);
  assert.deepEqual(store.prefs.get('diensten', []), []);
  for (const k of ['kb3-films', 'kb3-logs', 'kb3-lists', 'kb3-prefs', 'kb-docs', 'kb-lijsten', 'kb-services', 'kb-voor-v3', 'kb-instellingen', 'kb-provlist'])
    assert.equal(mem.has(k), false, k + ' is gewist');
  assert.equal(mem.has('kb-fix-rw1'), false, 'fix-vlag ook weg (herstelacties zijn weg sinds stap 9)');
});
