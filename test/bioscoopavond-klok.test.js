// De klok van een bioscoopavond: wanneer gaat de zaal open, wanneer begint de film, en waar is hij als je later binnenkomt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FILM, GORDIJN, OPEN, STROOK, aftelTijd, avond, minuten, volgendBegin } from '../src/features/bioscoopavond/klok.js';
import { TESTFILM } from '../src/features/bioscoopavond/testfilm.js';

const om = (u, m, s = 0) => Date.UTC(2026, 11, 24, u, m, s), begin = om(20, 30), duur = 734;
const op = (...tijd) => avond({ nu: om(...tijd), begin, duur });

test('de zaal gaat precies een kwartier van tevoren open', () => {
  assert.equal(OPEN, 15 * 60);
  assert.equal(op(20, 14, 59).fase, 'dicht'); assert.equal(op(20, 15).fase, 'open'); assert.equal(op(20, 29, 59).fase, 'open');
  assert.equal(op(20, 15).tot, 900); assert.equal(op(20, 29, 30).tot, 30);
});

test('na de begintijd: licht, aftelstrook, gordijn, film. En na de film is het klaar', () => {
  assert.ok(0 < STROOK && STROOK < GORDIJN && GORDIJN < FILM && FILM < 10, 'binnen tien seconden begint de film');
  assert.equal(op(20, 30).fase, 'film'); assert.equal(op(20, 30).film, -FILM); assert.equal(op(20, 30).tot, 0);
  assert.equal(op(20, 42, 22).fase, 'film'); assert.equal(op(20, 42, 23).fase, 'na');
});

test('kom je later, dan is de film waar hij hoort te zijn', () => {
  const { film, sinds } = op(20, 34, 8.7); assert.equal(sinds, 248); assert.ok(Math.abs(film - (248 - FILM)) < 1e-9);
});

test('de proeffilm: elk heel en half uur, en kom je tijdens de film, dan is het nog die voorstelling', () => {
  for (const [nu, moet, wat] of [
    [om(20, 13), om(20, 30), 'na de film van 20.00'], [om(20, 5), om(20, 0), 'de film van 20.00 loopt nog'], [om(20, 29, 59), om(20, 30), 'vlak ervoor'],
    [om(20, 30), om(20, 30), 'precies op tijd'], [om(23, 45), om(24, 0), 'om middernacht']
  ]) assert.equal(volgendBegin(nu, duur), moet, wat);
});

test('de tijd op het gordijn en in een zin', () => {
  assert.equal(aftelTijd(900), '15:00'); assert.equal(aftelTijd(872), '14:32'); assert.equal(aftelTijd(59.2), '1:00'); assert.equal(aftelTijd(4.1), '0:05'); assert.equal(aftelTijd(0), '0:00');
  assert.equal(minuten(900), 15); assert.equal(minuten(100), 2); assert.equal(minuten(20), 1); assert.equal(minuten(0), 1);
});

test('de lengte van de proeffilm klopt met wat er op de pagina staat', () => {
  assert.equal(minuten(TESTFILM.duur), TESTFILM.minuten);
});
