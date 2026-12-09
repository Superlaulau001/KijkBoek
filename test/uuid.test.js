// crypto.randomUUID aanvullen buiten een veilige context (iPhone via http://…local).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { uuidV4, vulRandomUUID } from '../src/core/uuid.js';
import { isUuid } from '../src/core/store/records.js';

test('uuidV4 geeft geldige, unieke versie-4-uuids', () => {
  const ids = new Set(Array.from({ length: 500 }, () => uuidV4()));
  assert.equal(ids.size, 500);
  for (const id of ids) {
    assert.ok(isUuid(id), id);
    assert.equal(id[14], '4');
    assert.ok('89ab'.includes(id[19]), id);
  }
});

test('vulRandomUUID vult alleen aan als randomUUID ontbreekt', () => {
  const zonder = { getRandomValues: a => webcrypto.getRandomValues(a) };   // zoals crypto op http://…local
  vulRandomUUID(zonder);
  assert.ok(isUuid(zonder.randomUUID()));

  const eigen = () => 'eigen';
  const met = { getRandomValues: zonder.getRandomValues, randomUUID: eigen };
  vulRandomUUID(met);
  assert.equal(met.randomUUID, eigen);
});
