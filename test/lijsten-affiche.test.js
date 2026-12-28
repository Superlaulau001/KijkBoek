// Het affiche van de lijst van een vriend: kleur, beeld en hoe groot de naam past (features/lijsten/affiche-logic.js), en de posters op het plaatje dat je deelt (rooster.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const A = await import('../src/features/lijsten/affiche-logic.js'), { rooster } = await import('../src/features/lijsten/rooster.js');

test('kleur: die volgt alleen uit het id van de lijst, en de eerste blijft vrij', () => {
  const ids = Array.from({ length: 400 }, () => crypto.randomUUID()), k = ids.map(A.kleurUitId); assert.deepEqual([...new Set(k)].sort(), [2, 3, 4, 5, 6, 7, 8]); assert.deepEqual(ids.map(A.kleurUitId), k);
});

const films = [5, 4, 3, 2, 1], weet = o => id => (id in o ? o[id] : 'laadt');
test('beeld: het brede beeld van de film die er het langst op staat', () => {
  assert.deepEqual(A.beeldVan(films, weet({ 1: { p: '/p1' }, 2: { b: '/b2', p: '/p2' }, 3: { b: '/b3' }, 4: null, 5: { b: '/b5' } })), { breed: { id: 2, b: '/b2' } });
});
test('beeld: zonder breed beeld een waaier van hooguit drie affiches, en zolang het laadt nog niets', () => {
  const p = id => ({ p: '/p' + id });
  assert.deepEqual(A.beeldVan(films, p).waaier.map(x => x.id), [1, 2, 3]);
  assert.deepEqual(A.beeldVan([5, 4], id => (id === 4 ? null : p(id))), { waaier: [{ id: 5, p: '/p5' }] });
  assert.deepEqual(A.beeldVan(films, () => null), {}); assert.deepEqual(A.beeldVan([], p), {}); assert.deepEqual(A.beeldVan(films, weet({ 1: { p: '/p1' } })), { laadt: true });
});

test('delen: hoe minder films, hoe groter de posters, en nooit buiten het vak', () => {
  const op = (n, hoog = 1300) => rooster(n, 920, hoog, 20), k = n => op(n).kolommen;
  assert.deepEqual([1, 2, 4, 6, 9, 10, 12, 16].map(k), [1, 2, 2, 3, 3, 4, 4, 4]); assert.deepEqual([op(0).hoog, op(12).max, op(140).max], [0, 12, 12]);
  for (const hoog of [700, 1000, 1300, 1450]) for (let n = 1; n <= 40; n++) { const r = op(n, hoog); assert.ok(r.kolommen * r.breed + (r.kolommen - 1) * 20 <= 920.01 && r.hoog <= hoog + .01 && r.max >= Math.min(n, 4), `${n} in ${hoog}: ${JSON.stringify(r)}`) }
});

test('naam: hoe breder het affiche, hoe groter de naam', () => {
  const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8'), rem = naam => +new RegExp(`--tekst-${naam}: ([\\d.]+)rem`).exec(css)[1];
  for (const soort of ['affiche', 'kop', 'breed']) for (const naam of ['Kijklijst', 'Voor op een regenachtige zondag', 'WWWWWWWWWW', 'Met dieren', 'X'.repeat(60), 'Films die ik met mijn oma heb gekeken toen het de hele week goot', '日本の映画をたくさん見る', '🎃🎃🎃🎃🎃🎃', '']) {
    const m = A.naamMaten(naam, soort); assert.equal(m.length, A.SOORT[soort].vanaf.length); assert.ok(m.every(x => x), naam);
    m.forEach((x, i) => { if (i) assert.ok(rem(x) >= rem(m[i - 1]), `${naam}: ${m}`) });
  }
  assert.deepEqual(A.SOORT.affiche.vanaf.map((v, i) => [v, A.naamMaten('Kijklijst')[i]]).find(([v]) => v === 10.3)[1], '3xl', 'op een gewone telefoon staat je kijklijst er groot op');
  assert.match(A.naamStijl('Met dieren'), /^--naam-0:var\(--tekst-[\da-z]+\);--naam-1:/);
});
test('naam: een woord dat ergens nooit past mag daar worden afgebroken, en verder breekt er niets af', () => {
  const op = (naam, soort) => [...A.naamStijl(naam, soort).matchAll(/--streep-(\d+):auto/g)].map(m => +m[1]);
  for (const soort of ['affiche', 'kop', 'breed']) for (const naam of ['Kijklijst', 'Voor als het regent', 'Films waarbij je het beste iets warms over je heen trekt']) assert.deepEqual(op(naam, soort), [], `${naam} (${soort})`);
  const lang = op('Samenzweringstheorieën'); assert.ok(lang.includes(4) && !lang.includes(8), 'naast elkaar op een telefoon wel, groot op een laptop niet: ' + lang); assert.deepEqual(lang, lang.map((x, i) => i), 'smaller past nooit beter');
  assert.deepEqual(op('Samenzweringstheorieën', 'breed'), [0, 1], 'over de hele breedte van een telefoon past het, op een kaart van een tablet niet');
});
test('naam: tussen de films in Activiteiten nooit groter dan op de lijst zelf', () => {
  const maat = ['sm', 'base', 'xl', 'kop', '2xl', '3xl', '4xl'];
  for (const naam of ['Koud', 'Dieren die de baas zijn', 'Films waarbij je het beste iets warms over je heen trekt', 'Samenzweringstheorieën']) {
    const kop = A.naamMaten(naam, 'kop'); A.naamMaten(naam, 'breed').forEach((m, i) => assert.ok(maat.indexOf(m) <= maat.indexOf(kop[i]), `${naam}: ${m} ${kop[i]}`));
  }
  assert.equal(A.naamMaten('Koud', 'breed')[3], '4xl'); assert.equal(A.naamMaten('Dieren die de baas zijn', 'breed')[3], '3xl');
});
test('naam: de breedtes in de opmaak zijn dezelfde als waar de maat voor is uitgerekend', () => {
  for (const [soort, bestand] of [['affiche', 'affiche.css'], ['kop', 'affiche-pagina.css']]) {
    const css = readFileSync(new URL('../src/features/lijsten/' + bestand, import.meta.url), 'utf8');
    const regels = [...css.matchAll(new RegExp(`@container ${soort} \\(min-width: ([\\d.]+)rem\\) \\{[^}]*--naam-(\\d+)[^}]*--streep-\\2\\)`, 'g'))].map(m => [+m[1], +m[2]]);
    assert.deepEqual(regels, A.SOORT[soort].vanaf.map((v, i) => [v, i]).slice(1), soort);
  }
});
test('regels: woorden breken alleen op een spatie', () => {
  assert.equal(A.regels([1, 1, 1], 3.5), 1); assert.equal(A.regels([1, 1, 1], 3), 2); assert.equal(A.regels([2, 2], 2), 2); assert.equal(A.regels([3], 2), Infinity);
});
