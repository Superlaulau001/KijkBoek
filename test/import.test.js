// Tests voor de Letterboxd-import (lezen van CSV en samenvoegen tot films met kijkbeurten).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, collectFilms, readFiles, zonderOpmaak } from '../src/features/import/logic.js';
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

test('een bestand dat door Excel ging: puntkomma\'s, komma\'s in cijfers en datums als 1-3-2024', () => {
  const [a, b] = collectFilms({ 'diary.csv': 'Date;Name;Year;Rating;Watched Date\n2-3-2024;Alien, de film;1979;4,5;1-3-2024\n3-3-2024;Heat;1995;4;kapot\n' });
  assert.deepEqual([a.name, a.logs.map(l => [l.d, l.r])], ['Alien, de film', [['2024-03-01', 90]]]);
  assert.deepEqual(b.logs.map(l => [l.d, l.r]), [['2024-03-03', 80]], 'de kijkdatum is niet te lezen: dan de dag van invoeren');
  const [c] = collectFilms({ 'watched.csv': 'Date\tName\tYear\n3/14/2024\tDune\t2021\n' }); assert.deepEqual(c.logs.map(l => l.d), [''], 'onbekende dag, maar de film gaat niet verloren');
});

// Excel op Windows bewaart een gewone CSV niet als UTF-8: 'Amélie' werd 'Am\uFFFDlie', en kwam als eigen film in je lijst (keuring 29 december 2026, nummer 41)
const W1252 = { '€': 0x80, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '–': 0x96, '…': 0x85 }, windows = s => Uint8Array.from([...s].map(c => W1252[c] ?? c.charCodeAt(0)));
test('een bestand dat Excel op Windows bewaarde: accenten en krullende aanhalingstekens komen goed over', async () => {
  const dagboek = 'Date;Name;Year;Rating;Watched Date\r\n2-3-2024;Amélie;2001;4,5;1-3-2024\r\n', reviews = 'Date;Name;Year;Rating;Review;Watched Date\r\n2-3-2024;Amélie;2001;4,5;Eén van de “mooiste”… écht, ’t kost € 5;1-3-2024\r\n';
  const lees = async van => collectFilms(await readFiles([new File([van(dagboek)], 'diary.csv'), new File([van(reviews)], 'reviews.csv')])).map(x => [x.name, x.logs[0].rev]);
  const goed = [['Amélie', 'Eén van de “mooiste”… écht, ’t kost € 5']]; assert.deepEqual(await lees(windows), goed); assert.deepEqual(await lees(s => new TextEncoder().encode(s)), goed); assert.deepEqual(await lees(s => new TextEncoder().encode('\uFEFF' + s)), goed);
});
test('één kapot teken in een gewoon bestand: alleen dat teken, de andere accenten blijven goed', async () => {
  const b = new TextEncoder().encode('Date,Name,Year\n2024-01-01,Amélie,2001\n2024-01-01,Così,1999\n2024-01-01,X#Y,1998\n'); b[b.indexOf(35)] = 0xE9;
  assert.deepEqual(collectFilms(await readFiles([new File([b], 'watched.csv')])).map(x => x.name), ['Amélie', 'Così', 'X\uFFFDY']);
});

test('opmaak uit een Letterboxd-review: weg, en regeleinden blijven', () => {
  assert.equal(zonderOpmaak('Beter dan <i>Aliens</i>.<br /><br>Tom &amp; Jerry <3 <a href="https://x.nl">hier</a>&#39;s'), "Beter dan Aliens.\n\nTom & Jerry <3 hier's");
  assert.equal(zonderOpmaak('5 < 6 en a > b, <onbekend> blijft'), '5 < 6 en a > b, <onbekend> blijft'); assert.equal(zonderOpmaak(undefined), '');
});

test('twee reviews bij dezelfde film: geen van beide raakt weg, in welke volgorde ze ook in het bestand staan', () => {
  const dagboek = 'Date,Name,Year,Rating,Watched Date\n2024-01-06,Film,2020,4,2024-01-05\n', kop = 'Date,Name,Year,Rating,Review,Watched Date\n';
  const los = '2024-03-10,Film,2020,3,Zonder datum,\n', met = '2024-01-06,Film,2020,4,Met datum,2024-01-05\n', van = f => collectFilms(f)[0].logs.map(l => [l.d, l.r, l.rev]);
  const goed = [['2024-01-05', 80, 'Met datum'], ['2024-03-10', 60, 'Zonder datum']];
  assert.deepEqual(van({ 'diary.csv': dagboek, 'reviews.csv': kop + met + los }), goed);
  assert.deepEqual(van({ 'diary.csv': dagboek, 'reviews.csv': kop + los + met }), goed, 'vroeger kwamen er dan twee kijkbeurten op 5 januari');
  // twee keer zonder datum, en alleen als gezien aangevinkt
  assert.deepEqual(van({ 'watched.csv': 'Date,Name,Year\n2023-03-10,Film,2020\n', 'reviews.csv': kop + '2023-03-10,Film,2020,3,Review een,\n2024-01-06,Film,2020,4,Review twee,\n' }),
    [['2023-03-10', 60, 'Review een'], ['2024-01-06', 80, 'Review twee']]);
});

test('een review zonder kijkdatum hoort bij de laatste kijkbeurt van vóór je hem schreef', () => {
  const dagboek = 'Date,Name,Year,Rating,Watched Date\n2020-01-02,Film,2019,4,2020-01-01\n2024-05-06,Film,2019,5,2024-05-05\n', kop = 'Date,Name,Year,Rating,Review,Watched Date\n';
  const van = reviews => collectFilms({ 'diary.csv': dagboek, 'reviews.csv': kop + reviews })[0].logs.map(l => [l.d, l.rev]);
  assert.deepEqual(van('2024-06-01,Film,2019,5,Na de tweede keer,\n'), [['2020-01-01', ''], ['2024-05-05', 'Na de tweede keer']]);
  assert.deepEqual(van('2020-02-01,Film,2019,4,Na de eerste keer,\n'), [['2020-01-01', 'Na de eerste keer'], ['2024-05-05', '']]);
  assert.deepEqual(van('2024-05-06,Film,2019,5,Met datum,2024-05-05\n2024-06-01,Film,2019,5,Nog een,\n'), [['2020-01-01', 'Nog een'], ['2024-05-05', 'Met datum']], 'waar nog niets bij staat');
  assert.deepEqual(van('2019-12-01,Film,2019,4,Voor de eerste keer,\n'), [['2020-01-01', ''], ['2024-05-05', ''], ['2019-12-01', 'Voor de eerste keer']], 'toen had je hem dus al gezien');
});

test('titels met alleen leestekens zijn verschillende films', () => {
  assert.deepEqual(collectFilms({ 'watched.csv': 'Date,Name,Year\n2024-01-01,...,2005\n2024-01-02,!!!,2005\n' }).map(x => x.name), ['...', '!!!']);
});

test('readFiles: de tweede download van een bestand telt ook (diary 2.csv, diary (1).csv)', async () => {
  const f = (name, inhoud) => new File([inhoud], name, { type: 'text/csv' });
  assert.deepEqual(Object.keys(await readFiles([f('diary 2.csv', 'a'), f('Ratings (1).csv', 'b'), f('watched-3.csv', 'c'), f('reviews.csv', 'd'), f('foto.png', '')])), ['diary.csv', 'ratings.csv', 'watched.csv', 'reviews.csv']);
});

test('collectFilms: zonder bruikbare bestanden → null', () => {
  assert.equal(collectFilms({ 'profile.csv': 'Username\nx\n' }), null);
  assert.equal(collectFilms({ 'diary.csv': 'iets heel anders\nregel\n' }), null, 'wel rijen, geen films');
});
