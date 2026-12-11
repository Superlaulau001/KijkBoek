// Kaartjesknop (features/film/kaartjes.js): alleen als de film nu draait, in een regio met een site; link naar Filmladder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slug, kaartjesVoor } from '../src/features/film/kaartjes.js';

test('slug zoals Filmladder: kleine letters, streepjes, geen accenten', () => {
  assert.equal(slug('Dune: Part Three'), 'dune-part-three');
  assert.equal(slug('The Lord of the Rings: The War of the Rohirrim'), 'the-lord-of-the-rings-the-war-of-the-rohirrim');
  assert.equal(slug('Amélie'), 'amelie');
  assert.equal(slug('  Fast & Furious  '), 'fast-and-furious');
});

const lijst = { r: 'NL', ids: [1, 2] };
test('alleen een link als de film in de lijst van nu staat, voor dezelfde regio', () => {
  assert.equal(kaartjesVoor({ id: 1, t: 'Dune: Part Three', y: '2026' }, lijst, 'NL'), 'https://www.filmladder.nl/film/dune-part-three-2026');
  assert.equal(kaartjesVoor({ id: 3, t: 'Iets', y: '2026' }, lijst, 'NL'), null);      // draait niet
  assert.equal(kaartjesVoor({ id: 1, t: 'Dune', y: '2026' }, lijst, 'US'), null);      // geen site voor de VS
  assert.equal(kaartjesVoor({ id: 1, t: 'Dune', y: '2026' }, { r: 'US', ids: [1] }, 'NL'), null);   // lijst van andere regio
  assert.equal(kaartjesVoor({ id: 1, t: 'Dune', y: '' }, lijst, 'NL'), null);          // geen jaar: geen goede link
  assert.equal(kaartjesVoor({ id: 1, t: 'Dune', y: '2026' }, null, 'NL'), null);       // nog niets opgehaald
});
