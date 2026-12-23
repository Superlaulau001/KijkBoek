// Een code uit de mail (core/auth/supabase.js, metCode), met de echte supabase-js en een nep-server: je bent pas ingelogd als ook je wachtwoord staat, het
// wachtwoord is altijd dat van wie de code heeft, en een code hoef je maar één keer in te vullen.
import { mem, nepAuth, nee, json } from './hulp/nepauth.js';
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';

console.error = console.warn = () => {};
const { SUPABASE } = await import('../src/core/auth/project.js');
const sb = await import('../src/core/auth/supabase.js');
const S = `sb-${new URL(SUPABASE.url).hostname.split('.')[0]}-auth-token`, ANNA = { ok: true, account: { id: 'acc-1', email: 'anna@x.nl' } };
const begin = () => { mem.delete(S); sb.zetClientVoorTest(null); return nepAuth() };
/** Is er op het toestel iemand ingelogd? Kijkt in alle sleutels: ook een sessie onder een andere naam telt. */
const ingelogd = () => [...mem].some(([k, v]) => k.startsWith('sb-') && v.includes('refresh_token'));
afterEach(() => { sb.geefClient().auth.stopAutoRefresh(); sb.zetClientVoorTest(null); mem.delete(S) });

test('account bevestigen: het wachtwoord dat je koos wordt gezet, en pas daarna ben je ingelogd', async () => {
  const n = begin(); n.wachtwoord = 'van-een-ander-1'; let tussen = null;   // iemand anders vulde jouw adres al eens in, met zijn wachtwoord
  n.antwoord = v => { if (v.methode === 'PUT') tussen = ingelogd() };
  assert.deepEqual(await sb.bevestig('anna@x.nl', '123456', 'film1234'), ANNA);
  assert.equal(n.wachtwoord, 'film1234', 'die ander kan er niet meer in'); assert.equal(tussen, false); assert.ok(ingelogd());
  assert.deepEqual([n.verzoeken[0].body.type, n.verzoeken[0].body.token], ['signup', '123456']);
  assert.equal((await sb.sessieVan()).id, 'acc-1');
});

test('account bevestigen met het wachtwoord dat er al stond: gewoon goed', async () => {
  const n = begin(); n.wachtwoord = 'film1234'; assert.deepEqual(await sb.bevestig('anna@x.nl', '123456', 'film1234'), ANNA);
});

test('een code die niet klopt: niets gezet, niet ingelogd', async () => {
  const n = begin(); n.antwoord = v => (v.wat === 'verify' ? nee('otp_expired', 403) : null);
  assert.deepEqual(await sb.bevestig('anna@x.nl', '000000', 'film1234'), { fout: 'code' }); assert.deepEqual([n.wat(), n.wachtwoord, ingelogd()], [['verify'], null, false]);
});

test('wachtwoord vergeten, en je kiest je oude wachtwoord: dat zegt hij, en de code hoeft niet nog eens', async () => {
  const n = begin(); n.wachtwoord = 'oud12345';
  assert.deepEqual(await sb.nieuwWachtwoord('anna@x.nl', '123456', 'oud12345'), { fout: 'zelfde', codeGoed: true }); assert.equal(ingelogd(), false, 'halverwege stoppen = niet ingelogd');
  assert.deepEqual(await sb.nieuwWachtwoord('anna@x.nl', '', 'oud12345', { codeAlGoed: true }), { fout: 'zelfde', codeGoed: true });
  assert.deepEqual(await sb.nieuwWachtwoord('anna@x.nl', '', 'nieuw2026', { codeAlGoed: true }), ANNA);
  assert.equal(n.wat().filter(w => w === 'verify').length, 1); assert.equal(n.wachtwoord, 'nieuw2026');
});

test('het antwoord op het wachtwoord raakt kwijt: nog eens met hetzelfde wachtwoord lukt gewoon', async () => {
  const n = begin(); n.wachtwoord = 'oud12345'; let een = true;
  n.antwoord = v => { if (v.methode === 'PUT' && een) { een = false; n.wachtwoord = v.body.password; throw new TypeError('Load failed') } };
  assert.deepEqual(await sb.nieuwWachtwoord('anna@x.nl', '123456', 'nieuw2026'), { fout: 'server', codeGoed: true }); assert.equal(ingelogd(), false);
  assert.deepEqual(await sb.nieuwWachtwoord('anna@x.nl', '', 'nieuw2026', { codeAlGoed: true }), ANNA);
});

test('het wachtwoord staat, maar de laatste stap lukt niet: nog eens lukt ook gewoon', async () => {
  const n = begin(); let weg = true; n.antwoord = v => { if (v.wat === 'user' && v.methode === 'GET' && weg) throw new TypeError('Load failed') };
  assert.deepEqual(await sb.bevestig('anna@x.nl', '123456', 'film1234'), { fout: 'server', codeGoed: true }); assert.equal(ingelogd(), false); weg = false;
  assert.deepEqual(await sb.nieuwWachtwoord('anna@x.nl', '', 'film1234', { codeAlGoed: true }), ANNA);
});

test('de sessie van de code is verlopen: opnieuw een code', async () => {
  const n = begin(); n.antwoord = v => (v.methode === 'PUT' ? nee('session_not_found', 403) : null);
  assert.deepEqual(await sb.nieuwWachtwoord('anna@x.nl', '123456', 'nieuw2026'), { fout: 'code', codeGoed: false }); assert.equal(ingelogd(), false);
});

test('je stopt halverwege: de sessie van de code is ook op de server weg, en de volgende begint opnieuw', async () => {
  const n = begin(); n.wachtwoord = 'oud12345'; await sb.nieuwWachtwoord('anna@x.nl', '123456', 'oud12345'); const code = n.verzoeken.at(-1).auth;
  sb.vergeetCode(); await new Promise(r => setTimeout(r, 5)); assert.equal(n.verzoeken.at(-1).wat, 'logout'); assert.equal(n.verzoeken.at(-1).auth, code);
  assert.deepEqual(await sb.nieuwWachtwoord('anna@x.nl', '', 'nieuw2026', { codeAlGoed: true }), { fout: 'code', codeGoed: false }, 'zonder die sessie kan er niets');
  sb.vergeetCode(); assert.doesNotThrow(() => sb.vergeetCode());
});

test('wat er na uitloggen op het toestel bleef staan, telt niet als ingelogd', async () => {
  const n = begin(); mem.set(S, JSON.stringify(n.sessie())); sb.ruimSessie(); assert.equal(await sb.sessieVan(), false); assert.equal(ingelogd(), false);
});

test('bestaat het account nog? alleen een duidelijk nee is weg', async () => {
  const n = begin(); mem.set(S, JSON.stringify(n.sessie())); assert.equal(await sb.bestaatNog(), true);
  n.antwoord = v => (v.wat === 'user' ? nee('user_not_found', 403) : null); assert.equal(await sb.bestaatNog(), false);
  n.antwoord = () => json(500, {}); assert.equal(await sb.bestaatNog(), null); n.antwoord = () => { throw new TypeError('Load failed') }; assert.equal(await sb.bestaatNog(), null);
  n.antwoord = null; mem.delete(S); assert.equal(await sb.bestaatNog(), null, 'geen sessie: niet te zeggen');
});
