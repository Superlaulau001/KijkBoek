// De filmlijst (core/catalog.js): pas laden als het nodig is, één keer per start, in brokken, en dan zoeken.
import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null,
  get length() { return mem.size; }
};

const { flags } = await import('../src/flags.js');
flags.filmlijst = true;   // deze test gaat over films.json (staat sinds deel C uit; weg in C3)
const { catalog, ensureCatalog, catalogReady, search, idByTitle, onCatalogLoaded } = await import('../src/core/catalog.js');

// 40.000 titels: meer dan één brok, zodat het voorbewerken in stukken gebeurt
const films = [[550, 'Fight Club'], [13, 'Forrest Gump'], [680, 'Pulp Fiction'], ...Array.from({ length: 40000 }, (_, i) => [1e6 + i, 'Film ' + i])];
let opgehaald = 0;
globalThis.fetch = async () => { opgehaald++; await new Promise(r => setTimeout(r, 5)); return { ok: true, json: async () => ({ datum: new Date().toISOString().slice(0, 10), films }) } };

test('niets geladen zolang niemand erom vraagt', () => {
  assert.equal(opgehaald, 0);
  assert.equal(catalog.state, 'laden');
  assert.deepEqual(search('fight'), []);
});

test('ensureCatalog haalt één keer op, ook als het vaak tegelijk wordt gevraagd', async () => {
  const seintjes = []; onCatalogLoaded(s => seintjes.push(s));
  await Promise.all([ensureCatalog(), ensureCatalog(), catalogReady(), ensureCatalog()]);
  await ensureCatalog();
  assert.equal(opgehaald, 1);
  assert.deepEqual(seintjes, ['ok']);
  assert.equal(catalog.state, 'ok');
  assert.equal(catalog.films.length, films.length);
  assert.equal(catalog.byId.get(1e6 + 39999).t, 'Film 39999', 'ook de laatste brok is verwerkt');
});

test('zoeken en titel → id werken na het laden', async () => {
  assert.equal(await catalogReady(), 'ok');
  assert.equal(search('pulp')[0].id, 680);
  assert.equal(search('forrestgump')[0].id, 13, 'ook zonder spaties');
  assert.equal(idByTitle('Fight Club'), 550);
  assert.equal(idByTitle('Bestaat niet'), null);
});
