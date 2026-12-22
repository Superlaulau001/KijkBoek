// Start: geen film staat er twee keer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kiesPopulair, hoeveel, voegToe, opDatum, RIJ } from '../src/features/start/kies.js';

test('populaire films: niet wat al bij Laatst gezien of Straks staat, en hooguit 11', () => {
  const items = Array.from({ length: 20 }, (_, i) => ({ id: i + 1 }));
  const r = kiesPopulair(items, [{ id: 2 }, { id: '4' }]);
  assert.deepEqual(r.map(x => x.id), [1, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  assert.deepEqual(kiesPopulair([], [{ id: 1 }]), []);
});

test('schuifrijen: vier keer aanvullen, daarna komt er niets meer bij', () => {
  assert.equal(RIJ.keer, 4);
  assert.deepEqual([0, 1, 4, 5, 99].map(k => hoeveel('cinema', k)), [15, 30, 75, 75, 75]);
  assert.equal(hoeveel('laatst'), 12);
});

test('een nieuwe pagina films: achteraan en zonder dubbele', () => {
  assert.deepEqual(voegToe([{ id: 1 }, { id: 2 }], [{ id: '2' }, { id: 3 }, { id: 3 }]).map(x => x.id), [1, 2, 3]);
});

test('binnenkort: nieuwe films op datum, wat al in beeld staat blijft staan', () => {
  const items = [{ id: 1, d: '2027-01-07' }, { id: 2, d: '2027-02-01' }, { id: 3, d: '2027-06-01' }, { id: 4, d: '2027-01-14' }];
  assert.deepEqual(opDatum(items, 2).map(x => x.id), [1, 2, 4, 3]);
  assert.deepEqual(opDatum(items, undefined).map(x => x.id), [1, 4, 2, 3]);
});
