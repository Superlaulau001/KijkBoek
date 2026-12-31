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
flags.welkom = false;
Object.assign(globalThis, { window: globalThis, BroadcastChannel: undefined, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {}, removeEventListener() {} });
// de knoppen en het formulier van de poort (features/account/index.js), op het nep-document
const vind = s => document.querySelector(s); let velden = {}, opVersturen = null;
vind('#poort').addEventListener = (soort, fn) => { if (soort === 'submit') opVersturen = fn };
vind('#p-form').querySelectorAll = () => Object.entries(velden).map(([name, value]) => ({ name, value, type: 'text' }));
await import('../src/features/account/index.js');
const { handle } = await import('../src/core/actions.js');
const druk = v => { velden = v; return opVersturen({ preventDefault() {} }) }, naar = scherm => handle({ dataset: { poort: scherm } }, {}), fout = () => vind('#p-fout').textContent;
/** Een antwoord dat pas komt als de proef dat wil. */
const later = () => { let los; const p = new Promise(r => { los = r }); return { p, los } }, rust = () => new Promise(r => setTimeout(r, 5));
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

// Keuring 29 december 2026, nummer 98: een minuut lang was de knop alleen iets doffer
test('de server antwoordt niet meteen: de knop zegt dat hij bezig is, en daarna staat zijn eigen tekst er weer', async () => {
  const k = vind('#p-knop'), { p, los } = later(), klas = new Set(); k.textContent = 'Inloggen'; k.classList = { add: c => klas.add(c), remove: c => klas.delete(c), toggle: (c, aan) => (aan ? klas.add(c) : klas.delete(c)), contains: c => klas.has(c) };
  L.kiesScherm('inloggen'); met({ signInWithPassword: () => p }); const klaar = druk({ email: 'anna@x.nl', wachtwoord: 'geheim1234' });
  await rust(); assert.equal(k.textContent, 'Inloggen', 'een gewoon antwoord is er eerder: dan verspringt er niets'); assert.equal(k.disabled, true);
  await new Promise(r => setTimeout(r, 450)); assert.equal(k.textContent, 'Even geduld…'); assert.ok(klas.has('wacht'));
  los({ data: null, error: { code: 'invalid_credentials', status: 400, message: 'x' } }); await klaar; assert.equal(k.textContent, 'Inloggen'); assert.deepEqual([k.disabled, klas.has('wacht')], [false, false]); assert.notEqual(fout(), '');
});

test('een ander scherm gekozen of kapotte opslag: gewoon Inloggen', () => {
  P.email = 'anna@x.nl'; L.kiesScherm('code'); L.kiesScherm('inloggen'); L.beginPoort();
  assert.deepEqual([P.scherm, mem.has('kb-poort')], ['inloggen', false]);
  for (const kapot of ['{', 'null', '{"scherm":"code"}', `{"scherm":"registreren","email":"a@b.nl","at":${Date.now()}}`]) { mem.set('kb-poort', kapot); L.beginPoort(); assert.equal(P.scherm, 'inloggen', kapot) }
});

// Keuring 29 december 2026, nummer 44: 'Er is net een code gestuurd', maar geen plek om hem in te vullen
test('Account maken, even terug en binnen een minuut nog eens: weer naar de code die onderweg is, met het wachtwoord dat je nu koos', async () => {
  let keer = 0; const kies = w => L.verstuur('registreren', { email: 'anna@x.nl', wachtwoord: w, leeftijd16: true });
  met({ signUp: async () => (keer++ ? { data: {}, error: LIMIET } : { data: { user: { id: 'u1' }, session: null }, error: null }) });
  assert.deepEqual([await kies('film1234'), await kies('film5678')], [{ naar: 'code', zet: { wachtwoord: 'film1234' } }, { naar: 'code', zet: { wachtwoord: 'film5678' } }]);
  met({ signUp: async () => ({ data: {}, error: { code: 'over_email_send_rate_limit', status: 429, message: 'email rate limit exceeded' } }) });
  const vol = await kies('film1234'); assert.ok(vol.fout && !vol.naar, 'er is géén mail onderweg: dan de fout'); met({ signUp: async () => { throw new TypeError('Failed to fetch') } }); assert.ok((await kies('film1234')).fout);
});

test('inloggen met een adres dat nog niet bevestigd is: naar de code als er een onderweg is, anders de fout', async () => {
  let mail = null, gestuurd = 0;
  met({ signInWithPassword: async () => ({ data: {}, error: { code: 'email_not_confirmed', status: 400 } }), resend: async () => { gestuurd++; return { error: mail } } });
  const v = { email: 'anna@x.nl', wachtwoord: 'film1234' };
  const naarCode = { naar: 'code', zet: { wachtwoord: 'film1234' } };
  assert.deepEqual(await L.verstuur('inloggen', v), naarCode);
  mail = LIMIET; assert.deepEqual(await L.verstuur('inloggen', v), naarCode, 'net gestuurd: die code werkt gewoon');
  mail = { status: 500, message: 'Error sending confirmation email' }; assert.deepEqual(await L.verstuur('inloggen', v), { fout: 'mail' }, 'er is geen mail: niet doen alsof');
  assert.equal(gestuurd, 3);
});

test('wachtwoord vergeten, twee keer binnen een minuut: door naar de code die al onderweg is', async () => {
  met({ resetPasswordForEmail: async () => ({ error: LIMIET }) });
  assert.deepEqual(await L.verstuur('vergeten', { email: 'anna@x.nl' }), { naar: 'nieuw', zet: { codeGoed: false } });
  met({ resetPasswordForEmail: async () => ({ error: { status: 429, code: 'over_request_rate_limit', message: 'Request rate limit reached' } }) });
  assert.deepEqual(await L.verstuur('vergeten', { email: 'anna@x.nl' }), { fout: 'te-vaak' });
});

test('na het aanmaken: de code met het wachtwoord dat je koos. Dichtgegaan? Dan vraagt hij het nog eens', async () => {
  const gezet = []; const goed = { data: { session: { user: { id: 'acc-1', email: 'anna@x.nl' }, access_token: 'a', refresh_token: 'r' } }, error: null };
  met({ verifyOtp: async () => goed, updateUser: async o => { gezet.push(o.password); return { data: {}, error: { code: 'weak_password', status: 422 } } }, signOut: async () => ({ error: null }) });
  P.email = 'anna@x.nl'; P.wachtwoord = 'film1234'; L.kiesScherm('code'); const naarNieuw = { fout: 'zwak', naar: 'nieuw', zet: { codeGoed: true } };
  assert.deepEqual(await L.verstuur('code', { code: '123456' }), naarNieuw, 'de code werkt maar één keer: verder zonder codeveld');
  L.beginPoort(); assert.deepEqual([P.scherm, P.wachtwoord], ['code', ''], 'het wachtwoord staat nergens op het toestel');
  assert.deepEqual(await L.verstuur('code', { code: '123456', wachtwoord: 'kort' }), { fout: 'zwak' }); assert.deepEqual(await L.verstuur('code', { code: '123456', wachtwoord: 'nieuw2026' }), naarNieuw);
  assert.deepEqual(gezet, ['film1234', 'nieuw2026']); assert.ok(![...mem.values()].some(v => /film1234|nieuw2026/.test(v)));
});

test('stop je nadat de code goed was, dan is ook die sessie weg', async () => {
  let uit = 0; met({ signOut: async () => { uit++; return { error: null } } }); P.email = 'anna@x.nl'; L.kiesScherm('nieuw'); P.codeGoed = true; P.wachtwoord = 'film1234';
  L.kiesScherm('inloggen'); await rust(); assert.deepEqual([uit, P.codeGoed, P.wachtwoord], [1, false, '']);
});

test('naar een ander scherm terwijl er nog iets loopt: het antwoord hoort daar niet meer bij', async () => {
  const code = later(); met({ resetPasswordForEmail: () => code.p, signInWithPassword: async () => ({ data: {}, error: { code: 'invalid_credentials', status: 400 } }) });
  naar('vergeten'); const p = druk({ email: 'anna@x.nl' }); await rust(); assert.equal(P.bezig, true); await druk({ email: 'anna@x.nl' }); assert.equal(P.scherm, 'vergeten', 'twee keer tikken: één verzoek');
  naar('inloggen'); assert.equal(P.bezig, false, 'hier kun je meteen verder'); await druk({ email: 'anna@x.nl', wachtwoord: 'fout1234' }); const melding = fout(); assert.ok(melding);
  code.los({ error: null }); await p; assert.deepEqual([P.scherm, fout()], ['inloggen', melding], 'niet ineens op het codescherm');
});

test('lukt inloggen alsnog, dan ben je binnen; wat er daarna nog binnenkomt, zet de poort niet terug', async () => {
  const { store } = await import('../src/core/store/index.js'), sessie = await import('../src/core/sessie.js'), { nepServer } = await import('./hulp/nepserver.js'), poort = vind('#poort');
  const inlog = later(), nieuw = later(); await store.init();
  met({ onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), signInWithPassword: () => inlog.p, signUp: () => nieuw.p, signOut: async () => ({ error: null }), getSession: async () => ({ data: { session: null } }) });
  await sessie.startSessie({ laad: async () => sb, server: () => nepServer() }); assert.deepEqual([poort.hidden, P.scherm], [false, 'inloggen']);
  const een = druk({ email: 'anna@x.nl', wachtwoord: 'film1234' }); await rust(); naar('registreren'); const twee = druk({ email: 'anna@x.nl', wachtwoord: 'film1234', leeftijd16: true }); await rust();
  inlog.los({ data: { session: { user: { id: 'acc-1', email: 'anna@x.nl' } } }, error: null }); await een; assert.deepEqual([poort.hidden, P.open, sessie.ingelogd().id], [true, false, 'acc-1']);
  nieuw.los({ data: {}, error: null }); await twee; assert.deepEqual([poort.hidden, P.open], [true, false]);
  // uitloggen: eerst alleen 'Bezig…', geen formulier, en ook de terugknop doet dan niets
  const uit = later(); met({ signOut: () => uit.p }); const klaar = sessie.uitloggen({ toch: true }); for (let i = 0; i < 200 && P.scherm !== 'bezig'; i++) await rust();   // eerst stopt de sync: op een drukke computer duurt dat langer
  assert.deepEqual([poort.hidden, P.scherm], [false, 'bezig']); assert.doesNotMatch(poort.innerHTML, /<form|<input/);
  uit.los({ error: null }); await klaar; assert.equal(P.scherm, 'inloggen'); assert.match(poort.innerHTML, /<form/);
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

test('een fout die achter het toetsenbord terechtkomt: het toetsenbord gaat dicht en de regel komt in beeld', async () => {
  const regel = vind('#p-fout'), oud = regel.getBoundingClientRect, mm = globalThis.matchMedia; let bodem = 0, dicht = 0, beeld = 0, vinger = true;
  regel.getBoundingClientRect = () => ({ bottom: bodem }); regel.scrollIntoView = () => { beeld++ };
  globalThis.matchMedia = () => ({ matches: vinger }); globalThis.visualViewport = { offsetTop: 40, height: 500 };   // iOS schoof het scherm al 40 omhoog
  document.activeElement = { blur() { dicht++ } };
  const maak = async plek => { bodem = plek; dicht = beeld = 0; L.kiesScherm('registreren'); await druk({ email: 'anna@x.nl', wachtwoord: 'film1234' }); return [fout() !== '', dicht, beeld] };
  assert.deepEqual(await maak(530), [true, 0, 0], 'gewoon te zien: niets doen, je kunt doortypen');
  assert.deepEqual(await maak(620), [true, 1, 1], 'achter het toetsenbord');
  vinger = false; assert.deepEqual(await maak(620), [true, 0, 1], 'laptop met een laag venster: alleen in beeld schuiven, de cursor blijft');
  regel.getBoundingClientRect = oud; delete regel.scrollIntoView; globalThis.matchMedia = mm; delete globalThis.visualViewport; document.activeElement = null;
});

test('voor VoiceOver heet het inlogvenster naar het scherm dat erin staat, in beide talen', async () => {
  const { tekenPoort } = await import('../src/features/account/screen.js'), { setSetting } = await import('../src/core/settings.js');
  const el = vind('#poort'), zet = el.setAttribute, namen = {}; let naam = '';
  el.setAttribute = (k, v) => { if (k === 'aria-label') naam = v };
  for (const taal of ['nl', 'en']) {
    setSetting('taal', taal);
    namen[taal] = ['inloggen', 'registreren', 'code', 'vergeten', 'nieuw'].map(scherm => { P.scherm = scherm; tekenPoort(); return naam })
      .concat(['uitloggen', 'downloaden', 'verwijderen'].map(loopt => { Object.assign(P, { scherm: 'bezig', loopt }); tekenPoort(); return naam }));
    assert.equal(new Set(namen[taal]).size, 8, 'elk scherm een eigen naam: ' + namen[taal]);
    assert.ok(!namen[taal].some(n => /^account\./.test(n)), 'geen kale sleutel: ' + namen[taal]);
  }
  assert.deepEqual(namen.nl.slice(0, 3), ['Inloggen', 'Account maken', 'Check je mail']);
  setSetting('taal', 'nl'); el.setAttribute = zet; Object.assign(P, { scherm: 'inloggen', loopt: null });
});
