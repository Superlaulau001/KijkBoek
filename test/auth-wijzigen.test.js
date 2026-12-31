// Je wachtwoord en je e-mailadres veranderen (core/auth/supabase.js), met de echte supabase-js en een nep-server. Wat er ook misgaat: je blijft ingelogd, en er
// verandert niets zonder je wachtwoord.
import { mem, nepAuth, nee, json } from './hulp/nepauth.js';
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';

console.error = console.warn = () => {};
const { SUPABASE } = await import('../src/core/auth/project.js'), sb = await import('../src/core/auth/supabase.js');
const S = `sb-${new URL(SUPABASE.url).hostname.split('.')[0]}-auth-token`, bewaard = () => JSON.parse(mem.get(S) || 'null');
/** Je bent ingelogd, en de server kent je wachtwoord en je adres. */
function begin({ email = 'anna@x.nl' } = {}) {
  mem.delete(S); sb.zetClientVoorTest(null); const n = nepAuth({ email }); n.wachtwoord = 'oud12345'; n.kwijt = 0; n.adressen = { nieuw: null, code: '12345678', dubbel: false, over: 0 };
  n.antwoord = v => {
    if (v.wat === 'token') return v.body.password === n.wachtwoord && v.body.email === n.sessie().user.email ? null : nee('invalid_credentials');
    if (v.methode === 'PUT' && v.body.password && n.kwijt-- > 0) { n.wachtwoord = v.body.password; throw new TypeError('Load failed') }
    if (v.methode === 'PUT' && v.body.email) { if (v.body.email === 'bezet@x.nl') return nee('email_exists', 422); n.adressen.nieuw = v.body.email; n.adressen.over = n.adressen.dubbel ? 2 : 1; return json(200, n.sessie().user) }
    if (v.wat === 'verify') {
      if (v.body.type !== 'email_change' || v.body.token !== n.adressen.code || !n.adressen.nieuw) return nee('otp_expired', 403);
      if (--n.adressen.over) return json(200, { msg: 'Confirmation link accepted. Please proceed to confirm link sent to the other email', code: '200' });
      const s = n.sessie(); return json(200, { ...s, user: { ...s.user, email: n.adressen.nieuw } });
    }
    return null;
  };
  mem.set(S, JSON.stringify(n.sessie())); return n;
}
afterEach(() => { sb.geefClient().auth.stopAutoRefresh(); sb.zetClientVoorTest(null); mem.delete(S) });

test('een ander wachtwoord: eerst opnieuw inloggen met het oude, dan pas het nieuwe. Je blijft ingelogd met die verse sessie', async () => {
  const n = begin(), was = bewaard().refresh_token; assert.deepEqual(await sb.wijzigWachtwoord('oud12345', 'nieuw2026'), { ok: true });
  assert.deepEqual(n.verzoeken.map(v => v.methode + ' ' + v.wat), ['GET user', 'POST token', 'PUT user']); assert.equal(n.wachtwoord, 'nieuw2026');
  assert.notEqual(bewaard().refresh_token, was, 'de server gooit de oude sessies weg, dus de app moet de nieuwe hebben'); assert.equal(n.verzoeken.at(-1).auth, bewaard().access_token);
  assert.equal(JSON.stringify([...mem]).includes('nieuw2026') || JSON.stringify([...mem]).includes('oud12345'), false, 'een wachtwoord wordt nooit bewaard');
});

test('een fout wachtwoord: er verandert niets, en je blijft ingelogd', async () => {
  const n = begin(), was = bewaard().refresh_token; assert.deepEqual(await sb.wijzigWachtwoord('verkeerd1', 'nieuw2026'), { fout: 'oud' });
  assert.equal(n.wachtwoord, 'oud12345'); assert.equal(bewaard().refresh_token, was); assert.ok(!n.verzoeken.some(v => v.methode === 'PUT'));
});

test('de server vindt het nieuwe wachtwoord niet goed: dat zegt hij, en je oude werkt nog', async () => {
  const n = begin(); assert.deepEqual(await sb.wijzigWachtwoord('oud12345', 'oud12345'), { fout: 'zelfde' });
  const gewoon = n.antwoord; n.antwoord = v => (v.methode === 'PUT' ? nee('weak_password', 422) : gewoon(v)); assert.deepEqual(await sb.wijzigWachtwoord('oud12345', 'nieuw2026'), { fout: 'zwak' });
  assert.equal(n.wachtwoord, 'oud12345'); assert.ok(bewaard());
});

test('het antwoord raakt kwijt terwijl het wachtwoord al veranderd is: nog eens hetzelfde invullen lukt gewoon', async () => {
  const n = begin(); n.kwijt = 1; assert.deepEqual(await sb.wijzigWachtwoord('oud12345', 'nieuw2026'), { fout: 'server' }); assert.equal(n.wachtwoord, 'nieuw2026');
  assert.deepEqual(await sb.wijzigWachtwoord('oud12345', 'anders2026'), { fout: 'oud' }, 'met een ander nieuw wachtwoord weten we het niet zeker');
  n.kwijt = 0; n.wachtwoord = 'oud12345'; n.kwijt = 1; await sb.wijzigWachtwoord('oud12345', 'nieuw2026'); assert.deepEqual(await sb.wijzigWachtwoord('oud12345', 'nieuw2026'), { ok: true });
  assert.equal(n.wachtwoord, 'nieuw2026'); assert.deepEqual(await sb.wijzigWachtwoord('oud12345', 'nieuw2026'), { fout: 'oud' }, 'daarna is het gewoon weer je oude');
});

test('zonder internet of met een storing: er gaat niets naar de server dat iets verandert, en je blijft ingelogd', async () => {
  const n = begin(); n.antwoord = () => { throw new TypeError('Load failed') }; assert.deepEqual(await sb.wijzigWachtwoord('oud12345', 'nieuw2026'), { fout: 'server' });
  assert.deepEqual(await sb.vraagAdres('nieuw@x.nl', 'oud12345'), { fout: 'server' }); assert.ok(bewaard()); assert.equal(n.wachtwoord, 'oud12345');
});

test('je veranderde je adres op een ander toestel: je wachtwoord veranderen gaat met het nieuwe adres', async () => {
  const n = begin(); const oud = bewaard(); oud.user.email = 'vroeger@x.nl'; mem.set(S, JSON.stringify(oud));
  assert.deepEqual(await sb.wijzigWachtwoord('oud12345', 'nieuw2026'), { ok: true }); assert.equal(n.verzoeken.find(v => v.wat === 'token').body.email, 'anna@x.nl');
});

test('een ander adres: pas na de code verandert het, en dan heeft de sessie het nieuwe adres', async () => {
  const n = begin(); assert.deepEqual(await sb.vraagAdres('nieuw@x.nl', 'verkeerd1'), { fout: 'oud' }); assert.equal(n.adressen.nieuw, null, 'zonder wachtwoord geen mail');
  assert.deepEqual(await sb.vraagAdres('nieuw@x.nl', 'oud12345'), { ok: true }); assert.equal((await sb.sessieVan()).email, 'anna@x.nl', 'je oude adres werkt nog');
  assert.deepEqual(await sb.bevestigAdres('nieuw@x.nl', '00000000'), { fout: 'code' }); assert.equal((await sb.sessieVan()).email, 'anna@x.nl');
  assert.deepEqual(await sb.vraagAdres('nieuw@x.nl'), { ok: true }, 'de mail nog eens: zonder wachtwoord');
  assert.deepEqual(await sb.bevestigAdres('nieuw@x.nl', '12345678'), { ok: true, account: { id: 'acc-1', email: 'nieuw@x.nl' } }); assert.deepEqual(await sb.sessieVan(), { id: 'acc-1', email: 'nieuw@x.nl' });
});

test('een adres van een ander account, en een maildienst die eruit ligt', async () => {
  const n = begin(); assert.deepEqual(await sb.vraagAdres('bezet@x.nl', 'oud12345'), { fout: 'bezet' });
  const gewoon = n.antwoord; n.antwoord = v => (v.methode === 'PUT' ? json(500, { code: 500, msg: 'Error sending email change email' }) : gewoon(v)); assert.deepEqual(await sb.vraagAdres('nieuw@x.nl', 'oud12345'), { fout: 'mail' });
});

test('wil de server twee codes (double_confirm_changes), dan weet de app na de eerste dat er nog een moet', async () => {
  const n = begin(); n.adressen.dubbel = true; await sb.vraagAdres('nieuw@x.nl', 'oud12345'); assert.deepEqual(await sb.bevestigAdres('nieuw@x.nl', '12345678'), { ok: true, nog: true });
  assert.equal((await sb.sessieVan()).email, 'anna@x.nl'); assert.deepEqual(await sb.bevestigAdres('anna@x.nl', '12345678'), { ok: true, account: { id: 'acc-1', email: 'nieuw@x.nl' } });
});
