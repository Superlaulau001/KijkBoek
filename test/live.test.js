// De live verbinding voor chat (core/gedeeld/live.js): altijd hooguit één kanaal, ook bij twee starts vlak na elkaar; sluit de server het
// kanaal, dan proberen we het zelf opnieuw; en een ander account krijgt zijn eigen kanaal. Geen netwerk: een nep-client die zich gedraagt
// als supabase-js (channel() geeft een bestaand kanaal met dezelfde naam terug, na CLOSED gebeurt er niets meer vanzelf).
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mem } from './hulp/browser.js';
import { flags } from '../src/flags.js';
import { zetClientVoorTest } from '../src/core/auth/supabase.js';
import { zetLiveAan, zetLiveUit, controleerLive, leesSein, liveStand, LIVE } from '../src/core/gedeeld/live.js';

flags.accounts = flags.vrienden = flags.chat = true;
const wacht = (ms = 5) => new Promise(r => setTimeout(r, ms));
let kanalen, ooit, seinen, verbonden, storing, traag;
const nep = {
  auth: { onAuthStateChange: () => ({ data: {} }) },
  realtime: { setAuth: () => wacht(traag) },
  channel(naam) {
    const al = kanalen.find(k => k.naam === naam); if (al) return al;
    const k = { naam, luisteraars: [], on(soort, f, fn) { k.luisteraars.push(fn); return k }, subscribe(fn) { k.stand = fn; ooit.push(naam); setTimeout(() => fn('SUBSCRIBED')); return k } };
    kanalen.push(k); return k;
  },
  removeChannel: async k => { await wacht(traag); kanalen = kanalen.filter(x => x !== k); return 'ok' }
};
zetClientVoorTest(nep);
const aan = () => zetLiveAan({ opSein: s => seinen.push(s.volgnr), opVerbonden: s => { verbonden++; storing = s } });
const stuur = v => kanalen.forEach(k => k.luisteraars.forEach(f => f({ event: 'bericht', payload: { g: 'g1', v } })));
beforeEach(async () => { await zetLiveUit(); kanalen = []; ooit = []; seinen = []; verbonden = 0; traag = 1; mem.set('kb-account', JSON.stringify({ id: 'acc-a' })); LIVE.opnieuwMs = 10; LIVE.maxMs = 40 });

test('twee starts vlak na elkaar (terug in de app en SIGNED_IN): één kanaal, en elk seintje één keer', async () => {
  traag = 8; aan(); controleerLive(); await controleerLive(); await wacht();
  assert.equal(kanalen.length, 1); assert.deepEqual(ooit, ['gebruiker:acc-a']); assert.equal(verbonden, 1); assert.equal(storing, false); assert.equal(liveStand(), 'verbonden');
  stuur(7); assert.deepEqual(seinen, [7]);
});

test('heel snel weg en terug: het kanaal staat daarna weer open', async () => {
  traag = 8; await aan(); await wacht();
  const uit = zetLiveUit(), weer = aan(); await uit; await weer; await wacht();
  assert.equal(liveStand(), 'verbonden'); assert.equal(kanalen.length, 1); stuur(3); assert.deepEqual(seinen, [3]);
});

test('sluit de server het kanaal, dan zelf opnieuw, en steeds minder vaak als het mis blijft gaan', async () => {
  const echt = nep.channel, keren = [], dicht = [];
  // de server weigert vier keer en laat ons dan weer toe
  nep.channel = naam => {
    const c = echt(naam), sub = c.subscribe;
    c.subscribe = fn => { keren.push(performance.now()); if (keren.length > 4) return sub(fn); setTimeout(() => { kanalen = []; dicht.push(performance.now()); fn('CLOSED') }); return c };
    return c;
  };
  await aan(); for (let i = 0; i < 400 && liveStand() !== 'verbonden'; i++) await wacht();
  nep.channel = echt; assert.equal(liveStand(), 'verbonden'); assert.equal(keren.length, 5); assert.equal(verbonden, 1); assert.equal(storing, true, 'live viel weg: dan komt iedereen tegelijk terug');
  const pauzes = dicht.map((d, i) => keren[i + 1] - d);   // alleen de ondergrens: op een drukke computer duurt het langer
  [10, 20, 40, 40].forEach((min, i) => assert.ok(pauzes[i] >= min - 1, `poging ${i + 2} na ${pauzes[i]} ms, minstens ${min}`));
});

test('een ander account: het oude kanaal dicht en een eigen kanaal; ook als dat midden in het verbinden gebeurt', async () => {
  await aan(); await wacht(); mem.set('kb-account', JSON.stringify({ id: 'acc-b' })); await controleerLive(); await wacht();
  assert.deepEqual(kanalen.map(k => k.naam), ['gebruiker:acc-b']);
  await zetLiveUit(); traag = 10; const bezig = aan(); await wacht(3); mem.set('kb-account', JSON.stringify({ id: 'acc-c' })); await bezig;
  assert.deepEqual(kanalen, [], 'niet met het vorige account verbinden'); await controleerLive(); await wacht();
  assert.deepEqual(kanalen.map(k => k.naam), ['gebruiker:acc-c']);
  mem.delete('kb-account'); await controleerLive(); assert.deepEqual(kanalen, []); assert.equal(liveStand(), 'uit');
});

test('een seintje over vrienden gaat over geen enkel gesprek, en zegt niet wie het was', () => {
  assert.deepEqual(leesSein({ event: 'vriend', payload: { g: null, v: 0 } }), { soort: 'vriend', gesprek: null, volgnr: 0 });
  assert.equal(leesSein({ event: 'bericht', payload: { g: null, v: 4 } }), null, 'een bericht hoort altijd bij een gesprek');
  assert.equal(leesSein({ event: 'iets-nieuws', payload: { g: null, v: 0 } }), null, 'van een nieuwere server');
});
