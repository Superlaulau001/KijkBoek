// Start: de Top 10, favorites en de schuifrijen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kaartVan, ongezien, topTien, beginPagina, volgendePagina, FAV_PAGINAS, hoeveel, voegToe, opDatum, RIJ } from '../src/features/start/kies.js';
import { metaOf } from '../src/core/tmdb/map.js';

test('Top 10: de volgorde van TMDB, zonder films zonder affiche, en alleen als er tien zijn', () => {
  const items = Array.from({ length: 13 }, (_, i) => ({ id: i + 1, p: i === 2 ? '' : '/a.jpg' }));
  assert.deepEqual(topTien(items).map(x => x.id), [1, 2, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.deepEqual(topTien(items.slice(0, 10)), []);
});

test('favorites: elke week een andere beginpagina', () => {
  assert.deepEqual([0, 1, 19, 20, 21, -1].map(beginPagina), [1, 2, 20, 1, 2, 20]);
});

test('favorites: na de laatste pagina verder bij 1, tot je rond bent', () => {
  const loop = (begin, pags) => { const r = [begin]; for (let p = begin; (p = volgendePagina(p, pags, begin));) r.push(p); return r };
  assert.deepEqual(loop(3, 5), [3, 4, 5, 1, 2]);
  assert.deepEqual(loop(1, 3), [1, 2, 3]);
  assert.deepEqual(loop(1, 1), [1]);
  assert.equal(loop(FAV_PAGINAS, 30).length, 30);
});

test('wat je al zag staat niet bij favorites', () => {
  assert.deepEqual(ongezien([{ id: 1 }, { id: 2 }, { id: 3 }], id => id === 2).map(x => x.id), [1, 3]);
});

test('een kaart op Start bevat nooit de score van TMDB', () => {
  const k = kaartVan(metaOf({ id: 7, title: 'Nachtbus 88', release_date: '2026-01-02', poster_path: '/a.jpg', vote_average: 7.7, vote_count: 300 }));
  assert.deepEqual(Object.keys(k), ['id', 't', 'y', 'p']);
  assert.ok(!JSON.stringify(k).includes('7.7'));
});

test('schuifrijen: vier keer aanvullen, daarna komt er niets meer bij', () => {
  assert.equal(RIJ.keer, 4);
  assert.deepEqual([0, 1, 4, 5, 99].map(k => hoeveel('cinema', k)), [15, 30, 75, 75, 75]);
  assert.equal(hoeveel('favorites'), 15);
});

test('een nieuwe pagina films: achteraan en zonder dubbele', () => {
  assert.deepEqual(voegToe([{ id: 1 }, { id: 2 }], [{ id: '2' }, { id: 3 }, { id: 3 }]).map(x => x.id), [1, 2, 3]);
});

test('binnenkort: nieuwe films op datum, wat al in beeld staat blijft staan', () => {
  const items = [{ id: 1, d: '2027-01-07' }, { id: 2, d: '2027-02-01' }, { id: 3, d: '2027-06-01' }, { id: 4, d: '2027-01-14' }];
  assert.deepEqual(opDatum(items, 2).map(x => x.id), [1, 2, 4, 3]);
  assert.deepEqual(opDatum(items, undefined).map(x => x.id), [1, 4, 2, 3]);
});
