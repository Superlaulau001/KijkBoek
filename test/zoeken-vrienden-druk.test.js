// Te vaak naar mensen zoeken (keuring 29 december 2026, nummer 65): de server houdt na 300 keer per dag op. Het scherm zegt dan wat er is en wat nog wel kan, zonder een
// knop die toch niet helpt. Het echte scherm, met een nagebootste server.
import { leegToestel } from './hulp/toestel.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mem } from './hulp/browser.js';
import { flags } from '../src/flags.js';
mem.set('kb-account', JSON.stringify({ id: 'acc-anna' }));
Object.assign(flags, { accounts: true, vrienden: true, vriendenDemo: false, chat: false, groepen: false, zoekVrienden: true });
const { S } = await import('../src/core/shell.js'), { setSetting } = await import('../src/core/settings.js'), { addTexts } = await import('../src/core/i18n/index.js');
for (const naam of ['vrienden', 'chat', 'zoeken']) for (const taal of ['nl', 'en']) addTexts(taal, (await import(`../src/features/${naam}/${taal}.json`, { with: { type: 'json' } })).default, naam);
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js'), { laadProfiel } = await import('../src/core/gedeeld/profiel.js');
const B = await import('../src/features/vrienden/echt-bron.js'), { vriendenUit } = await import('../src/features/zoeken/vrienden-screen.js');

let vol = true;
zetClientVoorTest({
  rpc: async wat => (wat !== 'zoek_profiel' ? { data: [], error: null } : vol ? { data: null, error: { code: 'P0001', message: 'te-veel-gezocht' } } : { data: [{ gebruikersnaam: 'milan', weergavenaam: 'Milan' }], error: null }),
  from: () => ({ select: () => ({ maybeSingle: async () => ({ data: { gebruikersnaam: 'anna', weergavenaam: 'Anna', openbaar: true, code: 'ABCDEFGH' }, error: null }) }) })
});
const wacht = ms => new Promise(r => setTimeout(r, ms));
const zoek = async q => { Object.assign(S, { q, zoekIn: 'vrienden' }); B.zoekMensen(q); await wacht(330); return vriendenUit() };

for (const [taal, zin] of [['nl', 'Je hebt vandaag heel veel gezocht. Met een code kun je nog wel iemand toevoegen.'], ['en', 'You\'ve searched a lot today. You can still add someone with a code.']]) {
  test('te vaak gezocht: dat staat er, met de code om toch iemand toe te voegen, en zonder knop om het nog eens te proberen (' + taal + ')', async () => {
    leegToestel(); setSetting('taal', taal); await laadProfiel(); B.vrienden(); await wacht(20); vol = true;
    const { html, zeg } = await zoek('milan'); assert.equal(zeg, zin); assert.ok(html.replace(/&#39;/g, "'").includes(zin), html.slice(0, 600));
    assert.doesNotMatch(html, /zoekopnieuw/); assert.match(html, /class="ndoen"/, 'de rijen voor een code');
    vol = false; assert.match((await zoek('mila')).html, /Milan/, 'morgen kan het weer');
  });
}
