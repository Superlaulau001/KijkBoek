// Edge Function ontdek-opruimen: plaatjes die nergens meer bij horen weghalen uit Storage, van Ontdek en van de bioscoopkaartjes. Met een nep-Supabase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruimOp } from '../supabase/functions/ontdek-opruimen/ruim.js';

/** paden, kaartjes: wat er op de twee lijsten staat. mis: wat er misgaat, bij een rpc of een bak: {naam: fout}. Een Error wordt gegooid. */
function nep({ paden = [], kaartjes = [], mis = {} } = {}) {
  const log = [], boos = [], lijst = { ontdek_weg_lijst: paden, kaartjes_weg_lijst: kaartjes };
  const geef = (naam, data) => { if (mis[naam] instanceof Error) throw mis[naam]; return mis[naam] ? { data: null, error: mis[naam] } : { data, error: null } };
  return { log, boos, admin: {
    rpc: async (naam, args) => { log.push([naam, args]); return geef(naam, lijst[naam] ? lijst[naam].map(pad => ({ pad })) : null) },
    storage: { from: bak => ({ remove: async p => { log.push(['weg', bak, p]); return geef(bak, []) } }) }
  } };
}
const post = body => new Request('https://x.example', { method: 'POST', body });
const namen = n => n.log.map(x => x[0]);
/** → [status, antwoord]; wat er in het logboek van de functie komt, staat daarna in n.boos. */
async function ruim(n, body = '{}') {
  const echt = console.error; console.error = (...x) => n.boos.push(x.join(' '));
  try { const r = await ruimOp(post(body), { admin: n.admin }); return [r.status, await r.json()] } finally { console.error = echt }
}
const ONTDEK = ['makers/a.webp', 'films/b.webp'], KAARTJES = ['11111111-0000/plaatje1.png'], STUK = { message: 'stuk' };

test('haalt weg wat op de lijst staat, en vinkt het daarna af', async () => {
  const n = nep({ paden: ONTDEK }), r = await ruimOp(post('{}'), { admin: n.admin, projectUrl: 'https://p.example' });
  assert.deepEqual(await r.json(), { ok: true, n: 2 });
  assert.deepEqual(n.log, [['zet_project_url', { url: 'https://p.example' }], ['ontdek_weg_lijst', undefined], ['weg', 'ontdek', ONTDEK],
    ['ontdek_weg_klaar', { paden: ONTDEK }], ['kaartjes_weg_lijst', undefined]]);
});
test('daarna de bioscoopkaartjes, uit hun eigen bak; daar valt niets af te vinken', async () => {
  const n = nep({ paden: ONTDEK, kaartjes: KAARTJES }); assert.deepEqual(await ruim(n), [200, { ok: true, n: 3 }]);
  assert.deepEqual(n.log.slice(-2), [['kaartjes_weg_lijst', undefined], ['weg', 'kaartjes', KAARTJES]]);
  const alleen = nep({ kaartjes: KAARTJES }); assert.deepEqual(await ruim(alleen), [200, { ok: true, n: 1 }]);
  assert.deepEqual(alleen.log, [['ontdek_weg_lijst', undefined], ['kaartjes_weg_lijst', undefined], ['weg', 'kaartjes', KAARTJES]]);
});
test('niets op de lijst: Storage blijft met rust; wat je meestuurt telt niet', async () => {
  const n = nep(); assert.deepEqual(await ruim(n, '{"paden":["makers/x.webp"],"kaartjes":["x/y.png"]}'), [200, { ok: true, n: 0 }]);
  assert.deepEqual(namen(n), ['ontdek_weg_lijst', 'kaartjes_weg_lijst']); assert.deepEqual(n.boos, []);
});
test('Storage mislukt: niet afvinken, dan gaat het de volgende keer mee', async () => {
  const n = nep({ paden: ['makers/a.webp'], mis: { ontdek: STUK } }); assert.deepEqual(await ruim(n), [502, { fout: 'storage', n: 0 }]);
  assert.ok(!namen(n).includes('ontdek_weg_klaar'));
});
test('gaat het bij de ene bak mis, dan gaat de andere gewoon door, en is het antwoord een fout', async () => {
  const kwijt = new Error('geen verbinding'), gevallen = [   // waar het misgaat, en dan de status, de fout en hoeveel er toch weg zijn
    ['ontdek_weg_lijst', STUK, 500, 'mislukt', 1], ['ontdek_weg_lijst', kwijt, 500, 'mislukt', 1], ['ontdek_weg_klaar', STUK, 500, 'mislukt', 1],
    ['ontdek', STUK, 502, 'storage', 1], ['ontdek', kwijt, 500, 'mislukt', 1],
    ['kaartjes_weg_lijst', STUK, 500, 'mislukt', 2], ['kaartjes', STUK, 502, 'storage', 2], ['kaartjes', kwijt, 500, 'mislukt', 2]];
  for (const [waar, stuk, status, fout, n] of gevallen) {
    const x = nep({ paden: ONTDEK, kaartjes: KAARTJES, mis: { [waar]: stuk } }), bak = waar.split('_')[0];
    assert.deepEqual(await ruim(x), [status, { fout, n }], waar);
    if (bak === 'ontdek') assert.deepEqual(x.log.at(-1), ['weg', 'kaartjes', KAARTJES], waar);
    else assert.deepEqual(x.log[2], ['ontdek_weg_klaar', { paden: ONTDEK }], waar);
    assert.equal(x.boos.length, 1, waar); assert.match(x.boos[0], new RegExp(bak), 'in het logboek staat welke bak het was');
    assert.doesNotMatch(x.boos[0], /webp|png|1111/, 'maar nooit een pad');
  }
});
test('gaat het bij allebei mis, dan telt de eerste fout, en staan ze allebei in het logboek', async () => {
  const n = nep({ paden: ONTDEK, kaartjes: KAARTJES, mis: { ontdek: STUK, kaartjes_weg_lijst: STUK } });
  assert.deepEqual(await ruim(n), [502, { fout: 'storage', n: 0 }]); assert.deepEqual(n.boos, ['Storage, ontdek: stuk', 'kaartjes_weg_lijst: stuk']);
});
test('alleen POST', async () => { const n = nep(); assert.equal((await ruimOp(new Request('https://x.example'), n)).status, 405); assert.equal(n.log.length, 0) });
