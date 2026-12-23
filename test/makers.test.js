// Je favoriete makers op een nieuw toestel: de server bewaart alleen nummers, dus naam en foto komen van TMDB. Alle makers, in groepjes, en
// zonder door te blijven vragen als TMDB er even niet is. Via de server met een nep-fetch; de mensen zijn verzonnen.
import { mem } from './hulp/browser.js';
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
const { flags } = await import('../src/flags.js'); flags.accounts = true; flags.tmdbServer = true;
mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok-1' } } }) } });
let stuk = 0, vragen = [];
globalThis.fetch = async (url, opt = {}) => {
  const { verzoeken } = JSON.parse(opt.body); vragen.push(verzoeken.map(v => v.pad));
  if (stuk > 0) { stuk--; return new Response('{}', { status: 503 }) }
  return new Response(JSON.stringify({ antwoorden: verzoeken.map(v => { const id = +v.pad.split('/')[2]; return { status: 200, at: Date.now(), data: { id, name: 'Maker ' + id, profile_path: `/${id}.jpg` } } }) }), { status: 200 });
};
const { store } = await import('../src/core/store/index.js');
const { ververMakers, likes, likeToggle, photoOf } = await import('../src/features/persoon/logic.js');
const zet = n => store.prefs.set('mensen', Array.from({ length: n }, (_, i) => ({ id: i + 1, name: '', ph: '', at: i })));

before(() => store.init());
beforeEach(() => { stuk = 0; vragen = [] });

test('45 makers zonder naam: allemaal, in drie aanroepen', async () => {
  await zet(45); await ververMakers();
  assert.equal(likes().filter(p => p.name === 'Maker ' + p.id && p.ph).length, 45); assert.equal(vragen.length, 3); assert.equal(vragen.flat().length, 45);
  vragen = []; await ververMakers(); assert.equal(vragen.length, 0, 'daarna is alles vers');
});

test('storing: één poging, en niets kwijt', async () => {
  await zet(45); stuk = 99; await ververMakers();
  assert.ok(vragen.length <= 2, `niet blijven vragen (${vragen.length})`); assert.equal(likes().length, 45);
});

test('hartje uit en weer aan: de foto blijft', async () => {
  await zet(1); await ververMakers(); const desc = { id: 1, name: 'Maker 1', ph: photoOf(1) }; assert.equal(desc.ph, '/1.jpg');
  assert.equal(likeToggle(desc), false); assert.equal(likeToggle(desc), true); assert.equal(likes()[0].ph, '/1.jpg');
});
