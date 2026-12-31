// Je wachtwoord en je e-mailadres veranderen (features/account/wijzig-*.js): wat er mis kan zijn, wat het venster zegt, en wat er naar de server gaat. Wat er tijdens
// het typen gebeurt, staat in de browserproef (tools/rooktest/instellingen.mjs).
import { mem } from './hulp/browser.js';
import './hulp/verhuizen.js';
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

globalThis.matchMedia = vraag => ({ matches: /reduced-motion/.test(vraag) });
Object.assign(globalThis, { screen: { width: 390, height: 844 }, window: globalThis, innerWidth: 390, innerHeight: 844, addEventListener() {}, removeEventListener() {}, CSS: { escape: s => s }, getComputedStyle: () => ({ getPropertyValue: () => '' }), scrollTo() {} });
const $ = s => document.querySelector(s); $('#sheet').hidden = true; $('#poort').hidden = true;
globalThis.fetch = async () => { throw new TypeError('geen netwerk in een test') };
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, vrienden: false, vriendenDemo: false, meten: false, devBackup: false, overzetten: false });
const { store } = await import('../src/core/store/index.js'), sessie = await import('../src/core/sessie.js'), S = await import('../src/core/sheets.js'), auth = await import('../src/core/auth/supabase.js');
await import('../src/features/instellingen/index.js'); await import('../src/features/account/index.js');
const { dispatch } = await import('../src/core/actions.js'), { VENSTERS, verstuur, stuurAdresOpnieuw } = await import('../src/features/account/wijzig-logic.js'), { foutTekst } = await import('../src/features/account/wijzig-screen.js');

const kaal = () => $('#panel').innerHTML.replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, '|').replace(/\s*\|[\s|]*/g, '|').replace(/^\||\|$/g, ''), WW = 'geheim123';
const nepSb = { geefClient: () => ({}), bijAfgemeld: () => () => {}, ruimSessie() {}, bestaatNog: async () => true, sessieVan: async () => ({ id: 'acc-1', email: nepSb.email }), logUit: async () => ({ ok: true }) };
/** Wat de echte Supabase-laag te zien krijgt, en wat die antwoordt. */
const gevraagd = []; let antwoord = () => ({});
const client = { auth: {
  getUser: async () => ({ data: { user: { id: 'acc-1', email: 'noor@test.invalid' } }, error: null }), signInWithPassword: async v => { gevraagd.push(['in', v.email]); return v.password === WW ? { data: { session: {} }, error: null } : { data: {}, error: { code: 'invalid_credentials', status: 400 } } },
  updateUser: async v => { gevraagd.push(['zet', ...Object.keys(v)]); return { data: {}, error: antwoord('zet', v).error ?? null } }, verifyOtp: async v => { gevraagd.push(['code', v.email, v.type]); const a = antwoord('code', v); return { data: { session: a.session ?? null }, error: a.error ?? null } }
} };
before(async () => { await store.init(); mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: 'noor@test.invalid' })); await sessie.startSessie({ laad: async () => nepSb, server: () => nepServer({ user_id: 'acc-1' }) }) });
beforeEach(() => { gevraagd.length = 0; antwoord = () => ({}); auth.zetClientVoorTest(client); S.closeSheet(); mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: 'noor@test.invalid' })); flags.adresWijzigen = false });

test('je wachtwoord: wat er mis is, en bij welk veld', () => {
  const mis = (nu, nieuw) => VENSTERS.wachtwoordAnders.mis({ nu, nieuw }); assert.deepEqual(mis('', 'nieuw2026'), ['nu', 'leeg']); assert.deepEqual(mis(WW, 'kort1'), ['nieuw', 'zwak']); assert.deepEqual(mis(WW, 'alleenletters'), ['nieuw', 'zwak']);
  assert.deepEqual(mis(WW, 'a1' + 'é'.repeat(40)), ['nieuw', 'lang']); assert.deepEqual(mis(WW, WW), ['nieuw', 'zelfde']); assert.equal(mis('kort', 'nieuw2026'), null, 'je oude wachtwoord mag ook van vóór de regels zijn');
  const { nu, nieuw } = VENSTERS.wachtwoordAnders.goed; assert.deepEqual([nu(''), nu(WW), nieuw('film'), nieuw('film2026')], [false, true, false, true]);
});

test('je adres: dezelfde, een tikfout of zonder wachtwoord gaat niet naar de server', () => {
  const mis = (email, nu) => VENSTERS.adresAnders.mis({ email, nu }); assert.deepEqual(mis('noor', WW), ['email', 'email']); assert.deepEqual(mis(' Noor@Test.invalid ', WW), ['email', 'zelfdeAdres']); assert.deepEqual(mis('nieuw@test.invalid', ''), ['nu', 'leeg']); assert.equal(mis('nieuw@test.invalid', WW), null);
  assert.deepEqual(['noor@test.invalid', 'nieuw@test', 'nieuw@test.invalid'].map(VENSTERS.adresAnders.goed.email), [false, false, true]);
  assert.deepEqual(['', '12345', '123456', '1234 5678', '12345678901'].map(code => VENSTERS.adresCode.mis({ code })?.[1] ?? 'goed'), ['codevorm', 'codevorm', 'goed', 'goed', 'codevorm']);
});

test('het venster: het zegt eerlijk dat je op je andere toestellen opnieuw inlogt, en er staat nooit een wachtwoord in', () => {
  S.show({ k: 'instelling', id: 'account' }); dispatch('wachtwoordAnders'); assert.match(kaal(), /Nieuw wachtwoord\|Minstens 8 tekens, met letters en cijfers\. Op je andere toestellen log je daarna opnieuw in\.\|Je wachtwoord van nu\|Nieuw wachtwoord\|Opslaan$/);
  const html = $('#panel').innerHTML; assert.match(html, /autocomplete="username" value="noor@test\.invalid" hidden/); assert.match(html, /id="wz-nu" type="password" value=""[^>]*autocomplete="current-password"/); assert.match(html, /id="wz-nieuw" type="password" value=""[^>]*autocomplete="new-password"/);
  Object.assign(S.topS(), { fout: 'oud', bezig: true }); S.keepTop(); assert.match(kaal(), /\|Dat is niet je wachtwoord van nu\. [^|]*\|Opslaan…$/, 'draai je je tablet terwijl hij bezig is, dan staat dat er nog'); assert.match(foutTekst('zwak'), /minstens 8 tekens/); assert.match(foutTekst('lang'), /hooguit 72 tekens/);
});

test('je adres veranderen staat uit tot de mail op de server staat. Staat het aan, dan is de regel een knop', () => {
  S.show({ k: 'instelling', id: 'account' }); assert.doesNotMatch($('#panel').innerHTML, /adresAnders/); flags.adresWijzigen = true; S.keepTop(); assert.match($('#panel').innerHTML, /<button class="irij"[^>]*data-act="adresAnders"/);
  dispatch('adresAnders'); assert.match(kaal(), /Ander e-mailadres\|We sturen een code naar je nieuwe adres\. Tot je die invult, blijft noor@test\.invalid gewoon werken\.\|Nieuw e-mailadres\|Je wachtwoord\|Stuur de code$/);
  S.show({ k: 'adresCode', over: true, adres: 'nieuw@test.invalid' }); assert.match(kaal(), /Check je mail\|We stuurden een code naar nieuw@test\.invalid\.\|Verder\|Stuur opnieuw\|Ander e-mailadres$/); assert.equal($('#panel').innerHTML.match(/<i( class="nu")?><\/i>/g).length, 8);
});

test('versturen: het nieuwe adres in kleine letters, en een code die er net al uit ging werkt gewoon', async () => {
  assert.deepEqual(await verstuur({ k: 'adresAnders' }, { email: ' Nieuw@Test.invalid ', nu: WW }), { ok: true, naar: 'nieuw@test.invalid' }); assert.deepEqual(gevraagd, [['in', 'noor@test.invalid'], ['zet', 'email']]);
  antwoord = () => ({ error: { status: 429, message: 'For security purposes, you can only request this after 40 seconds.' } }); assert.deepEqual(await verstuur({ k: 'adresAnders' }, { email: 'nieuw@test.invalid', nu: WW }), { ok: true, naar: 'nieuw@test.invalid' });
  assert.deepEqual(await stuurAdresOpnieuw({ adres: 'nieuw@test.invalid' }), { fout: 'net-gestuurd' }); assert.deepEqual(await verstuur({ k: 'adresAnders' }, { email: 'nieuw@test.invalid', nu: 'mis' }), { fout: 'oud' });
});

test('de code klopt: de app onthoudt je nieuwe adres. Klopt hij niet, dan blijft alles zoals het was', async () => {
  const d = { k: 'adresCode', adres: 'nieuw@test.invalid' }; antwoord = () => ({ error: { code: 'otp_expired', status: 403 } }); assert.deepEqual(await verstuur(d, { code: '00000000' }), { fout: 'code' }); assert.equal(sessie.ingelogd().email, 'noor@test.invalid');
  antwoord = () => ({}); assert.deepEqual(await verstuur(d, { code: '12345678' }), { ok: true, nog: true, vraagt: 'noor@test.invalid' }, 'de server wil ook de code van je oude adres'); assert.equal(sessie.ingelogd().email, 'noor@test.invalid');
  antwoord = () => ({ session: { user: { id: 'acc-1', email: 'nieuw@test.invalid' } } }); await verstuur({ ...d, vraagt: 'noor@test.invalid' }, { code: '12345678' }); assert.deepEqual(gevraagd.at(-1), ['code', 'noor@test.invalid', 'email_change']); assert.deepEqual(sessie.ingelogd(), { id: 'acc-1', email: 'nieuw@test.invalid' });
});

test('je veranderde je adres op een ander toestel: bij de volgende start staat het hier ook goed', async () => {
  nepSb.email = 'elders@test.invalid'; await sessie.startSessie({ laad: async () => nepSb, server: () => nepServer({ user_id: 'acc-1' }) }); assert.deepEqual(sessie.ingelogd(), { id: 'acc-1', email: 'elders@test.invalid' });
});
