// Start: geen film staat er twee keer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kiesPopulair } from '../src/features/start/kies.js';

test('populaire films: niet wat al bij Laatst gezien of Straks staat, en hooguit 8', () => {
  const items = Array.from({ length: 20 }, (_, i) => ({ id: i + 1 }));
  const r = kiesPopulair(items, [{ id: 2 }, { id: '4' }]);
  assert.deepEqual(r.map(x => x.id), [1, 3, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(kiesPopulair([], [{ id: 1 }]), []);
});
