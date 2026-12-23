// Knoppen bij een persoon: blokkeren vanuit 'Melden' (Apple wil dat dit werkt), en een dubbeltik die niets dubbel doet. De echte vensters en
// knoppen, met een nep-toestel en het voorbeeld als bron.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mem } from './hulp/browser.js';
import { flags } from '../src/flags.js';
Object.assign(flags, { accounts: false, vrienden: false, vriendenDemo: true, melden: true });
const { dispatch, eenKeer, BEDENKTIJD } = await import('../src/core/actions.js');
const { show, topS, closeSheet } = await import('../src/core/sheets.js');
await import('../src/features/melden/index.js');
await import('../src/features/vrienden/samen-actions.js');
const { bron } = await import('../src/features/vrienden/bron.js');
const wacht = (ms = 5) => new Promise(r => setTimeout(r, ms));

test('melden → deze persoon blokkeren: de vraag staat klaar, en ja blokkeert hem echt', async t => {
  let nu = 5000; t.mock.method(performance, 'now', () => nu); mem.clear();
  const p = bron().vrienden().lijst[0]; assert.ok(p, 'het voorbeeld heeft vrienden');
  show({ k: 'melden', soort: 'profiel', doel: p.id, wie: p.id, klaar: true });
  dispatch('meldBlokkeer'); assert.deepEqual([topS().k, topS().naam, topS().bevestig], ['persoonMenu', p.id, 'blokkeren']);
  nu += 100; dispatch('persoonBlokkeer'); await wacht(); assert.ok(bron().vrienden().lijst.some(x => x.id === p.id), 'een dubbeltik is geen ja');
  nu += BEDENKTIJD; dispatch('persoonBlokkeer'); await wacht();
  assert.ok(!bron().vrienden().lijst.some(x => x.id === p.id), 'geblokkeerd'); closeSheet();
});

test('eenKeer: loopt het nog, dan doet een tweede tik niets; daarna weer wel, ook na een fout', async () => {
  let n = 0; const doe = () => eenKeer('x', async () => { n++; await wacht(); return n });
  assert.deepEqual(await Promise.all([doe(), doe()]), [1, undefined]); assert.equal(await doe(), 2);
  await assert.rejects(eenKeer('y', async () => { throw new Error('mis') })); assert.equal(await eenKeer('y', () => 'weer'), 'weer');
});
