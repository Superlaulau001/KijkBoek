// Edge Function account-verwijderen (supabase/functions/account-verwijderen/verwijder.js) met een nep-admin-client.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verwijderAccount } from '../supabase/functions/account-verwijderen/verwijder.js';

function nepAdmin({ gebruiker = { id: 'acc-1' }, getFout = null, delFout = null } = {}) {
  const log = [];
  return {
    log,
    auth: {
      getUser: async token => { log.push(['getUser', token]); return getFout ? { data: { user: null }, error: getFout } : { data: { user: gebruiker }, error: null } },
      admin: { deleteUser: async id => { log.push(['deleteUser', id]); return { data: {}, error: delFout } } }
    }
  };
}
const verzoek = (methode = 'POST', kop = 'Bearer token-van-a', body) =>
  new Request('https://x.supabase.co/functions/v1/account-verwijderen', { method: methode, headers: kop ? { Authorization: kop } : {}, body });

test('met een geldige sessie: precies dat account wordt verwijderd', async () => {
  const admin = nepAdmin(), r = await verwijderAccount(verzoek(), { admin });
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true });
  assert.deepEqual(admin.log, [['getUser', 'token-van-a'], ['deleteUser', 'acc-1']]);
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), '*');
});

test('een id in het verzoek telt niet: alleen het account uit de sessie', async () => {
  const admin = nepAdmin(), r = await verwijderAccount(verzoek('POST', 'Bearer token-van-a', JSON.stringify({ user_id: 'acc-2' })), { admin });
  assert.equal(r.status, 200); assert.deepEqual(admin.log[1], ['deleteUser', 'acc-1']);
});

test('zonder of met een ongeldige sessie: 401 en niets verwijderd', async () => {
  for (const kop of [null, 'token-zonder-bearer', 'Bearer ']) {
    const admin = nepAdmin(), r = await verwijderAccount(verzoek('POST', kop), { admin });
    assert.equal(r.status, 401, String(kop)); assert.equal(admin.log.length, 0);
  }
  const admin = nepAdmin({ getFout: { message: 'invalid JWT' } }), r = await verwijderAccount(verzoek(), { admin });
  assert.equal(r.status, 401); assert.ok(!admin.log.some(([w]) => w === 'deleteUser'));
});

test('het account is al weg (het antwoord van de vorige keer kwam niet aan): gelukt', async () => {
  const weg = { code: 'user_not_found', status: 403, message: 'User from sub claim in JWT does not exist' };
  const admin = nepAdmin({ getFout: weg }), r = await verwijderAccount(verzoek(), { admin }); assert.equal(r.status, 200); assert.ok(!admin.log.some(([w]) => w === 'deleteUser'));
  assert.equal((await verwijderAccount(verzoek(), { admin: nepAdmin({ delFout: { ...weg, status: 404 } }) })).status, 200, 'net door een ander toestel verwijderd');
});

test('Supabase Auth heeft een storing: 503, niet "niet ingelogd"', async () => {
  for (const status of [0, 429, 500, 503]) {
    const admin = nepAdmin({ getFout: { message: 'even niet', status } }), r = await verwijderAccount(verzoek(), { admin });
    assert.equal(r.status, 503, String(status)); assert.ok(!admin.log.some(([w]) => w === 'deleteUser'));
  }
});

test('OPTIONS (CORS-vooraf) en andere methodes', async () => {
  const admin = nepAdmin();
  const o = await verwijderAccount(verzoek('OPTIONS', null), { admin });
  assert.equal(o.status, 200); assert.match(o.headers.get('Access-Control-Allow-Headers'), /authorization/);
  assert.equal((await verwijderAccount(verzoek('GET'), { admin })).status, 405);
  assert.equal(admin.log.length, 0);
});

test('verwijderen mislukt bij Supabase: 500, zodat de app het niet als gelukt behandelt', async () => {
  const fout = console.error; console.error = () => {};
  try {
    const r = await verwijderAccount(verzoek(), { admin: nepAdmin({ delFout: { message: 'database' } }) });
    assert.equal(r.status, 500); assert.deepEqual(await r.json(), { fout: 'mislukt' });
  } finally { console.error = fout }
});
