// Server-adapter (core/store/server.js) met een nep-client die opschrijft wat er gevraagd wordt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maakServer } from '../src/core/store/server.js';

function nepClient(antwoord = { data: [], error: null }) {
  const log = [];
  const bouwer = (tabel) => {
    const b = { tabel, stappen: [] };
    for (const m of ['select', 'or', 'gt', 'gte', 'order', 'limit', 'maybeSingle']) b[m] = (...a) => { b.stappen.push([m, ...a]); return m === 'limit' || m === 'maybeSingle' ? Promise.resolve(antwoord) : b };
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

test('stuur met gewist: dat staat alleen in de eerste rij, en de rijen zelf veranderen niet', async () => {
  const c = nepClient(), s = maakServer(c), rijen = [{ id: 'x' }, { id: 'y' }];
  await s.stuur('films', rijen, { gewist: '2026-12-10T19:00:00+00:00' }); assert.deepEqual(c.log[0].args, { rijen: [{ id: 'x', na_wissen: '2026-12-10T19:00:00+00:00' }, { id: 'y' }] });
  await s.stuur('films', rijen, { gewist: '' }); assert.equal(c.log[1].args.rijen[0].na_wissen, '', 'nog nooit gewist: dat zegt hij er ook bij');
  assert.deepEqual(rijen, [{ id: 'x' }, { id: 'y' }]);
});

test('ontvangstbewijs: toestel en bon alleen in de eerste rij; opvragen, en een server die het nog niet kent', async () => {
  const c = nepClient(), s = maakServer(c); await s.stuur('films', [{ id: 'x' }, { id: 'y' }], { gewist: '', toestel: 't1', bon: 'b1' });
  assert.deepEqual(c.log[0].args.rijen, [{ id: 'x', na_wissen: '', toestel: 't1', bon: 'b1' }, { id: 'y' }]);
  const met = antwoord => maakServer(nepClient(antwoord)).laatsteBon('t1');
  assert.equal(await met({ data: 'b1', error: null }), 'b1'); assert.equal(await met({ data: null, error: null }), '');
  assert.equal(await met({ data: null, error: { code: 'PGRST202', message: 'geen functie' } }), null); await assert.rejects(met({ data: null, error: { code: '57014', message: 'te traag' } }));
});

test('haal: eerste keer alles, daarna na de cursor, daarna verder na (tijd, id)', async () => {
  const c = nepClient(), s = maakServer(c);
  await s.haal('kijkbeurten', { vanaf: null, naId: null, limiet: 1000 });
  assert.deepEqual(c.log[0].stappen, [['select', '*'], ['order', 'updated_at', { ascending: true }], ['order', 'id', { ascending: true }], ['limit', 1000]]);
  await s.haal('films', { vanaf: '2026-12-10T12:00:00.123456+00:00', naId: null, limiet: 1000 });
  assert.deepEqual(c.log[1].stappen[1], ['gt', 'updated_at', '2026-12-10T12:00:00.123456+00:00']);
  await s.haal('films', { vanaf: '2026-12-10T12:00:00.123456+00:00', naId: 'abc', limiet: 1000 });
  // gte (zelfde betekenis als de or) zodat de database de index vanaf de cursor leest
  assert.deepEqual(c.log[2].stappen[1], ['gte', 'updated_at', '2026-12-10T12:00:00.123456+00:00']);
  assert.deepEqual(c.log[2].stappen[2], ['or', 'updated_at.gt."2026-12-10T12:00:00.123456+00:00",and(updated_at.eq."2026-12-10T12:00:00.123456+00:00",id.gt."abc")']);
});

test('fout van de server: Error met code, zodat de sync het later opnieuw probeert', async () => {
  const s = maakServer(nepClient({ data: null, error: { message: 'JWT expired', code: 'PGRST301', status: 401 } }));
  await assert.rejects(s.haal('films', { limiet: 10 }), e => e.status === 401 && /Ophalen van films: JWT expired/.test(e.message));
  await assert.rejects(s.stuur('films', [{}]), /Versturen naar films/);
});

test('stand: gewist_op uit account_stand (of null); wisAlles via de rpc wis_alles', async () => {
  const c = nepClient({ data: { gewist_op: '2026-12-10T19:00:00+00:00' }, error: null }), s = maakServer(c);
  assert.equal(await s.stand(), '2026-12-10T19:00:00+00:00');
  assert.equal(c.log[0].tabel, 'account_stand'); assert.deepEqual(c.log[0].stappen, [['select', 'gewist_op'], ['maybeSingle']]);
  assert.equal(await maakServer(nepClient({ data: null, error: null })).stand(), null, 'nog nooit gewist');
  const w = nepClient({ data: '2026-12-10T19:00:01+00:00', error: null });
  assert.equal(await maakServer(w).wisAlles(), '2026-12-10T19:00:01+00:00');
  assert.deepEqual(w.log[0], { rpc: 'wis_alles', args: undefined });
  await assert.rejects(maakServer(nepClient({ data: null, error: { message: 'Niet ingelogd', code: '42501' } })).wisAlles(), e => e.code === '42501');
});

test('overzicht: één vraag; kent de server hem nog niet, dan vraagt hij het deze keer niet nog eens', async () => {
  const o = { gewist: null, teruggezet: null, laatste: { films: '2026-12-10T12:00:00+00:00' } }; assert.deepEqual(await maakServer(nepClient({ data: o, error: null })).overzicht(), o);
  const c = nepClient({ data: null, error: { code: 'PGRST202', message: 'geen functie' } }), s = maakServer(c); assert.equal(await s.overzicht(), null); assert.equal(await s.overzicht(), null); assert.equal(c.log.length, 1);
  await assert.rejects(maakServer(nepClient({ data: null, error: { code: '57014', message: 'te traag' } })).overzicht(), /Ophalen van de stand/);
});
