// Zoeken in het nieuwe ontwerp: het geraakte stuk van een titel, makers bij het zoeken, en de kleurvakken.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markeer } from '../src/features/zoeken/markeer.js';
import { makersVan, nogPassend } from '../src/features/zoeken/makers.js';
import { kiesPosters, kleuren } from '../src/features/zoeken/tegels.js';

const r = s => `<span class="raak">${s}</span>`;

test('markeren: accenten, leestekens en hoofdletters tellen niet mee, de tekst blijft heel', () => {
  assert.equal(markeer('Amélie', 'ame'), `${r('Amé')}lie`);
  assert.equal(markeer('Ame\u0301lie', 'ame'), `${r('Ame\u0301')}lie`, 'los accent hoort erbij');
  assert.equal(markeer('Maanpost', 'an'), `Ma${r('an')}post`);
  assert.equal(markeer('Banaan Anders', 'an'), `Banaan ${r('An')}ders`, 'liefst het begin van een woord');
  assert.equal(markeer('Spider-Man: Ver', 'spider man'), `${r('Spider-Man')}: Ver`);
  assert.equal(markeer('Spider-Man: Ver', 'spiderman'), `${r('Spider-Man')}: Ver`, 'streepje weggelaten');
  assert.equal(markeer("Ocean's Eleven", 'oceans el'), `${r('Ocean&#39;s El')}even`, 'apostrof weggelaten');
  assert.equal(markeer("Ocean's Eleven", 'eleven oceans'), `${r('Ocean&#39;s')} ${r('Eleven')}`);
});

test('markeren: onveilige tekens onschadelijk, en niets als het er niet in staat', () => {
  assert.equal(markeer('Seri & Harr', 'harr'), `Seri &amp; ${r('Harr')}`);
  assert.equal(markeer('Seri & Harr', 'seri & harr'), r('Seri &amp; Harr'));
  assert.equal(markeer('<b>Post</b>', 'post'), `&lt;b&gt;${r('Post')}&lt;/b&gt;`);
  assert.equal(markeer('Anatomie & val', 'dune'), 'Anatomie &amp; val');
  assert.equal(markeer('Post', ''), 'Post'); assert.equal(markeer('Post', '&'), 'Post'); assert.equal(markeer(undefined, 'x'), '');
  assert.equal(markeer('De lange donderdag', 'donderdag lange'), `De ${r('lange')} ${r('donderdag')}`, 'woorden in een andere volgorde');
  assert.equal(markeer('千と千尋', '千尋'), `千と${r('千尋')}`);
});

test('makers: hooguit drie regisseurs of acteurs met een bekende film', () => {
  const film = (title, vote_count = 900) => ({ title, vote_count }), p = (id, name, dep, ...known_for) => ({ id, name, known_for_department: dep, known_for });
  const lijst = [p(1, 'Mira Post', 'Directing', film('Maanpost'), film('Dubbel zes'), film('Derde')), p(2, 'Mira Licht', 'Camera', film('Maanpost')), p(3, 'Mira Nul', 'Acting', film('Onbekend', 3)),
    p(4, 'Mirá Bos', 'Acting', { name: 'Een serie', vote_count: 900 }, film('Theepauze')), p(5, 'Ander Mens', 'Acting', film('Maanpost')), p(6, 'Mira Vier', 'Acting', film('A')), p(7, 'Mira Vijf', 'Acting', film('B'))];
  const m = makersVan(lijst, 'mira');
  assert.deepEqual(m.map(x => x.id), [1, 4, 6]); assert.deepEqual(m[0].films, ['Maanpost', 'Dubbel zes']); assert.equal(m[0].soort, 'regie'); assert.deepEqual(m[1].films, ['Theepauze']);
  assert.deepEqual(makersVan(undefined, 'mira'), []); assert.deepEqual(makersVan(lijst, ''), []);
  assert.deepEqual(nogPassend(m, 'mira po').map(x => x.id), [1]); assert.deepEqual(nogPassend(m, '!!!'), [], 'alleen leestekens: niet de vorige makers');
  const brien = [p(8, "Mira O'Brien-Post", 'Acting', film('Maanpost'))];
  for (const q of ['mira obrien', "mira o'brien", 'obrienpost', 'post']) assert.equal(makersVan(brien, q).length, 1, q);
});

test('kleurvakken: per vak de eerste poster die nog nergens staat, en wat er al stond blijft', () => {
  assert.deepEqual(kiesPosters([['a', 'b'], ['a', 'c'], [null, 'a', 'c', 'd'], [], undefined, ['a']]), ['a', 'c', 'd', '', '', '']);
  assert.deepEqual(kiesPosters([['a'], ['b', 'a', 'x']], ['', 'a']), ['', 'a'], 'a staat al op vak twee');
  assert.deepEqual(kiesPosters([['q'], ['r']], ['a']), ['a', 'r']);
});

test('kleurvakken: een feestdag vooraan, en de kleur die erop lijkt doet niet mee', () => {
  assert.deepEqual(kleuren(''), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(kleuren('kerst'), ['kerst', 1, 3, 4, 5, 6, 7, 8]);
  for (const f of ['kerst', 'halloween', 'oudnieuw', 'pasen', 'valentijn']) assert.equal(new Set(kleuren(f)).size, 8, f);
});
