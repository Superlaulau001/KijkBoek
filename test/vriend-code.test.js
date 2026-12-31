// Iemand toevoegen met een code (vrienden/mensen-screen.js en echt-actions.js), met een nagebootste server: het hele bericht plakken dat 'Code delen' maakt, een
// foute code, en een server die niet antwoordt. Keuring 29 december 2026, nummers 9, 10 en 15.
import { leegToestel } from './hulp/toestel.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mem } from './hulp/browser.js';
import { flags } from '../src/flags.js';
mem.set('kb-account', JSON.stringify({ id: 'acc-anna' })); globalThis.ResizeObserver = class { observe() {} };
Object.assign(flags, { accounts: true, vrienden: true, chat: true, groepen: true, vriendenDemo: false });
const { beeld, closeSheet, druk, rust, show, tekst, tikOp, topS, typ } = await import('./hulp/groepscherm.js');
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js'), { laadProfiel } = await import('../src/core/gedeeld/profiel.js'), { addTexts } = await import('../src/core/i18n/index.js');
const teksten = async (deel, taal = 'nl') => (await import(`../src/features/${deel}/${taal}.json`, { with: { type: 'json' } })).default;
for (const deel of ['vrienden', 'chat', 'groepen', 'zoeken']) addTexts('nl', await teksten(deel), deel);
await import('../src/features/vrienden/echt-actions.js'); await import('../src/features/chat/gesprek-actions.js');
const B = await import('../src/features/vrienden/echt-bron.js');

const DAG = '2026-12-20T10:00:00.000000+00:00', MILAN = { gebruikersnaam: 'milan', weergavenaam: 'Milan', status: 'vrienden', sinds: DAG };
let vragen, antwoord, wachtOp;
zetClientVoorTest({
  rpc: async (wat, a = {}) => { vragen.push([wat, a]); await wachtOp; const r = antwoord[wat]; return r?.nee ? { data: null, error: { code: 'P0001', message: r.nee } } : r?.weg ? { data: null, error: { name: 'TimeoutError', message: 'network' } } : { data: r ?? [], error: null } },
  from: () => ({ select: () => ({ maybeSingle: async () => ({ data: { gebruikersnaam: 'anna', weergavenaam: 'Anna', openbaar: true }, error: null }) }) })
});
const veld = document.querySelector('#vr-code'), melding = () => document.querySelector('#toast').textContent, gevraagd = wat => vragen.filter(v => v[0] === wat).map(v => v[1]);
beforeEach(async () => { closeSheet(); leegToestel(); vragen = []; wachtOp = null; antwoord = { vrienden: [MILAN], vraag_vriend: [{ gebruikersnaam: 'sam', weergavenaam: 'Sam', status: 'verstuurd' }] }; document.querySelector('#toast').textContent = ''; await laadProfiel(); B.vrienden(); await rust() });

test('plak je het hele bericht van een vriend, dan staat meteen zijn code er, en gaat het verzoek weg', async () => {
  for (const taal of ['nl', 'en']) {
    show({ k: 'vriendCode' }); const bericht = (await teksten('mijnprofiel', taal)).deelTekst.replace('{app}', 'Fillem').replace('{code}', 'K7MQ-X2PD');
    assert.ok(+/id="vr-code"[^>]*maxlength="(\d+)"/.exec(beeld())[1] >= 200, 'het bericht past erin, ook met een zin erbij'); veld.value = await typ('vr-code', bericht); assert.equal(veld.value, 'K7MQ-X2PD', 'je ziet welke code erin staat');
    await druk('vriendCodeStuur'); await rust(200); assert.deepEqual(gevraagd('vraag_vriend').at(-1), { code: 'k7mqx2pd' }); assert.match(melding(), /Sam/); assert.equal(topS(), undefined);
  }
  assert.equal(gevraagd('vraag_vriend').length, 2);
});

test('zelf typen: de app zit er niet tussen, en een te korte code vraagt niets aan de server', async () => {
  show({ k: 'vriendCode' }); for (const deel of ['K', 'K7MQ', 'k7mq-x2p', 'k7mqx2pd', 'k7mq x2pd']) assert.equal(await typ('vr-code', deel), deel);
  veld.value = 'k7mq-x2p'; await druk('vriendCodeStuur'); assert.match(tekst(), /8 tekens|acht tekens/); assert.equal(gevraagd('vraag_vriend').length, 0);
  veld.value = await typ('vr-code', 'Voeg me toe, ik stuur je zo mijn code'); assert.equal(veld.value, 'Voeg me toe, ik stuur je zo mijn code', 'er staat geen code in'); await druk('vriendCodeStuur'); assert.equal(gevraagd('vraag_vriend').length, 0);
});

test('een nieuw gesprek dat niet opengaat: er staat niet dat er iets niet verstuurd is, want je stuurde niets', async () => {
  show({ k: 'nieuwGesprek' }); await rust(); antwoord.open_gesprek = { weg: true }; await tikOp('chMet', 'milan'); await rust(200);
  assert.equal(topS().k, 'nieuwGesprek', 'je kunt het nog eens proberen'); assert.match(melding(), /^Er ging iets mis/); assert.doesNotMatch(melding(), /verstuurd/);
  antwoord.open_gesprek = { nee: 'geen-vriend' }; await tikOp('chMet', 'milan'); await rust(200); assert.equal(melding(), 'Je kunt alleen met vrienden chatten.');
});
