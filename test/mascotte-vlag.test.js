// Het maatje aan en uit met één vlag (flags.mascotte). Hij staat voor nu uit, maar zijn code blijft: die moet blijven werken.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flags } from '../src/flags.js';
import { mascotte } from '../src/ui/mascotte.js';

const met = (aan, fn) => { const was = flags.mascotte; flags.mascotte = aan; try { fn() } finally { flags.mascotte = was } };

test('maatje uit: mascotte() geeft niets, dus geen poppetje, geen lege plek en geen maatje in een melding', () => met(false, () => {
  assert.equal(mascotte(), '');
  assert.equal(mascotte({ staat: 'slapen', maat: 96, klasse: 'vmaatje' }), '');
  assert.equal(mascotte({ actie: 'juich', eenKeer: 'vlag-uit' }), '');
}));

test('maatje weer aan: hetzelfde poppetje als eerst, ook als hij eerst uit stond', () => met(true, () => {
  const h = mascotte({ staat: 'slapen', maat: 96, actie: 'juich', eenKeer: 'vlag-uit' });
  assert.match(h, /^<div class="mascotte" data-mascotte="slapen" data-mascotte-actie="juich" style="width:96px;height:96px"><\/div>$/);
}));
