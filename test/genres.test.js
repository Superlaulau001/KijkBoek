// Genres: TMDB geeft ze bij een film altijd in het Engels; de app toont ze in de taal van de app. En wat vrienden schreven staat gemaskeerd op het filmscherm.
import './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { addTexts } = await import('../src/core/i18n/index.js'), { setSetting } = await import('../src/core/settings.js');
const { genreNaam } = await import('../src/features/zoeken/filters.js');
const lees = p => JSON.parse(readFileSync(new URL('../src/features/' + p, import.meta.url)));
for (const taal of ['nl', 'en']) addTexts(taal, lees(`zoeken/${taal}.json`), 'zoeken');

test('genres van TMDB staan in de taal van de app; een onbekend genre blijft zoals het is', () => {
  setSetting('taal', 'nl');
  const namen = Object.values(lees('zoeken/nl.json').genre);
  for (const en of Object.keys(lees('start/nl.json').soort)) assert.ok(namen.includes(genreNaam(en)), en);
  assert.deepEqual(['Science Fiction', 'War', 'TV Movie'].map(genreNaam), ['Sciencefiction', 'Oorlog', 'TV Movie']);
  setSetting('taal', 'en'); assert.equal(genreNaam('Science Fiction'), 'Science fiction'); setSetting('taal', 'nl');
});
