// Het affiche van een lijst: kleur, beeld en hoe groot de naam past (features/lijsten/affiche-logic.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const A = await import('../src/features/lijsten/affiche-logic.js');
const L = (id, x = {}) => ({ id, ...x }), rij = (n, x) => Array.from({ length: n }, (_, i) => L(crypto.randomUUID(), x?.(i)));

test('kleur: een lijst zonder keuze houdt zijn kleur, en lijsten naast of onder elkaar verschillen', () => {
  for (let keer = 0; keer < 200; keer++) {
    const ls = rij(12), k = A.kleurenVan(ls), op = ls.map(l => k.get(l.id));
    assert.ok(op.every(x => x >= 2 && x <= A.KLEUREN), 'de kleur van je kijklijst blijft vrij');
    op.forEach((x, i) => { assert.notEqual(x, op[i + 1]); if (i + 2 < op.length) assert.notEqual(x, op[i + 2]) });
    const erbij = A.kleurenVan([L(crypto.randomUUID()), ...ls]); assert.deepEqual(ls.map(l => erbij.get(l.id)), op, 'een nieuwe lijst erbij verandert niets aan de andere');
  }
});
test('kleur: wat je zelf koos blijft staan, en iets vreemds telt niet', () => {
  const ls = [L('a', { kleur: 3 }), L('b', { kleur: 3 }), L('c', { kleur: 1 }), L('d', { kleur: 9 }), L('e', { kleur: '4' })], k = A.kleurenVan(ls);
  assert.deepEqual(['a', 'b', 'c'].map(x => k.get(x)), [3, 3, 1]); for (const x of ['d', 'e']) assert.ok(k.get(x) >= 2 && k.get(x) <= 8);
});
test('kleur: die van de lijst van een vriend volgt alleen uit het id, en is nooit die van je kijklijst', () => {
  const ids = rij(400).map(l => l.id), k = ids.map(A.kleurUitId); assert.deepEqual([...new Set(k)].sort(), [2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(ids.map(id => A.kleurenVan([L(id)]).get(id)), k, 'een lijst van jou zonder buren krijgt dezelfde');
});
test('kleur: een nieuwe lijst krijgt een andere kleur dan je kijklijst en je twee nieuwste', () => {
  assert.equal(A.kleurErna([]), 2);
  for (let een = 1; een <= 8; een++) for (let twee = 1; twee <= 8; twee++) {
    const k = A.kleurErna([L('a', { kleur: een }), L('b', { kleur: twee })]); assert.ok(![1, een, twee].includes(k) && k >= 2 && k <= 8, `${een} ${twee} → ${k}`);
  }
});

const films = [{ id: 5, at: 50 }, { id: 4, at: 40 }, { id: 3, at: 30 }, { id: 2, at: 20 }, { id: 1, at: 10 }];
const weet = o => id => (id in o ? o[id] : 'laadt');
test('beeld: het brede beeld van de film die er het langst op staat, of dat van je eigen keuze', () => {
  const m = { 1: { p: '/p1' }, 2: { b: '/b2', p: '/p2' }, 3: { b: '/b3' }, 4: null, 5: { b: '/b5' } };
  assert.deepEqual(A.beeldVan(films, null, weet(m)), { breed: { id: 2, b: '/b2' } });
  assert.deepEqual(A.beeldVan(films, 5, weet(m)), { breed: { id: 5, b: '/b5' } });
  assert.deepEqual(A.beeldVan(films, 9, weet(m)), { breed: { id: 2, b: '/b2' } }, 'je keuze staat niet meer in de lijst');
  assert.deepEqual(A.beeldVan(films, 1, weet(m)), { breed: { id: 2, b: '/b2' } }, 'je keuze heeft geen breed beeld meer');
  const al = ids => new Set(ids.map(String)), van = (ids, keuze) => A.beeldVan(films, keuze, weet(m), al(ids)).breed.id;
  assert.equal(van([2]), 3, 'staat dat beeld al op een andere lijst, dan het volgende'); assert.equal(van([2, 3, 5]), 2, 'staan ze er allemaal al op, dan toch dat van de eerste'); assert.equal(van([5], 5), 5, 'wat je zelf koos gaat voor');
});
test('beeld: zonder breed beeld een waaier van hooguit drie affiches, en zolang het laadt nog niets', () => {
  const p = id => ({ p: '/p' + id });
  assert.deepEqual(A.beeldVan(films, null, p).waaier.map(x => x.id), [1, 2, 3]);
  assert.deepEqual(A.beeldVan(films.slice(0, 2), null, id => (id === 4 ? null : p(id))), { waaier: [{ id: 5, p: '/p5' }] });
  assert.deepEqual(A.beeldVan(films, null, () => null), {}); assert.deepEqual(A.beeldVan([], null, p), {});
  assert.deepEqual(A.beeldVan(films, null, weet({ 1: { p: '/p1' } })), { laadt: true }); assert.deepEqual(A.beeldVan(films, 4, weet({ 1: { b: '/b' } })), { laadt: true });
});
test('ander beeld: om de beurt langs de films met een breed beeld', () => {
  const m = weet({ 1: { b: 1 }, 2: { p: 1 }, 3: { b: 1 }, 4: null, 5: { b: 1 } });
  assert.deepEqual([1, 3, 5].map(id => A.anderBeeld(films, id, m)), [3, 5, 1]); assert.equal(A.anderBeeld(films, null, m), 1);
  assert.equal(A.anderBeeld(films.slice(3), 1, m), null, 'er is er maar één');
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
