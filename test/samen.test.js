// Samen: jouw films naast die van een vriend, de twee cirkels, en de regels van een gesprek.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { samenVan, cirkels, opLijn } from '../src/features/vrienden/samen-logic.js';
import { regels, streepBij, gelezenBij, roepnaam } from '../src/features/chat/gesprek-logic.js';
import { filmsVan } from '../src/features/vrienden/demo/samen.js';

const f = (id, r) => ({ id, r }), rond = x => Math.round(x * 10) / 10;

test('verdeling, botsen, eens, samen kijken en aanraden', () => {
  const s = samenVan([f(1, 100), f(2, 30), f(3, 90), f(4, 78), f(5, 60), f(6, null)], [f(1, 62), f(2, 68), f(3, 88), f(4, 76), f(5, 80), f(6, 90), f(7, 92), f(8, 80), f(9, 78)], { mijn: [10, 11, 7], ander: [11, 7, 10] });
  assert.deepEqual([s.jij, s.allebei, s.ander], [0, 6, 3]);
  assert.deepEqual(s.botsen.map(x => x.id), [1, 2], 'grootste verschil eerst, bij gelijk het hoogste cijfer');
  assert.deepEqual(s.eens, [{ id: 3, jij: 90, ander: 88 }, { id: 4, jij: 78, ander: 76 }]);
  assert.deepEqual(s.kijken, [10, 11], 'niet wat de ander al zag'); assert.deepEqual(s.raadt, [f(7, 92), f(8, 80)]);
});
test('precies 1 ster verschil botst, 0,2 is het eens, en een privé kijklijst geeft niets', () => {
  const s = samenVan([f(1, 80), f(2, 80), f(3, 80)], [f(1, 60), f(2, 76), f(3, 74)], { mijn: [9], ander: null });
  assert.deepEqual([s.botsen.length, s.eens.length, s.kijken.length], [1, 1, 0]); assert.equal(s.eens[0].id, 2);
  assert.deepEqual([opLijn(10), rond(opLijn(62)), opLijn(100)], [0, 57.8, 100]);
});
test('cirkels: precies de maten van het ontwerp', () => {
  const c = cirkels({ jij: 160, allebei: 52, ander: 82 });
  assert.deepEqual([c.a.r, c.b.r, c.a.x, c.b.x, c.lens.x, c.lens.y1, c.lens.y2].map(rond), [129.3, 102.8, 141.3, 275.2, 231.2, 40.6, 226.4]);
  assert.equal(c.hoog, 267); assert.deepEqual([c.delen.jij.x, c.delen.allebei.x, c.delen.ander.x].map(rond), [92.2, 221.5, 324.3]);
  assert.ok(c.delen.jij.binnen && c.delen.allebei.binnen && c.delen.ander.binnen);
});
test('cirkels: niets gemeen raakt net, één in de andere, gelijk, en nul films', () => {
  const los = cirkels({ jij: 40, allebei: 0, ander: 40 }); assert.equal(rond(los.b.x - los.a.x), rond(los.a.r + los.b.r)); assert.equal(los.lens, null); assert.equal(los.delen.allebei.binnen, false);
  const erin = cirkels({ jij: 300, allebei: 12, ander: 0 }); assert.equal(erin.lens, 'b'); assert.ok(erin.b.x + erin.b.r <= erin.a.x + erin.a.r + .01); assert.equal(erin.delen.ander.binnen, false); assert.equal(rond(erin.a.r), 134);
  assert.equal(erin.delen.allebei.binnen, false, 'te smal: het getal staat eronder');
  const om = cirkels({ jij: 0, allebei: 12, ander: 300 }); assert.equal(om.lens, 'a'); assert.ok(om.a.x - om.a.r >= om.b.x - om.b.r - .01);
  assert.equal(rond(cirkels({ jij: 0, allebei: 9, ander: 0 }).a.x), 195);
  assert.equal(cirkels({ jij: 0, allebei: 0, ander: 9 }), null); assert.equal(cirkels({ jij: 9, allebei: 0, ander: 0 }), null);
});
test('cirkels: altijd binnen de tekening', () => {
  for (const [jij, allebei, ander] of [[1, 1, 1], [5000, 3, 2], [2, 3, 5000], [800, 799, 1], [1, 0, 900]]) {
    const c = cirkels({ jij, allebei, ander });
    for (const o of [c.a, c.b]) assert.ok(o.x - o.r >= 11.9 && o.x + o.r <= 378.1 && o.r <= 134.01, JSON.stringify([jij, allebei, ander, o]));
  }
});

const jij = { id: 'jij', jij: true }, sara = { id: 's' }, t0 = new Date(2026, 11, 22, 12).getTime(), min = 6e4;
const b = (id, van, moment, status = 'ok') => ({ id, nr: id, van, moment, status });
test('reeksen: zelfde persoon binnen vijf minuten, en niet over een dag of een streep heen', () => {
  const l = [b(0, sara, t0 - 864e5), b(1, sara, t0), b(2, sara, t0 + 5 * min), b(3, sara, t0 + 11 * min), b(4, jij, t0 + 12 * min), b(5, sara, t0 + 13 * min), b(6, sara, t0 + 14 * min)];
  const r = regels(l, streepBij(l, 5, 6));
  assert.deepEqual(r.map(x => (x.soort === 'bericht' ? x.b.id + (x.eerste ? 'e' : '') + (x.laatste ? 'l' : '') : x.soort)), ['dag', '0el', 'dag', '1e', '2l', '3el', '4el', '5el', 'nieuw', '6el']);
});
test('de streep: boven het eerste bericht van een ander na waar je was, en wat daarna nog binnenkomt telt niet mee', () => {
  const l = [b(1, sara, t0), b(2, jij, t0 + 1), b(3, sara, t0 + 2), b(4, sara, t0 + 3), b(5, sara, t0 + 4), { ...b(6, jij, t0 + 5), nr: null }];
  assert.deepEqual(streepBij(l, 1, 4), { id: 3, n: 2 }, 'die van jezelf telt niet'); assert.deepEqual(streepBij(l, 0, 5), { id: 1, n: 4 }); assert.equal(streepBij(l, 5, 5), null, 'alles gelezen'); assert.equal(streepBij([], 0, 0), null);
  l[2].verwijderd = true; assert.deepEqual(streepBij(l, 1, 5), { id: 4, n: 2 }, 'een verwijderd bericht is niets nieuws'); l[3].verborgen = l[4].verborgen = true; assert.equal(streepBij(l, 1, 5), null);
});
test('de streep komt pas als het eerste nieuwe bericht er staat: is er meer dan er geladen is, dan niet halverwege', () => {
  const l = [b(7, sara, t0), b(9, sara, t0 + 1), b(12, sara, t0 + 2)];   // de nummers lopen over alle gesprekken: er zitten gaten in
  assert.equal(streepBij(l, 4, 12, true), undefined, 'tussen 4 en 7 kan nog iets staan'); assert.deepEqual(streepBij(l, 4, 12, false), { id: 7, n: 3 }); assert.deepEqual(streepBij(l, 7, 12, true), { id: 9, n: 2 }); assert.equal(streepBij([], 4, 12, true), undefined);
});
test('gelezen: onder jouw laatste gelezen bericht, niet als er al antwoord kwam', () => {
  const l = [b(1, sara, t0), b(2, jij, t0 + 1), b(3, jij, t0 + 9)];
  assert.equal(gelezenBij(l, t0 + 5), 2); assert.equal(gelezenBij(l, t0 + 20), 3); assert.equal(gelezenBij(l, 0), null);
  assert.equal(gelezenBij([...l, b(4, sara, t0 + 10)], t0 + 20), null);
});
test('voorbeeldfilms: elke keer hetzelfde, geldige cijfers, en wat vaststaat gaat voor', () => {
  const docs = Array.from({ length: 200 }, (_, i) => ({ id: i + 1, rating: 10 + (i % 46) * 2, logs: i < 150 ? [{}] : [], watch: i >= 150 })), doen = [{ soort: 'gezien', filmId: 1, r: 88, moment: 5, citaat: 'x' }, { soort: 'wilZien', filmId: 2 }];
  const een = filmsVan('demo-milan', docs, [900, 901, 902], doen, t0);
  assert.deepEqual(een, filmsVan('demo-milan', docs, [900, 901, 902], doen, t0));
  assert.ok(een.ander.every(x => x.r >= 10 && x.r <= 100 && x.r % 2 === 0)); assert.equal(een.ander.find(x => x.id === 1).r, 88);
  assert.ok(een.kijklijst.includes(2) && !een.ander.some(x => x.id === 2)); assert.ok(een.ander.length > 30 && een.ander.length < 100);
});

test('hoe je iemand kort noemt: zijn eerste woord, behalve als dat in zijn eentje niets zegt', () => {
  const kort = { 'Wouter de Vries-Haverkamp van Dam': 'Wouter', Evi: 'Evi', ' Jip  Smit ': 'Jip', 'De Filmkijker': 'De Filmkijker', 'The Dude abides': 'The Dude', 'van der Berg': 'van der Berg', 'J. Jansen': 'J. Jansen', 'A. de Vries': 'A. de Vries', 'Mr. Orange': 'Mr. Orange', '🎬 Tom Bakker': '🎬 Tom', De: 'De', '🎬 🍿': '🎬 🍿', '7 Samurai': '7 Samurai', '李 明': '李 明', '@milan': '@milan' };
  for (const [naam, moet] of Object.entries(kort)) assert.equal(roepnaam(naam), moet, naam);
});
