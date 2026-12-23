// 'Tik nogmaals om …' (core/actions.js): een snelle dubbeltik op 'Alles wissen' of een verwijderknop is geen ja.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zeker, vraagZeker, BEDENKTIJD } from '../src/core/actions.js';

test('de eerste tik vraagt het, een snelle tweede telt niet, en daarna wel', t => {
  let nu = 1000; t.mock.method(performance, 'now', () => nu); const d = {};
  assert.equal(zeker(d, 'confirm'), false); assert.equal(d.confirm, true, 'de vraag staat er');
  nu += 180; assert.equal(zeker(d, 'confirm'), false, 'dubbeltik');
  nu += BEDENKTIJD; assert.equal(zeker(d, 'confirm'), true);
});

test('een andere knop, of opnieuw gevraagd: weer van voren af aan', t => {
  let nu = 1000; t.mock.method(performance, 'now', () => nu); const c = {};
  zeker(c, 'confirm', 'log0'); nu += 5000;
  assert.equal(zeker(c, 'confirm', 'log1'), false, 'dit is een andere kijkbeurt');
  nu += 5000; c.confirm = null; assert.equal(zeker(c, 'confirm', 'log1'), false);
  vraagZeker(c, 'uit', 3); nu += 100; assert.equal(zeker(c, 'uit', 3), false); nu += BEDENKTIJD; assert.equal(zeker(c, 'uit', 3), true);
});
