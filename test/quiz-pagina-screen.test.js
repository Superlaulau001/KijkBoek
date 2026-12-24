// Hoe de kaart bij Groepen, de quizpagina en de uitslag eruitzien in html: in elke stand, in twee talen, met namen van anderen die van alles kunnen zijn.
import { mem } from './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GENRES, beeldFilm } from '../src/features/quiz/genres.js';
import { stoelenVan } from '../src/features/quiz/pagina.js';
void mem;

test('elk genre heeft één vaste film voor het beeld op de kaart, en een genre dat we niet kennen geeft een leeg doek', () => {
  const genres = Object.keys(GENRES), films = genres.map(beeldFilm);
  assert.ok(films.every(id => Number.isInteger(id) && id > 0), 'elk genre heeft een film'); assert.equal(new Set(films).size, genres.length, 'elk genre een andere');
  for (const g of ['bestaat-niet', '', undefined, 'constructor']) assert.equal(beeldFilm(g), null);
});

test('de zeven stoelen op de kaart lopen vol naar verhouding', () => {
  const rij = (...a) => stoelenVan(...a).map(x => ({ '': '.', ander: 'o', ik: 'J' })[x]).join('');
  assert.deepEqual([rij(0, 250, false), rij(1, 250, false), rij(143, 250, false), rij(249, 250, false), rij(250, 250, false)], ['.......', '..o....', '.oo.oo.', 'ooo.ooo', 'ooooooo'], 'je eigen plek blijft vrij zolang er plaats is');
  assert.deepEqual([rij(1, 250, true), rij(2, 250, true), rij(144, 250, true), rij(249, 250, true), rij(250, 250, true)], ['...J...', '..oJ...', '.ooJo..', 'oooJoo.', 'oooJooo'], 'zolang er plaats is, is er ook een lege stoel');
  for (let n = 0, eerder = 0; n <= 250; n++) { const bezet = stoelenVan(n, 250, false).filter(Boolean).length; assert.ok(bezet >= eerder && bezet >= (n ? 1 : 0), 'n = ' + n); eerder = bezet }
  assert.equal(rij(260, 250, false), 'ooooooo', 'meer dan vol bestaat niet');
});
