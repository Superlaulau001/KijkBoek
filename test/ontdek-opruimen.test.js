// Edge Function ontdek-opruimen: plaatjes die nergens meer bij horen weghalen uit Storage. Met een nep-Supabase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruimOp } from '../supabase/functions/ontdek-opruimen/ruim.js';

function nep({ paden = [], storageFout = null } = {}) {
  const log = [];
  return { log, admin: {
    rpc: async (naam, args) => { log.push([naam, args]); return naam === 'ontdek_weg_lijst' ? { data: paden.map(pad => ({ pad })), error: null } : { data: null, error: null } },
    storage: { from: bak => ({ remove: async p => { log.push(['weg', bak, p]); return { error: storageFout } } }) }
  } };
}
const post = body => new Request('https://x.example', { method: 'POST', body });
const namen = n => n.log.map(x => x[0]);

test('haalt weg wat op de lijst staat, en vinkt het daarna af', async () => {
  const n = nep({ paden: ['makers/a.webp', 'films/b.webp'] }), r = await ruimOp(post('{}'), { admin: n.admin, projectUrl: 'https://p.example' });
  assert.deepEqual(await r.json(), { ok: true, n: 2 });
  assert.deepEqual(n.log, [['zet_project_url', { url: 'https://p.example' }], ['ontdek_weg_lijst', undefined], ['weg', 'ontdek', ['makers/a.webp', 'films/b.webp']], ['ontdek_weg_klaar', { paden: ['makers/a.webp', 'films/b.webp'] }]]);
});
test('niets op de lijst: Storage blijft met rust; wat je meestuurt telt niet', async () => {
  const n = nep(); assert.equal((await (await ruimOp(post('{"paden":["makers/x.webp"]}'), n)).json()).n, 0); assert.deepEqual(namen(n), ['ontdek_weg_lijst']);
});
test('Storage mislukt: niet afvinken, dan gaat het de volgende keer mee', async () => {
  const n = nep({ paden: ['makers/a.webp'], storageFout: { message: 'stuk' } }); assert.equal((await ruimOp(post('{}'), n)).status, 502); assert.ok(!namen(n).includes('ontdek_weg_klaar'));
});
test('alleen POST', async () => { const n = nep(); assert.equal((await ruimOp(new Request('https://x.example'), n)).status, 405); assert.equal(n.log.length, 0) });
