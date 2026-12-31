// Start: de Top 10 en het vel van Fillem favorites.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kaartVan, topTien, beginPagina, volgendePagina, FAV_PAGINAS, voegToe, velFilms, standVan, OP_VEL } from '../src/features/start/kies.js';
import { GEDULD, isNieuw } from '../src/features/start/neerleggen.js';
import { metaOf } from '../src/core/tmdb/map.js';
import { weekNr } from '../src/core/tijd.js';
import { setSetting } from '../src/core/settings.js';
setSetting('regio', 'NL');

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

const MA = Date.UTC(2026, 11, 20, 23), WEEK = weekNr(MA), UUR = 36e5;   // maandag 21 december 2026, 00:00 in Nederland
const items = Array.from({ length: 20 }, (_, i) => ({ id: i + 1 }));
const vel = (logs, week = WEEK) => velFilms(items, week, id => logs[id] || [], weekNr).map(x => x.id);

test('het vel: de eerste negen films die je nog niet had gezien toen het vel begon', () => {
  assert.equal(OP_VEL, 9);
  assert.deepEqual(vel({}), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(vel({ 2: [{ d: '2020-01-01', at: MA - UUR }], 5: [{ d: '', at: 1 }] }), [1, 3, 4, 6, 7, 8, 9, 10, 11]);
});

test('het vel staat de hele week vast: wat je deze week invoert blijft staan, ook met een oude of lege datum', () => {
  assert.deepEqual(vel({ 2: [{ d: '', at: MA + UUR }], 3: [{ d: '2019-05-01', at: MA }], 4: [{ d: '2026-12-27', at: MA + 6 * 24 * UUR }] }), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(vel({ 2: [{ d: '', at: MA + UUR }, { d: '2024-01-01', at: MA - UUR }] }), [1, 3, 4, 5, 6, 7, 8, 9, 10], 'opnieuw gekeken: je kende hem al');
  assert.deepEqual(vel({ 2: [{ d: '2020-01-01' }] }), [1, 3, 4, 5, 6, 7, 8, 9, 10], 'zonder moment van invoeren: telt als van vroeger');
});

test('een vorig vel: wat je sindsdien zag staat er nog op, wat je daarvoor zag niet', () => {
  assert.deepEqual(vel({ 1: [{ d: '', at: MA - UUR }] }, WEEK - 1), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(vel({ 1: [{ d: '', at: MA - 8 * 24 * UUR }] }, WEEK - 1), [2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test('hoe een zegel erbij staat: heel, weg (kijklijst) of gestempeld (gezien, ook als hij op de kijklijst staat)', () => {
  assert.equal(standVan(null), 'heel');
  assert.equal(standVan({ watch: false, logs: [] }), 'heel');
  assert.equal(standVan({ watch: true, logs: [] }), 'weg');
  assert.equal(standVan({ watch: true, logs: [{ d: '', r: null }] }), 'gezien');
});

test('een kaart op Start bevat nooit de score van TMDB', () => {
  const k = kaartVan(metaOf({ id: 7, title: 'Nachtbus 88', release_date: '2026-01-02', poster_path: '/a.jpg', vote_average: 7.7, vote_count: 300 }));
  assert.deepEqual(Object.keys(k), ['id', 't', 'y', 'p']);
  assert.ok(!JSON.stringify(k).includes('7.7'));
});

test('een nieuwe pagina films: achteraan en zonder dubbele', () => {
  assert.deepEqual(voegToe([{ id: 1 }, { id: 2 }], [{ id: '2' }, { id: 3 }, { id: 3 }]).map(x => x.id), [1, 2, 3]);
});

test('een nieuw vel wordt één keer neergelegd: alleen dat van deze week, en niet nog eens als je het al zag', () => {
  assert.equal(isNieuw(2976, null, 2976), true, 'de allereerste keer');
  assert.equal(isNieuw(2976, 2975, 2976), true, 'je zag alleen het vorige');
  assert.equal(isNieuw(2976, 2976, 2976), false, 'je zag het al');
  assert.equal(isNieuw(2975, 2974, 2976), false, "bij 'Vorige vellen' ligt alles er gewoon");
  assert.ok(GEDULD.films + GEDULD.posters <= 8000, 'laadt het traag, dan staat het vel er na een paar seconden gewoon');
});
