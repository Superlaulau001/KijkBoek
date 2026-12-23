// De inlogpoort (features/account/logic.js): waar je bent met een code, wat er gebeurt als er net een mail is gestuurd, te lange wachtwoorden,
// en uitloggen met een verlopen sessie zonder internet. Met een nep-Supabase; geen netwerk.
import { mem } from './hulp/browser.js';
import { test, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';

const { flags } = await import('../src/flags.js'); flags.accounts = true;
const { SUPABASE } = await import('../src/core/auth/project.js');
const sb = await import('../src/core/auth/supabase.js');
const L = await import('../src/features/account/logic.js');
const { onthoud } = await import('../src/core/auth/index.js');
const P = L.P, UUR = 60 * 60e3;
const LIMIET = { code: 'over_email_send_rate_limit', status: 429, message: 'For security purposes, you can only request this after 50 seconds.' };
const met = auth => sb.zetClientVoorTest({ auth });
afterEach(() => { sb.zetClientVoorTest(null); L.kiesScherm('inloggen'); P.email = ''; L.legKlaar(null); mock.timers.reset() });

test('een code aangevraagd en de app ging dicht: hij opent weer op het codescherm, hooguit een uur', () => {
  P.email = 'anna@x.nl'; L.kiesScherm('code');
  Object.assign(P, { scherm: 'inloggen', email: '' }); L.beginPoort();   // zoals na opnieuw openen
  assert.deepEqual([P.scherm, P.email], ['code', 'anna@x.nl']);
  P.email = 'anna@x.nl'; L.kiesScherm('nieuw'); P.codeGoed = true; L.beginPoort();
  assert.deepEqual([P.scherm, P.codeGoed], ['nieuw', false], 'zonder geldige sessie is de code opnieuw nodig');
  mock.timers.enable({ apis: ['Date'], now: Date.now() + UUR }); Object.assign(P, { scherm: 'inloggen', email: '' }); L.beginPoort();
  assert.deepEqual([P.scherm, P.email, mem.has('kb-poort')], ['inloggen', '', false], 'de code is verlopen');
});

test('een ander scherm gekozen of kapotte opslag: gewoon Inloggen', () => {
  P.email = 'anna@x.nl'; L.kiesScherm('code'); L.kiesScherm('inloggen'); L.beginPoort();
  assert.deepEqual([P.scherm, mem.has('kb-poort')], ['inloggen', false]);
  for (const kapot of ['{', 'null', '{"scherm":"code"}', `{"scherm":"registreren","email":"a@b.nl","at":${Date.now()}}`]) { mem.set('kb-poort', kapot); L.beginPoort(); assert.equal(P.scherm, 'inloggen', kapot) }
});

test('inloggen met een adres dat nog niet bevestigd is: naar de code als er een onderweg is, anders de fout', async () => {
  let mail = null, gestuurd = 0;
  met({ signInWithPassword: async () => ({ data: {}, error: { code: 'email_not_confirmed', status: 400 } }), resend: async () => { gestuurd++; return { error: mail } } });
  const v = { email: 'anna@x.nl', wachtwoord: 'film1234' };
  assert.deepEqual(await L.verstuur('inloggen', v), { naar: 'code' });
  mail = LIMIET; assert.deepEqual(await L.verstuur('inloggen', v), { naar: 'code' }, 'net gestuurd: die code werkt gewoon');
  mail = { status: 500, message: 'Error sending confirmation email' }; assert.deepEqual(await L.verstuur('inloggen', v), { fout: 'server' }, 'er is geen mail: niet doen alsof');
  assert.equal(gestuurd, 3);
});

test('wachtwoord vergeten, twee keer binnen een minuut: door naar de code die al onderweg is', async () => {
  met({ resetPasswordForEmail: async () => ({ error: LIMIET }) });
  assert.deepEqual(await L.verstuur('vergeten', { email: 'anna@x.nl' }), { naar: 'nieuw' });
  met({ resetPasswordForEmail: async () => ({ error: { status: 429, code: 'over_request_rate_limit', message: 'Request rate limit reached' } }) });
  assert.deepEqual(await L.verstuur('vergeten', { email: 'anna@x.nl' }), { fout: 'te-vaak' });
});

test('een wachtwoord boven de 72 tekens: een duidelijke melding, vóór versturen en van de server', () => {
  const v = n => ({ email: 'a@b.nl', wachtwoord: 'film1234'.padEnd(n, 'x'), leeftijd16: true });
  assert.equal(L.controleer('registreren', v(72)), null); assert.equal(L.controleer('registreren', v(73)), 'lang');
  assert.equal(L.controleer('registreren', { ...v(8), wachtwoord: 'film1234' + '🎬'.repeat(17) }), 'lang', 'Supabase telt bytes: een emoji is er vier');
  assert.equal(L.controleer('inloggen', v(80)), null, 'bij inloggen maakt de lengte niet uit');
  assert.equal(sb.foutSoort({ code: 'validation_failed', status: 400, message: 'Password cannot be longer than 72 characters' }), 'lang');
  assert.equal(sb.foutSoort({ code: 'validation_failed', status: 400, message: 'Unable to validate email address: invalid format' }), 'email');
});

test('uitloggen terwijl Supabase blijft proberen de sessie te verversen: niet wachten, en de oude sessie is echt weg', async () => {
  const S = `sb-${new URL(SUPABASE.url).hostname.split('.')[0]}-auth-token`;
  mem.set(S, JSON.stringify({ access_token: 'a', refresh_token: 'rt-anna', user: { id: 'acc-1' } })); mem.set(S + '-user', '{}');
  met({ signOut: () => new Promise(() => {}) });
  assert.deepEqual(await sb.logUit({ wacht: 10 }), { ok: true }); assert.equal(mem.has(S) || mem.has(S + '-user'), false);
  // wat er nog liep, krijgt nu meteen 'bestaat niet meer' (zonder netwerk); een andere sessie verversen gaat gewoon naar de server
  sb.zetClientVoorTest(null); const naar = []; const echt = globalThis.fetch;
  globalThis.fetch = async (u, o) => { naar.push(JSON.parse(o.body).refresh_token); return new Response('{"error_code":"refresh_token_not_found","msg":"weg"}', { status: 400 }) };
  try {
    const { auth } = sb.geefClient();
    assert.equal((await auth.refreshSession({ refresh_token: 'rt-anna' })).error.code, 'refresh_token_not_found'); assert.deepEqual(naar, []);
    await auth.refreshSession({ refresh_token: 'rt-bob' }); assert.deepEqual(naar, ['rt-bob']);
  } finally { globalThis.fetch = echt; sb.geefClient().auth.stopAutoRefresh() }
});

test('gegevens die klaarliggen om te delen zijn alleen voor wie ze ophaalde, en maar even', () => {
  onthoud({ id: 'acc-1', email: 'anna@x.nl' }); const b = { naam: 'x.json' }; L.legKlaar(b); assert.equal(L.bestandKlaar(), b);
  onthoud({ id: 'acc-2', email: 'bob@x.nl' }); assert.equal(L.bestandKlaar(), null, 'nooit bij iemand anders');
  onthoud({ id: 'acc-1', email: 'anna@x.nl' }); mock.timers.enable({ apis: ['Date'], now: Date.now() + 6 * 60e3 }); assert.equal(L.bestandKlaar(), null);
  mem.delete('kb-account');
});
