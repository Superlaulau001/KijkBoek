// Vertaling lokaal record ↔ serverrij (core/store/servervorm.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { naarServer, vanServer, controleer, TABELLEN, VOLGORDE, SERVER_VOORKEUREN, PROFIEL_MAX, FOTO_MAX, PASKLEUR_MAX } from '../src/core/store/servervorm.js';

const ID = '0b8f3c1e-4d2a-4f6b-9c7d-1a2b3c4d5e6f', ID2 = '1c9f4d2e-5e3b-4a7c-8d8e-2b3c4d5e6f70';
const META = { user_id: 'lokaal', created_at: '2026-01-02T03:04:05.000Z', updated_at: '2026-12-10T10:00:00.000Z', deleted_at: null, dirty: 1 };

test('films: TMDB-titel gaat niet mee, cijfer en kijklijst wel; user_id, updated_at en dirty nooit', () => {
  const rec = { id: ID, key: 'm550', film_id: 550, t: 'Fight Club', custom: false, rating: 76, watch: true, watchAt: 1700000000000, upd: 1765000000000, fav: 2, ...META };
  const rij = naarServer('films_v3', rec);
  assert.deepEqual(rij, { id: ID, key: 'm550', film_id: 550, custom: false, rating: 76, watch: true, watch_at: 1700000000000, upd: 1765000000000, fav: 2, created_at: META.created_at, deleted_at: null, extra: {} });
  assert.deepEqual(controleer('films_v3', rij), []);
});

test('films: eigen film houdt zijn titel', () => {
  const rij = naarServer('films_v3', { id: ID, key: 'm1765000000000', film_id: 1765000000000, t: 'Thuisvideo', custom: true, rating: null, watch: false, ...META });
  assert.equal(rij.t, 'Thuisvideo');
});

test('films: heen en terug geeft hetzelfde record (titel komt later uit samenvoegen)', () => {
  const rec = { id: ID, key: 'm550', film_id: 550, t: 'Fight Club', custom: false, rating: null, watch: false, upd: 5, ...META };
  const terug = vanServer('films_v3', { ...naarServer('films_v3', rec), user_id: 'u1', updated_at: '2026-12-10T11:00:00Z' });
  assert.deepEqual(terug, { id: ID, key: 'm550', film_id: 550, t: '', custom: false, rating: null, watch: false, upd: 5, user_id: 'u1', created_at: META.created_at, updated_at: '2026-12-10T11:00:00Z', deleted_at: null, dirty: 0 });
});

test('onbekende velden gaan via extra en komen terug', () => {
  const rij = naarServer('films_v3', { id: ID, key: 'm1', film_id: 1, custom: false, rating: 50, watch: false, nieuwVeld: { a: 1 }, ...META });
  assert.deepEqual(rij.extra, { nieuwVeld: { a: 1 } });
  assert.deepEqual(vanServer('films_v3', rij).nieuwVeld, { a: 1 });
});

test('kijkbeurten: lege datum wordt null en weer leeg', () => {
  const rec = { id: ID, film_key: 'm550', d: '', r: 80, rev: '', at: 1765000000000, ...META };
  const rij = naarServer('logs', rec);
  assert.equal(rij.d, null); assert.deepEqual(controleer('logs', rij), []);
  const terug = vanServer('logs', rij);
  assert.equal(terug.d, ''); assert.equal(terug.rev, ''); assert.equal(terug.r, 80);
  assert.equal(vanServer('logs', { ...rij, r: null }).r, null);
});

test('lijsten: titels alleen bij eigen films', () => {
  const rec = { id: ID, name: 'Marvel', items: [{ id: 299534, t: 'Avengers: Endgame', at: 1 }, { id: 1765000000000, t: 'Mijn film', at: 2 }, { id: 42, t: 'Eigen (Set)', at: 3 }], at: 1, upd: 2, ...META };
  const rij = naarServer('lists', rec, { eigenIds: new Set([42]) });
  assert.deepEqual(rij.items, [{ id: 299534, at: 1 }, { id: 1765000000000, t: 'Mijn film', at: 2 }, { id: 42, t: 'Eigen (Set)', at: 3 }]);
});

test('voorkeuren: makers alleen met id, diensten en mascotte gewoon', () => {
  const mensen = naarServer('prefs', { id: ID, name: 'mensen', value: [{ id: 138, name: 'Quentin Tarantino', ph: '/x.jpg', at: 5, opgehaald: 9 }], ...META });
  assert.deepEqual(mensen.value, [{ id: 138, at: 5 }]);
  assert.deepEqual(naarServer('prefs', { id: ID2, name: 'diensten', value: [8, 119], ...META }).value, [8, 119]);
  assert.deepEqual(controleer('prefs', naarServer('prefs', { id: ID2, name: 'mascotte', value: 'spoel', ...META })), []);
});

test('controleer: zelfde grenzen als de database', () => {
  assert.deepEqual(controleer('films_v3', { id: ID, key: 'm1', film_id: 1, rating: 77 }), ['rating']);
  assert.deepEqual(controleer('films_v3', { id: ID, key: 'm1', film_id: 1, rating: 102 }), ['rating']);
  assert.deepEqual(controleer('films_v3', { id: 'lokaal-1', key: 'm1', film_id: 1, rating: null }), ['id']);
  assert.deepEqual(controleer('logs', { id: ID, film_key: 'm1', r: 10, d: '10-12-2026' }), ['d']);
  assert.deepEqual(controleer('logs', { id: ID, film_key: 'm1', r: 10, rev: 'x'.repeat(20001) }), ['rev']);
  assert.deepEqual(controleer('lists', { id: ID, name: '', items: [] }), ['name']);
  assert.deepEqual(controleer('prefs', { id: ID, name: 'geheim', value: 1 }), ['name']);
  // wat de database ook weigert (anders blijft één rij de hele brok tegenhouden)
  assert.deepEqual(controleer('films_v3', { id: ID, key: 'mabc', film_id: 'abc' }), ['key', 'film_id']);   // oude backup met tekst-id
  assert.deepEqual(controleer('films_v3', { id: ID, key: 'm1' }), ['film_id']);
  assert.deepEqual(controleer('films_v3', { id: ID, key: 'm1', film_id: '550' }), []);                      // getal als tekst mag
  assert.deepEqual(controleer('logs', { id: ID, film_key: 'm1', d: '2026-02-30' }), ['d']);                 // bestaat niet
  assert.deepEqual(controleer('logs', { id: ID, film_key: 'm1', d: '2024-02-29' }), []);                    // schrikkeljaar
  assert.deepEqual(controleer('logs', { id: ID, film_key: 'x1', at: 'gisteren' }), ['film_key', 'at']);
  assert.deepEqual(controleer('films_v3', { id: ID, key: 'm1', film_id: 1, fav: true }), ['fav']);
  assert.deepEqual(controleer('prefs', { id: ID, name: 'mensen', value: { name: 'X' } }), ['value']);
  const imp = value => controleer('prefs', { id: ID, name: 'import', value });   // hoeveel films je importeerde: de server telt ermee
  assert.deepEqual([imp({ films: 214, op: '2026-12-25T10:00:00.000Z' }), imp({ films: 0 }), imp(null)], [[], [], []]);
  assert.deepEqual([imp({ films: '214' }), imp({ films: 1.5 }), imp({ films: -1 }), imp({}), imp(214), imp([60])], Array(6).fill(['value']));
});

test('je foto, je naam en je zin: dezelfde maten en namen als in de laatste migratie', () => {
  const p = (name, value) => controleer('prefs', { id: ID, name, value }).length === 0;
  assert.deepEqual([p('profielnaam', 'a'.repeat(PROFIEL_MAX)), p('profielzin', ''), p('profielfoto', 'x'.repeat(FOTO_MAX)), p('profielfoto', null)], [true, true, true, true]);
  assert.deepEqual([p('profielnaam', 'a'.repeat(PROFIEL_MAX + 1)), p('profielzin', 7), p('profielfoto', 'x'.repeat(FOTO_MAX + 1)), p('profielfoto', { a: 1 })], [false, false, false, false]);
  const map = 'supabase/migrations/', sql = readdirSync(map).sort().map(f => readFileSync(map + f, 'utf8')), laatste = tekst => sql.filter(s => s.includes(tekst)).pop();
  const namen = laatste('constraint voorkeuren_naam\n').match(/constraint voorkeuren_naam\s+check \(name in \(([^)]*)\)/)[1].match(/\w+/g);
  assert.deepEqual(namen.sort(), [...SERVER_VOORKEUREN].sort(), 'de database kent precies deze voorkeuren');
  const maten = laatste('add constraint voorkeuren_profiel').match(/<= (\d+)/g).map(m => +m.slice(3)); assert.deepEqual(maten, [FOTO_MAX, PROFIEL_MAX]);
  // de kleur van je filmpas: hetzelfde patroon als in de database
  const vorm = new RegExp(laatste('add constraint voorkeuren_paskleur').match(/~ '([^']+)'/)[1]);
  for (const n of [1, 7, 9, 10, PASKLEUR_MAX, 0, PASKLEUR_MAX + 1, -3, 2.5]) assert.equal(p('paskleur', n), vorm.test(String(n)), String(n));
  assert.deepEqual([p('paskleur', null), p('paskleur', '4'), p('paskleur', [4])], [true, false, false]);
});

test('naarServer: tijdstempel met een fractie wordt een heel getal (bigint)', () => {
  const rij = naarServer('films_v3', { id: ID, key: 'm1', film_id: 1, custom: false, upd: 1733000000000.6, watchAt: 5.2, ...META });
  assert.equal(rij.upd, 1733000000001); assert.equal(rij.watch_at, 5);
  assert.deepEqual(controleer('films_v3', rij), []);
});

test('tabellen en volgorde: films vóór kijkbeurten', () => {
  assert.deepEqual(VOLGORDE.map(s => TABELLEN[s]), ['films', 'kijkbeurten', 'lijsten', 'voorkeuren']);
  assert.throws(() => naarServer('meta', {}));
});

test('een veld dat deze versie niet kent (de database en een nieuwere app wel), gaat onder zijn eigen naam mee: anders zette een oude app die kolom terug op leeg', () => {
  // zo komt een film binnen als de tabel er een kolom bij heeft
  const vanBoven = { id: ID, key: 'm1', film_id: 1, custom: false, t: null, rating: 80, watch: false, watch_at: null, upd: 1, fav: null, extra: {}, jaar: 1999, bios: true, user_id: 'acc-1', created_at: '2026-12-01T00:00:00+00:00', updated_at: '2026-12-02T00:00:00+00:00', deleted_at: null };
  const rij = naarServer('films_v3', { ...vanServer('films_v3', vanBoven), rating: 90 });
  assert.equal(rij.jaar, 1999); assert.equal(rij.bios, true); assert.equal(rij.rating, 90);
  assert.ok(!('user_id' in rij) && !('updated_at' in rij) && !('dirty' in rij) && !('dirty' in rij.extra), 'wat de server zelf zet, blijft hier');
});

test('films in een lijst en favoriete makers: het vak eigen blijft bewaard, gegevens van TMDB niet', () => {
  const lijst = naarServer('lists', { id: ID, name: 'L', items: [{ id: 1, t: 'Titel', at: 5, eigen: { noot: 'x' }, poster: '/p.jpg' }, { id: 2, t: 'T', at: 6 }], ...META });
  assert.deepEqual(lijst.items, [{ id: 1, at: 5, eigen: { noot: 'x' } }, { id: 2, at: 6 }]);
  const makers = naarServer('prefs', { id: ID, name: 'mensen', value: [{ id: 7, at: 1, name: 'Naam', profile: '/f.jpg', eigen: { ster: true } }], ...META });
  assert.deepEqual(makers.value, [{ id: 7, at: 1, eigen: { ster: true } }]);
});

test('het beeld bovenaan je profiel (kop) gaat heen en terug, en verdwijnt als je hem weghaalt', () => {
  const rec = { id: crypto.randomUUID(), key: 'm550', film_id: 550, custom: false, rating: 90, watch: false, upd: 5, kop: 1790000000000, dirty: 1 };
  const rij = naarServer('films_v3', rec);
  assert.equal(rij.extra.kop, 1790000000000);
  assert.equal(vanServer('films_v3', rij).kop, 1790000000000);
  const { kop, ...zonder } = rec; void kop;
  assert.ok(!('kop' in vanServer('films_v3', naarServer('films_v3', zonder))));
});
