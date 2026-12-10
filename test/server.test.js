// Server-adapter (core/store/server.js) met een nep-client die opschrijft wat er gevraagd wordt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maakServer } from '../src/core/store/server.js';

function nepClient(antwoord = { data: [], error: null }) {
  const log = [];
  const bouwer = (tabel) => {
    const b = { tabel, stappen: [] };
    for (const m of ['select', 'or', 'gt', 'order', 'limit']) b[m] = (...a) => { b.stappen.push([m, ...a]); return m === 'limit' ? Promise.resolve(antwoord) : b };
    log.push(b); return b;
  };
  return { log, from: bouwer, rpc: async (naam, args) => { log.push({ rpc: naam, args }); return antwoord } };
}

test('stuur: via sync_<tabel> met de rijen; lege lijst = geen aanroep', async () => {
  const c = nepClient({ data: [{ id: 'x' }], error: null }), s = maakServer(c);
  assert.deepEqual(await s.stuur('films', [{ id: 'x' }]), [{ id: 'x' }]);
  assert.deepEqual(c.log[0], { rpc: 'sync_films', args: { rijen: [{ id: 'x' }] } });
  assert.deepEqual(await s.stuur('lijsten', []), []); assert.equal(c.log.length, 1);
  await assert.rejects(s.stuur('geheim', [{}]), /Onbekende tabel/);
});

test('haal: eerste keer alles, daarna na de cursor, daarna verder na (tijd, id)', async () => {
  const c = nepClient(), s = maakServer(c);
  await s.haal('kijkbeurten', { vanaf: null, naId: null, limiet: 1000 });
  assert.deepEqual(c.log[0].stappen, [['select', '*'], ['order', 'updated_at', { ascending: true }], ['order', 'id', { ascending: true }], ['limit', 1000]]);
  await s.haal('films', { vanaf: '2026-12-10T12:00:00.123456+00:00', naId: null, limiet: 1000 });
  assert.deepEqual(c.log[1].stappen[1], ['gt', 'updated_at', '2026-12-10T12:00:00.123456+00:00']);
  await s.haal('films', { vanaf: '2026-12-10T12:00:00.123456+00:00', naId: 'abc', limiet: 1000 });
  assert.deepEqual(c.log[2].stappen[1], ['or', 'updated_at.gt."2026-12-10T12:00:00.123456+00:00",and(updated_at.eq."2026-12-10T12:00:00.123456+00:00",id.gt."abc")']);
});

test('fout van de server: Error met code, zodat de sync het later opnieuw probeert', async () => {
  const s = maakServer(nepClient({ data: null, error: { message: 'JWT expired', code: 'PGRST301', status: 401 } }));
  await assert.rejects(s.haal('films', { limiet: 10 }), e => e.status === 401 && /Ophalen van films: JWT expired/.test(e.message));
  await assert.rejects(s.stuur('films', [{}]), /Versturen naar films/);
});
