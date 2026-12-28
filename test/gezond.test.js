// Edge Function gezond: wat de uptime-dienst te zien krijgt. Met een nep-Supabase.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maakGezond, ONTHOUD_MS, UITLEG } from '../supabase/functions/gezond/gezond.js';

function nep(antwoord) {
  const n = { vragen: [], tijd: 1000, antwoord }, geef = async wat => { n.vragen.push(wat); if (n.antwoord instanceof Error) throw n.antwoord; return n.antwoord };
  const fn = maakGezond({ admin: { rpc: geef, from: t => ({ select: () => ({ limit: () => geef(t) }) }) }, nu: () => n.tijd, teLaat: 20 });
  n.haal = async (pad = '', method = 'GET') => { const echt = console.error; console.error = () => {}; try { const r = await fn(new Request('https://x.example/functions/v1/gezond' + pad, { method })); return [r.status, method === 'GET' ? await r.json() : await r.text()] } finally { console.error = echt } };
  return n;
}

test('alles goed: twee keer 200, ook als de dienst alleen de kop vraagt', async () => {
  const n = nep({ data: [], error: null }); assert.deepEqual([await n.haal(), await n.haal('/alles')], [[200, { goed: true }], [200, { goed: true }]]);
  assert.deepEqual(await n.haal('/alles', 'HEAD'), [200, '']); assert.deepEqual(n.vragen, ['app_vlaggen', 'gezond']); assert.equal((await n.haal('', 'POST'))[0], 405);
});
test('bijna vol: het tweede adres zegt wat er is, het eerste blijft goed', async () => {
  const n = nep({ data: ['vol', 'backup'], error: null }); assert.deepEqual(await n.haal('/alles'), [503, { goed: false, wat: [UITLEG.vol, UITLEG.backup] }]); assert.equal((await n.haal())[0], 200); assert.equal((await n.haal('/alles', 'HEAD'))[0], 503);
});
test('de database geeft een fout, valt weg of antwoordt niet: 503 op beide, zonder te vertellen wat er precies misging', async () => {
  for (const a of [{ data: null, error: { message: 'geheim detail' } }, new Error('weg'), new Promise(() => {})]) for (const pad of ['', '/alles']) assert.deepEqual(await nep(a).haal(pad), [503, { goed: false, wat: ['De database antwoordt niet.'] }]);
});
test('vaak vragen kost de database niets: een minuut onthouden, ook als er veel tegelijk komen', async () => {
  const n = nep({ data: [], error: null }); await Promise.all(Array.from({ length: 50 }, () => n.haal('/alles'))); assert.equal(n.vragen.length, 1);
  n.antwoord = { data: ['mail'], error: null }; n.tijd += ONTHOUD_MS - 1; assert.equal((await n.haal('/alles'))[0], 200); n.tijd += 1; assert.equal((await n.haal('/alles'))[0], 503);
});
test('elk woord van de database heeft uitleg', () => {
  const sql = readFileSync('supabase/migrations/20261228170000_gezond.sql', 'utf8'), woorden = [...sql.matchAll(/uit \|\| '(\w+)'::text/g)].map(m => m[1]); assert.deepEqual(woorden.sort(), Object.keys(UITLEG).sort());
});
