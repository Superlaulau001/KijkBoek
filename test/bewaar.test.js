// Stap 8: de 6-maandenregel (core/tmdb/bewaar.js en waar hij wordt toegepast).
import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null,
  get length() { return mem.size; }
};

const B = await import('../src/core/tmdb/bewaar.js');
const { isGenoeg } = await import('../src/core/tmdb/map.js');
const { store } = await import('../src/core/store/index.js');
const { META, loadMetaCache, bewaarRonde, titelUpdates } = await import('../src/core/tmdb/meta.js');
const { catalog, loadCatalog } = await import('../src/core/catalog.js');
const { maakLijst, exportNaam, huidigeDatum } = await import('../tools/filmlijst.mjs');
const { lijstTitels } = await import('../src/features/lijsten/titels.js');
const { makersTeVerversen } = await import('../src/features/persoon/makers.js');

const DAG = 864e5, NU = Date.UTC(2027, 2, 1);

test('verversmoment: per id vast, tussen 120 en 150 dagen, en gespreid', () => {
  const dagen = new Set();
  for (let id = 1; id <= 2000; id++) {
    const d = B.verversNa(id) / DAG;
    assert.ok(d >= 120 && d <= 150 && Number.isInteger(d), `id ${id}: ${d}`);
    assert.equal(B.verversNa(id), B.verversNa(id), 'altijd hetzelfde voor dezelfde id');
    dagen.add(d);
  }
  assert.ok(dagen.size >= 28, `goed gespreid (${dagen.size} van 31 dagen)`);
});

test('verlopen na 180 dagen, of zonder ophaaldatum', () => {
  assert.equal(B.verlopen({ at: NU - 180 * DAG }, NU), false, 'precies 180 dagen mag nog');
  assert.equal(B.verlopen({ at: NU - 180 * DAG - 1 }, NU), true);
  assert.equal(B.verlopen({}, NU), true, 'zonder datum');
  assert.equal(B.verlopen(null, NU), true);
  assert.equal(B.verlopen({ at: 'gisteren' }, NU), true, 'onzin-datum');
  assert.equal(B.moetVerversen({ at: NU - 119 * DAG }, 7, NU), false);
  assert.equal(B.moetVerversen({ at: NU - 151 * DAG }, 7, NU), true);
});

test('isGenoeg: gespreid verversen, ook voor korte records', () => {
  const id = 550, grens = B.verversNa(id);
  const m = { id, t: 'Fight Club', full: 1, b: '', wpr: 'NL', ovt: { en: 'E', nl: 'N' } };
  assert.equal(isGenoeg({ ...m, at: NU - grens + DAG }, { full: true, taal: 'nl', nu: NU }), true);
  assert.equal(isGenoeg({ ...m, at: NU - grens - DAG }, { full: true, taal: 'nl', nu: NU }), false, 'volledig record verloopt');
  assert.equal(isGenoeg({ id, t: 'x', at: NU - grens - DAG }, { full: false, taal: 'nl', nu: NU }), false, 'kort record ook');
});

test('kleine caches: alleen verlopen kb-t-* en de oude sleutels gaan weg', () => {
  mem.clear();
  const zet = (k, v) => mem.set(k, JSON.stringify(v));
  zet('kb-t-home-cinema', { at: NU - 10 * DAG, items: [] });
  zet('kb-t-home-new', { at: NU - 181 * DAG, items: [] });
  zet('kb-t-resolve', { ids: { 'company:a24': 41077 } });   // geen datum
  zet('kb-home-soon', { at: NU }); zet('kb-provlist', [[8, 'Netflix']]); zet('kb-resolve', {});
  const blijft = { 'kb-docs': '[]', 'kb3-films': '[]', 'kb-fix-lb1': '1', 'kb-meta': '[]', 'kb-lastBackup': '1', 'kb-voor-v3': '{}', 'kb-sugmine': '1' };
  for (const [k, v] of Object.entries(blijft)) mem.set(k, v);
  const weg = B.ruimSleutelsOp(NU);
  assert.deepEqual(weg.sort(), ['kb-home-soon', 'kb-provlist', 'kb-resolve', 'kb-t-home-new', 'kb-t-resolve']);
  assert.ok(mem.has('kb-t-home-cinema'));
  for (const k of Object.keys(blijft)) assert.equal(mem.get(k), blijft[k], `${k} blijft staan`);
  assert.equal(B.tmdbCacheGet('kb-t-home-cinema', NU).at, NU - 10 * DAG);
  assert.equal(B.tmdbCacheGet('kb-t-home-cinema', NU + 171 * DAG), null, 'na 180 dagen niet meer lezen');
});

test('films.json: datum staat in het bestand; na 180 dagen (of zonder datum) niet gebruiken', async () => {
  assert.equal(B.catalogusVerlopen('2026-12-03', Date.parse('2026-12-03') + 179 * DAG), false);
  assert.equal(B.catalogusVerlopen('2026-12-03', Date.parse('2026-12-03') + 180 * DAG), true);
  assert.equal(B.catalogusVerlopen(undefined, NU), true, 'zonder datum (oud formaat)');
  const { flags } = await import('../src/flags.js'); flags.filmlijst = true;   // films.json staat sinds deel C uit (weg in C3)
  const oud = globalThis.fetch;
  const laad = async inhoud => { globalThis.fetch = async () => ({ ok: true, json: async () => inhoud }); try { await loadCatalog(NU) } finally { globalThis.fetch = oud } };
  await laad({ datum: '2027-02-01', films: [[550, 'Fight Club'], [13, 'Forrest Gump']] });
  assert.equal(catalog.state, 'ok'); assert.equal(catalog.films.length, 2); assert.equal(catalog.byId.get(550).t, 'Fight Club');
  catalog.films = []; catalog.byId.clear();
  await laad({ datum: '2026-08-01', films: [[550, 'Fight Club']] });
  assert.equal(catalog.state, 'verlopen'); assert.equal(catalog.films.length, 0, 'verlopen lijst niet gebruikt');
  await laad([[550, 'Fight Club']]);
  assert.equal(catalog.state, 'verlopen', 'oud formaat zonder datum');
});

test('filmlijst-script: populairste eerst, zonder adult/video, met datum', () => {
  const regels = [
    { adult: false, id: 1, original_title: 'Weinig', popularity: 0.5, video: false },
    { adult: false, id: 2, original_title: 'Veel', popularity: 90, video: false },
    { adult: true, id: 3, original_title: 'Adult', popularity: 99, video: false },
    { adult: false, id: 4, original_title: 'Video', popularity: 98, video: true },
    { adult: false, id: 5, original_title: '', popularity: 97, video: false },
    { adult: false, id: 6, original_title: '기생충', popularity: 50, video: false }
  ].map(x => JSON.stringify(x)).join('\n') + '\nkapotte regel\n';
  assert.deepEqual(maakLijst(regels), [[2, 'Veel'], [6, '기생충'], [1, 'Weinig']]);
  assert.deepEqual(maakLijst(regels, 2).map(x => x[0]), [2, 6]);
  assert.deepEqual(exportNaam(new Date(Date.UTC(2027, 0, 5))), { naam: '01_05_2027', datum: '2027-01-05' });
  assert.equal(huidigeDatum(new URL('./bestaat-niet.json', import.meta.url)), null);
});

test('posterbakken: een poster is nooit ouder dan 180 dagen', async () => {
  // dezelfde regels als in sw.js: tools/pwa-plugin.js zet core/posterbakken.js zonder 'export' in het sjabloon
  const { posterbakken } = await import('../tools/pwa-plugin.js');
  const sw = readFileSync(new URL('../src/pwa/sw.template.js', import.meta.url), 'utf8');
  assert.ok(sw.includes('__POSTERBAKKEN__'), 'sjabloon heeft de plek voor de posterbakken');
  const { BAK, bakVan, houdBakken, MAX_PER_BAK, NA_TRIM } = new Function(posterbakken() + '; return { BAK, bakVan, houdBakken, MAX_PER_BAK, NA_TRIM };')();
  assert.ok(MAX_PER_BAK > NA_TRIM);
  assert.equal(BAK, 90 * DAG);
  let oudst = 0;
  for (let i = 0; i < 5000; i++) {
    const t0 = NU + Math.random() * 400 * DAG, bak = bakVan(t0);   // poster bewaard op t0
    // zoek het laatste moment waarop die bak nog bewaard wordt
    let t = t0; while (houdBakken(t + DAG).includes(bak)) t += DAG;
    while (houdBakken(t + 60e3).includes(bak)) t += 60e3;
    oudst = Math.max(oudst, t - t0);
  }
  assert.ok(oudst <= 180 * DAG, `oudste poster ${(oudst / DAG).toFixed(2)} dagen`);
  assert.ok(oudst > 170 * DAG, 'en de bakken worden ook echt gebruikt');
});

test('eigen records: TMDB-velden worden bijgewerkt bij verse meta', () => {
  const docs = { 1: { key: 'm1', id: 1, t: 'Oude titel', logs: [] }, 2: { key: 'm2', id: 2, t: 'Heat', logs: [] }, 3: { key: 'c3', id: 3, t: 'Eigen', custom: true } };
  const vers = [{ id: 1, t: 'Nieuwe titel' }, { id: 2, t: 'Heat' }, { id: 3, t: 'TMDB' }, { id: 9, t: 'Niet van mij' }];
  const uit = titelUpdates(vers, id => docs[id] || null);
  assert.deepEqual(uit.map(d => [d.id, d.t]), [[1, 'Nieuwe titel']], 'alleen gewijzigde, niet-eigen films');
  assert.equal(docs[1].t, 'Oude titel', 'origineel niet aangepast (kopie)');

  const L = [{ id: 'a', name: 'Top', items: [{ id: 1, t: 'Oude titel', at: 1 }, { id: '2', t: 'Heat', at: 2 }] }, { id: 'b', name: 'Leeg', items: [] }];
  const ch = lijstTitels(L, new Map([['1', { id: 1, t: 'Nieuwe titel' }], ['2', { id: 2, t: 'Heat' }]]));
  assert.equal(ch.length, 1);
  assert.deepEqual(ch[0].items.map(x => x.t), ['Nieuwe titel', 'Heat']);
  assert.equal(L[0].items[0].t, 'Oude titel');

  const makers = [{ id: 5, name: 'A', opgehaald: NU - 10 * DAG }, { id: 6, name: 'B' }, { id: 7, name: 'C', opgehaald: NU - 151 * DAG }];
  assert.deepEqual(makersTeVerversen(makers, NU).map(p => p.id), [6, 7]);
});

const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) });
const tel = async s => { const db = await req(indexedDB.open('kijkboek')); const n = await req(db.transaction(s).objectStore(s).getAll()); db.close(); return n };

test('opruimen raakt nooit films_v3, logs, lists of prefs', async () => {
  mem.clear();
  assert.equal((await store.init()).filmsOk, true);
  await store.films.put({ key: 'm1', id: 1, t: 'Iron Man', rating: 80, watch: false, logs: [{ d: '2026-01-01', r: 80, rev: '', at: 1 }], upd: 1 });
  await store.films.put({ key: 'm2', id: 2, t: 'Heat', rating: null, watch: true, logs: [], upd: 1 });
  await store.lists.put({ id: crypto.randomUUID(), name: 'Top', items: [{ id: 1, t: 'Iron Man', at: 1 }], at: 1, upd: 1 });
  await store.prefs.set('mensen', [{ id: 5, name: 'A', ph: '' }]);
  const echt = Date.now();
  await store.tmdbCache.putMany([{ id: 1, t: 'Iron Man', at: echt }, { id: 2, t: 'Heat', at: echt - 200 * DAG }, { id: 3, t: 'Zonder datum' }]);
  const voor = {}; for (const s of ['films_v3', 'logs', 'lists', 'prefs']) voor[s] = await tel(s);
  assert.equal(voor.films_v3.length, 2); assert.equal(voor.logs.length, 1);

  await loadMetaCache(echt);
  assert.deepEqual((await tel('meta')).map(m => m.id), [1], 'alleen de verse meta blijft');
  assert.deepEqual([...META.keys()], [1]);
  META.set(4, { id: 4, t: 'Oud in het geheugen', at: echt - 181 * DAG });
  await bewaarRonde(echt);
  assert.equal(META.has(4), false);

  for (const s of ['films_v3', 'logs', 'lists', 'prefs']) assert.deepEqual(await tel(s), voor[s], `${s} onaangeroerd`);
});
