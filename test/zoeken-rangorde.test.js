// Volgorde van de zoekresultaten (features/zoeken/rangorde.js): bekende films eerst, tenzij je precies een titel typt.
// Verzonnen films met verzonnen aantallen stemmen; geen netwerk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rangschik, overeenkomst, bekendheid, GEWICHT } from '../src/features/zoeken/rangorde.js';

const f = (t, vc, pop = 0, extra = {}) => ({ id: t, t, ot: t, vc, pop, ...extra });
const titels = (lijst, q) => rangschik(lijst, q).map(x => x.t);

test('half getypt: de bekende film eerst, ook als TMDB een onbekende bovenaan zet', () => {
  const tmdb = [f('Seri & Harr', 3, 0.5), f('Harrison', 40, 1), f('Harry Potter and the Stone', 28000, 90), f('Harry Potter and the Chamber', 21000, 70)];
  assert.deepEqual(titels(tmdb, 'harr'), ['Harry Potter and the Stone', 'Harry Potter and the Chamber', 'Harrison', 'Seri & Harr']);
});

test('precies de titel getypt: die film eerst, boven bekendere films die er alleen mee beginnen', () => {
  const tmdb = [f('Death Becomes Her', 4000, 10), f('Her', 15000, 30), f('Hereditary', 8000, 40)];
  assert.equal(titels(tmdb, 'her')[0], 'Her');
  assert.equal(titels([f('Harry Potter and the Stone', 28000, 90), f('Seri & Harr', 3, 0.5)], 'seri harr')[1], 'Seri & Harr', 'onbekend: na een veel bekendere');
  assert.equal(overeenkomst(f('Seri & Harr', 3), 'Seri & Harr'), GEWICHT.precies, 'leestekens tellen niet');
});

test('een korte precieze titel van een middelmatig bekende film wint niet van een heel bekende reeks', () => {
  // 'star': The Star (animatie, 700 stemmen) hoort onder Star Wars (20.000 stemmen)
  assert.equal(titels([f('The Star', 700, 3), f('Star Wars', 20000, 60), f('Star Trek', 9000, 20)], 'star')[0], 'Star Wars');
  // 'godfather': onbekende films die precies zo heten onder The Godfather Part II
  const gf = titels([f('The Godfather', 21000, 90), f('Godfather', 150, 2), f('The Godfather Part II', 13000, 50)], 'godfather');
  assert.deepEqual(gf, ['The Godfather', 'The Godfather Part II', 'Godfather']);
});

test('een onbekende film die precies zo heet wint niet van een heel bekende bij een kort zoekwoord', () => {
  // 'Har' (3 stemmen) heet precies zo, maar wie 'har' typt zoekt eerder Harry Potter
  assert.equal(titels([f('Har', 3), f('Harry Potter and the Stone', 28000, 90)], 'har')[0], 'Harry Potter and the Stone');
  assert.equal(titels([f('Harr', 3), f('Harry Potter and the Stone', 28000, 90)], 'harr')[0], 'Harry Potter and the Stone');
});

test('lidwoord vooraan telt niet mee; bij precies gelijke titels wint de bekendste', () => {
  assert.equal(overeenkomst(f('The Godfather', 1), 'godfather'), GEWICHT.precies);
  assert.equal(overeenkomst(f('De Tweeling', 1), 'tweel'), GEWICHT.begin);
  assert.deepEqual(titels([f('Dune', 3000, 20), f('Dune', 13000, 80), f('Dune: Part Two', 7000, 150)], 'dune').map((t, i) => t + i),
    ['Dune0', 'Dune1', 'Dune: Part Two2']);
  const r = rangschik([f('Dune', 3000, 20, { id: 'oud' }), f('Dune', 13000, 80, { id: 'nieuw' })], 'dune');
  assert.deepEqual(r.map(x => x.id), ['nieuw', 'oud']);
});

test('past de titel helemaal niet (TMDB vond hem via een andere titel): onder films die echt zo heten', () => {
  assert.deepEqual(titels([f('Dune', 13000, 80), f('Anatomy of a Fall', 4000, 20), f('Dune', 60, 1)], 'dune'), ['Dune', 'Dune', 'Anatomy of a Fall']);
  assert.equal(overeenkomst(f('Anatomy of a Fall', 1), 'dune'), GEWICHT.geen);
});

test('originele titel telt ook (Parasite / 기생충)', () => {
  assert.ok(overeenkomst({ t: 'Parasite', ot: '기생충' }, '기생충') > GEWICHT.begin);
});

test('gelijke stand: de volgorde van TMDB blijft', () => {
  const lijst = [f('Godzilla', 0, 0, { pos: 0 }), f('Gods', 0, 0, { pos: 1 }), f('Godspell', 0, 0, { pos: 2 })];
  assert.deepEqual(titels(lijst, 'god'), ['Godzilla', 'Gods', 'Godspell']);
  assert.ok(bekendheid(f('x', 30000)) > bekendheid(f('y', 30)));
  assert.equal(bekendheid({}), 0, 'zonder gegevens: 0, geen NaN');
});

test('rangschik geeft een nieuwe lijst en laat de oude staan', () => {
  const lijst = [f('Seri & Harr', 3), f('Harry Potter', 28000)];
  const r = rangschik(lijst, 'harr');
  assert.notEqual(r, lijst); assert.equal(lijst[0].t, 'Seri & Harr');
});

test('apostrof, streepje of punt weggelaten: de bekende film staat toch bovenaan', () => {
  assert.deepEqual(titels([f('Oceans', 40, 3), f('Oceans of Fire', 60, 4), f("Ocean's Eleven", 12000, 60)], 'oceans'), ["Ocean's Eleven", 'Oceans', 'Oceans of Fire']);
  for (const [titel, q] of [['X-Men', 'xmen'], ['WALL·E', 'walle'], ['E.T.', 'et'], ["Schindler's List", 'schindlers list'], ['Spider-Man', 'spider man'], ['Spider‑Man'.replace('‑', '-'), 'spiderman']])
    assert.equal(overeenkomst(f(titel, 1), q), GEWICHT.precies, q);
  assert.equal(overeenkomst(f('The Ring', 1), 'ther'), GEWICHT.geen, 'spaties tellen wel');
});
