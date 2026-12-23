// Reviews uit meerdere bronnen: eerst jouw eigen (uit je kijkbeurten), dan andere gebruikers, daarna TMDB.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BRONNEN, eigenReviews, samenvoegen, zonderOpmaak } from '../src/features/film/reviewbronnen.js';

test('vaste volgorde van de bronnen: app-gebruikers eerst, TMDB als laatste', () => {
  assert.deepEqual(BRONNEN, ['eigen', 'gebruikers', 'tmdb']);
});

test('eigenReviews: alleen kijkbeurten met tekst, nieuwste eerst, tekst bijgeknipt', () => {
  const d = { logs: [
    { d: '2025-01-02', r: 80, rev: 'Mooi.' },
    { d: '2026-03-01', r: 60, rev: '  Tweede keer minder.  ' },
    { d: '2026-05-01', r: 90 },
    { d: '2026-06-01', r: 90, rev: '   ' },
    { d: '', rev: 'Zonder datum' },
  ] };
  assert.deepEqual(eigenReviews(d), [
    { bron: 'eigen', r: 60, d: '2026-03-01', c: 'Tweede keer minder.' },
    { bron: 'eigen', r: 80, d: '2025-01-02', c: 'Mooi.' },
    { bron: 'eigen', r: null, d: '', c: 'Zonder datum' },
  ]);
});

test('eigenReviews: geen record of geen kijkbeurten geeft een lege lijst', () => {
  assert.deepEqual(eigenReviews(null), []);
  assert.deepEqual(eigenReviews({}), []);
  assert.deepEqual(eigenReviews({ logs: [null, { rev: 42 }] }), []);
});

test('samenvoegen: eigen vóór TMDB, ook als de volgorde in het object anders is', () => {
  const lijst = samenvoegen({ tmdb: [{ a: 'Iemand', c: 'Goed' }], eigen: [{ c: 'Ik' }] });
  assert.deepEqual(lijst.map(r => r.bron), ['eigen', 'tmdb']);
  assert.equal(lijst[1].a, 'Iemand');
});

test('samenvoegen: gebruikers (fase 2) komen tussen eigen en TMDB, onbekende bronnen achteraan', () => {
  const lijst = samenvoegen({ anders: [{ c: 'x' }], tmdb: [{ c: 't' }], gebruikers: [{ c: 'g' }], eigen: [{ c: 'e' }] });
  assert.deepEqual(lijst.map(r => r.bron), ['eigen', 'gebruikers', 'tmdb', 'anders']);
});

test('samenvoegen: lege of ontbrekende bronnen', () => {
  assert.deepEqual(samenvoegen({}), []);
  assert.deepEqual(samenvoegen(null), []);
  assert.deepEqual(samenvoegen({ eigen: [], tmdb: [{ c: 't' }] }).map(r => r.bron), ['tmdb']);
});

test('reviews van TMDB: opmaaktekens weg, gewone sterretjes en streepjes blijven', () => {
  const proef = [
    ['_**Finding enlightenment…**_', 'Finding enlightenment…'], ['Dit is **heel** goed.', 'Dit is heel goed.'], ['Een *mooie* film, echt *waar*!', 'Een mooie film, echt waar!'], ['***alles***', 'alles'],
    ['**vet met *schuin* erin**', 'vet met schuin erin'], ['Cijfer: 56/100', 'Cijfer: 56/100'], ['5 * 3 * 2 = 30', '5 * 3 * 2 = 30'], ['naam_met_streepjes en a*b*c', 'naam_met_streepjes en a*b*c'],
    ['https://voorbeeld.test/een_twee_drie', 'https://voorbeeld.test/een_twee_drie'], ['****', '****'], ['## Kop\ntekst', 'Kop\ntekst'], ['> citaat', 'citaat'], ['*** drie sterren', '*** drie sterren'], ['F**k dit', 'F**k dit'], ['F**k en sh**', 'F**k en sh**'], ['**** van de *****', '**** van de *****'] ];
  for (const [van, naar] of proef) assert.equal(zonderOpmaak(van), naar, van);
  const begin = performance.now(); zonderOpmaak('Een *woord* en _nog een_ **stuk** tekst. '.repeat(2000)); assert.ok(performance.now() - begin < 1000, 'ook bij een heel lange review vlot');
});
