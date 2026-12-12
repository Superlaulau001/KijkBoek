// Tests voor de Letterboxd-import (lezen van CSV en samenvoegen tot films met kijkbeurten).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, collectFilms } from '../src/features/import/logic.js';
import { REVIEW_MAX } from '../src/core/store/servervorm.js';

test('parseCSV: aanhalingstekens, komma\'s en regeleinden in velden', () => {
  const rows = parseCSV('﻿Name,Year,Review\r\n"Heat, de film",1995,"Mooi\nen ""lang"""\r\nAlien,1979,\r\n');
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], { Name: 'Heat, de film', Year: '1995', Review: 'Mooi\nen "lang"' });
  assert.equal(rows[1].Name, 'Alien');
  assert.equal(rows[1].Review, '');
});

test('collectFilms: kijkbeurten uit diary, review erbij, huidig cijfer op de laatste kijkbeurt', () => {
  const files = {
    'diary.csv': 'Date,Name,Year,Rating,Rewatch,Watched Date\n2024-01-02,Alien,1979,3.5,,2024-01-01\n2024-06-02,Alien,1979,4,Yes,2024-06-01\n',
    'reviews.csv': 'Date,Name,Year,Rating,Review,Watched Date\n2024-06-02,Alien,1979,4,Eng!,2024-06-01\n',
    'ratings.csv': 'Date,Name,Year,Rating\n2024-07-01,Alien,1979,4.5\n2023-05-05,Heat,1995,5\n',
    'watched.csv': 'Date,Name,Year\n2023-05-05,Heat,1995\n',
    'watchlist.csv': 'Date,Name,Year\n2024-02-02,Dune,2021\n'
  };
  const list = collectFilms(files);
  const alien = list.find(x => x.name === 'Alien'), heat = list.find(x => x.name === 'Heat'), dune = list.find(x => x.name === 'Dune');
  assert.equal(alien.logs.length, 2);
  assert.deepEqual(alien.logs.map(l => [l.d, l.r, l.rev]), [['2024-01-01', 70, ''], ['2024-06-01', 90, 'Eng!']]);
  assert.deepEqual(heat.logs.map(l => [l.d, l.r]), [['2023-05-05', 100]]);   // niet in diary: één kijkbeurt op de datum uit Letterboxd
  assert.equal(dune.logs.length, 0);
  assert.ok(dune.wl > 0);
});

test('collectFilms: een lange review blijft heel; alleen boven de grens van de server wordt hij ingekort', () => {
  const lang = 'a'.repeat(3000), teLang = 'b'.repeat(REVIEW_MAX + 50);
  const csv = 'Date,Name,Year,Rating,Review,Watched Date\n2024-06-02,Alien,1979,4,' + lang + ',2024-06-01\n2024-06-03,Heat,1995,5,' + teLang + ',2024-06-02\n';
  const list = collectFilms({ 'reviews.csv': csv, 'watched.csv': 'Date,Name,Year\n2024-06-01,Alien,1979\n2024-06-02,Heat,1995\n' });
  assert.equal(list.find(x => x.name === 'Alien').logs[0].rev, lang, 'vroeger na 1.000 tekens afgeknipt');
  assert.equal(list.find(x => x.name === 'Heat').logs[0].rev.length, REVIEW_MAX);
});

test('collectFilms: zonder bruikbare bestanden → null', () => {
  assert.equal(collectFilms({ 'profile.csv': 'Username\nx\n' }), null);
});
