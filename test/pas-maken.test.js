// Een account maken met je filmpas (features/account/maken-*.js en features/filmpas/maken.js): wat klopt, wat er onthouden wordt als je naar je mail gaat, en hoe de
// pas op je account komt. Met een nep-Supabase; geen netwerk. Hoe het eruitziet en wat de knoppen doen, staat in de browserproef (tools/rooktest/filmpas.mjs).
import { mem } from './hulp/browser.js';
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

Object.assign(globalThis, { window: globalThis, BroadcastChannel: undefined, addEventListener() {}, removeEventListener() {} });
globalThis.fetch = async () => { throw new TypeError('geen netwerk in een test') };
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, filmpas: true, overzetten: false });
const { store } = await import('../src/core/store/index.js'), sessie = await import('../src/core/sessie.js'), auth = await import('../src/core/auth/supabase.js'), { onthoud } = await import('../src/core/auth/index.js');
const { bekendProfiel, vergeetProfiel } = await import('../src/core/gedeeld/profiel.js'), { store: { prefs } } = { store };
const L = await import('../src/features/account/logic.js'), M = await import('../src/features/account/maken-logic.js'), { C, leegPas, neemPas, omTeOnthouden } = await import('../src/features/account/maken-stand.js');
const { ANDERE_NAAM, bewaarPas, maakAf, pasWacht } = await import('../src/features/filmpas/maken.js'), { mijnKleur, zetKleur } = await import('../src/features/filmpas/logic.js'), { mijnNaam, zetWoorden } = await import('../src/features/profiel/mij-logic.js');

const NU = new Date(2026, 11, 31), P = L.P, NOOR = { naam: 'Noor Visser', gebruikersnaam: 'noorvisser', kleur: 4, openbaar: true }, limiet = { code: 'over_email_send_rate_limit', status: 429, message: 'For security purposes, you can only request this after 50 seconds.' };
/** Een server met inloggen en profielen. stuk(wat) → een fout, of niets. */
const nep = { gevraagd: [], profiel: null, stuk: () => null, sessie: null };
const zeg = (wat, ...rest) => { nep.gevraagd.push([wat, ...rest]); return nep.stuk(wat) ?? null };
const alsSessie = email => (nep.sessie = { user: { id: 'acc-1', email }, access_token: 'a', refresh_token: 'r' });
const client = {
  auth: {
    signUp: async v => { const error = zeg('signUp', v); return { data: error ? {} : { user: { id: 'acc-1' }, session: null }, error } },
    verifyOtp: async v => { const error = zeg('code', v); return { data: error ? {} : { session: alsSessie(v.email) }, error } }, updateUser: async v => ({ data: {}, error: zeg('zet', v) }),
    signInWithPassword: async v => { const error = zeg('in', v); return { data: error ? {} : { session: alsSessie(v.email) }, error } }, resend: async () => ({ error: zeg('opnieuw') }), resetPasswordForEmail: async () => ({ error: zeg('vergeten') }),
    signOut: async () => ({ error: null }), getSession: async () => ({ data: { session: nep.sessie } }), setSession: async () => ({ data: { session: nep.sessie }, error: null }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), getUser: async () => ({ data: { user: { id: 'acc-1' } }, error: null })
  },
  rpc: async (naam, v) => { const error = zeg(naam, v) || (naam === 'maak_profiel' && nep.profiel ? { code: 'P0001', message: 'al-profiel' } : null); if (error) return { data: null, error }; if (naam === 'maak_profiel') nep.profiel = { ...v, openbaar: true, code: 'kx4p7tqm' }; return { data: { ...nep.profiel }, error: null } },
  from: () => ({ select: () => ({ maybeSingle: async () => ({ data: nep.profiel && { ...nep.profiel }, error: zeg('lees') }) }),
    update: w => ({ eq: () => ({ select: () => ({ maybeSingle: async () => { const error = zeg('wijzig', w); if (!error) Object.assign(nep.profiel, w); return { data: error ? null : { ...nep.profiel }, error } } }) }) }) })
};
const wat = () => nep.gevraagd.map(g => g[0]), opToestel = () => [...mem.entries()].map(e => e.join(' ')).join('\n'), bezet = { code: 'P0001', message: 'naam-bezet' }, weg = { message: 'Failed to fetch' };
/** Alsof je de eerste twee stappen net invulde. */
const vul = (w = {}) => Object.assign(C, { naam: 'Noor Visser', gebruikersnaam: 'noorvisser', kleur: 4, dag: '14', maand: '3', jaar: '1998', oud: true }, w);
const V = { email: ' Noor@Test.invalid ', wachtwoord: 'film1234' };
/** Aanmelden, en verder naar de code, zoals de knop dat doet. */
async function aanvragen(w) { vul(w); const r = await M.stuur('gegevens', V); Object.assign(P, r.zet); L.kiesScherm(r.naar); return r }

before(async () => { await store.init(); await sessie.startSessie({ laad: async () => auth, server: () => nepServer({ user_id: 'acc-1' }) }) });
beforeEach(async () => {
  Object.assign(nep, { gevraagd: [], profiel: null, stuk: () => null, sessie: null }); auth.zetClientVoorTest(client); vergeetProfiel(); onthoud(null); for (const k of [...mem.keys()]) if (/^kb-(poort|soc)/.test(k)) mem.delete(k);
  leegPas(); Object.assign(P, { scherm: 'inloggen', basis: 'inloggen', email: '', wachtwoord: '', codeGoed: false, bezig: false }); await prefs.set('paskleur', null); await zetWoorden({ naam: '' });
});

// ---------- wat je invult ----------
test('je gebruikersnaam volgt je naam, tot je hem zelf kiest', () => {
  M.zetNaam('Noor Visser'); assert.equal(C.gebruikersnaam, 'noorvisser'); M.zetNaam('Zoë de Wit-Jansen'); assert.equal(C.gebruikersnaam, 'zoedewitjansen', 'accenten, spaties en streepjes eruit');
  M.zetGebruikersnaam('@Zoë_W!'); assert.equal(C.gebruikersnaam, 'zoe_w'); M.zetNaam('Zoë'); assert.equal(C.gebruikersnaam, 'zoe_w', 'die koos je zelf');
  M.zetGebruikersnaam(''); M.zetNaam('Zoë W'); assert.equal(C.gebruikersnaam, 'zoew', 'leeggemaakt: dan volgt hij weer');
  M.zetNaam('Wilhelmina van den Heuvel-Oosterbaan'); assert.equal(C.gebruikersnaam.length, 20); M.zetNaam('李小龙'); assert.equal(C.gebruikersnaam, '', 'daar valt niets van te maken: dan kies je er zelf een');
});

test('het eerste veld dat nog niet klopt zegt wat er mist', () => {
  const mis = v => M.eersteMist(v); assert.deepEqual(mis({ naam: ' ', gebruikersnaam: '' }), ['naam', { k: 'naam' }]); assert.deepEqual(mis({ naam: 'Noor', gebruikersnaam: '' }), ['gebruikersnaam', { k: 'gebruikersnaam' }]);
  assert.deepEqual(mis({ naam: 'Noor', gebruikersnaam: 'no' }), ['gebruikersnaam', { k: 'nog', n: 1 }]); assert.equal(mis({ naam: 'Noor', gebruikersnaam: 'noor' }), null);
  const ww = wachtwoord => mis({ email: 'noor@test.invalid', wachtwoord })?.[1]; assert.deepEqual(['', 'film', 'filmfilm', '12345678', 'film1234', 'film1234' + '🎬'.repeat(17)].map(ww), [{ k: 'wachtwoord' }, { k: 'nog', n: 4 }, { k: 'cijfer' }, { k: 'letter' }, undefined, { k: 'lang', n: 72 }]);
  assert.deepEqual(['', 'noor', 'noor@test'].map(email => mis({ email, wachtwoord: 'film1234' })[1].k), ['email', 'emailVorm', 'emailVorm']); assert.deepEqual(mis({ code: '1234' }), ['code', { k: 'code' }]);
});

test('je leeftijd: op je zestiende verjaardag ben je welkom, een dag eerder nog niet', () => {
  const l = (dag, maand, jaar, oud) => M.leeftijd({ dag, maand, jaar, oud }, NU);
  assert.deepEqual([l('31', '12', '2010'), l('1', '1', '2011'), l('14', '3', '1998'), l('14', '3', '2012')], ['goed', 'jong', 'goed', 'jong']);
  assert.deepEqual([l('31', '2', '1998'), l('29', '2', '1999'), l('0', '1', '1998'), l('1', '13', '1998'), l('1', '1', '1900'), l('1', '1', '2027')], Array(6).fill('fout'), 'die dag bestaat niet, of kan niet kloppen'); assert.equal(l('29', '2', '2000'), 'goed');
  assert.deepEqual([l('', '', ''), l('14', '3', '19'), l('14', '', '1998')], ['leeg', 'leeg', 'leeg']); assert.deepEqual([l('', '', '', true), l('14', '', '', true)], ['goed', 'leeg'], 'vroegen we het al, dan hoef je het niet nog eens in te vullen');
  assert.equal(M.welkomOp({ dag: '4', maand: '3', jaar: '2012' }), '2028-03-04'); assert.equal(M.welkomOp({ dag: '29', maand: '2', jaar: '2012' }), '2028-02-29');
});

// ---------- naar de server ----------
test('je account aanvragen: de server hoort alleen dat je 16 bent. Je geboortedatum gaat nergens heen, en daarna weet ook de app hem niet meer', async () => {
  assert.deepEqual(await M.stuur('gegevens', V), { naar: 'geboren' }, 'zonder leeftijd geen account'); assert.deepEqual(nep.gevraagd, []);
  const r = await aanvragen(); assert.deepEqual(r, { naar: 'code', zet: { wachtwoord: 'film1234' } }); const [[, v]] = nep.gevraagd;
  assert.deepEqual([v.email, Object.keys(v.options.data)], ['noor@test.invalid', ['leeftijd16_op']]); assert.match(v.options.data.leeftijd16_op, new RegExp('^' + new Date().toISOString().slice(0, 10)), 'de dag van nu, niet je geboortedag');
  assert.doesNotMatch(JSON.stringify(nep.gevraagd), /1998|Noor Visser|noorvisser/); assert.deepEqual([C.dag, C.maand, C.jaar], ['', '', '']);
});

test('naar je mail, en iOS sluit de app: hij gaat verder met je pas. Je wachtwoord en je geboortedatum staan nergens op het toestel', async () => {
  await aanvragen({ openbaar: false }); assert.equal(P.scherm, 'code'); assert.equal(L.inMaken(), true); assert.doesNotMatch(opToestel(), /film1234|1998|"dag"|"jaar"/);
  L.beginPoort(); assert.deepEqual([P.scherm, P.email, P.wachtwoord, L.inMaken()], ['code', 'noor@test.invalid', '', true]);
  assert.deepEqual([C.naam, C.gebruikersnaam, C.kleur, C.openbaar, C.oud, C.jaar], ['Noor Visser', 'noorvisser', 4, false, true, '']); assert.equal(M.leeftijd(), 'goed', 'terug naar een ander e-mailadres vraagt je leeftijd niet nog eens');
  assert.deepEqual(await L.verstuur('code', { code: '12345678', wachtwoord: 'nieuw2026' }), { klaar: true, fout: undefined }); assert.deepEqual([nep.profiel.gebruikersnaam, nep.profiel.openbaar], ['noorvisser', false]);
});

test('kapotte opslag: gewoon een codescherm zonder pas', () => {
  for (const pas of [null, 'x', {}, { naam: 'Noor' }, { naam: 'Noor', gebruikersnaam: 'no' }, { naam: '', gebruikersnaam: 'noor' }, { naam: 5, gebruikersnaam: 'noor' }]) { leegPas(); neemPas(pas, 'noor@test.invalid'); assert.equal(omTeOnthouden('noor@test.invalid'), undefined, JSON.stringify(pas)) }
  neemPas({ naam: 'Noor', gebruikersnaam: 'Noor', kleur: 99, openbaar: 'ja' }, 'Noor@Test.invalid'); assert.deepEqual(omTeOnthouden('noor@test.invalid'), { naam: 'Noor', gebruikersnaam: 'noor', kleur: 1, openbaar: true });
});

test('de pas is alleen voor het account dat je net aanvroeg: log je in met een oud account, dan verandert daar niets aan', async () => {
  await aanvragen(); L.kiesScherm('inloggen'); nep.gevraagd = []; assert.deepEqual(await L.verstuur('inloggen', { email: 'oud@test.invalid', wachtwoord: 'film1234' }), { klaar: true });
  assert.deepEqual([wat(), pasWacht(), nep.profiel, mijnKleur()], [['in'], null, null, 1]);
  // en ook niet als dat oude account hetzelfde adres heeft: dan kwam er geen code, en kies je 'Wachtwoord vergeten'
  onthoud(null); await aanvragen(); L.kiesScherm('vergeten'); P.email = 'noor@test.invalid'; const r = await L.verstuur('vergeten', { email: 'noor@test.invalid' }); L.kiesScherm(r.naar); assert.equal(L.inMaken(), false);
  nep.gevraagd = []; assert.deepEqual(await L.verstuur('nieuw', { code: '12345678', wachtwoord: 'nieuw2026' }), { klaar: true }); assert.ok(!wat().includes('maak_profiel')); assert.equal(pasWacht(), null);
});

test('inloggen met een adres dat nog niet bevestigd is, zonder pas in de maak: het gewone codescherm', async () => {
  nep.stuk = w => (w === 'in' ? { code: 'email_not_confirmed', status: 400 } : null); const r = await L.verstuur('inloggen', { email: 'noor@test.invalid', wachtwoord: 'film1234' }); L.kiesScherm(r.naar); assert.deepEqual([P.scherm, L.inMaken()], ['code', false]);
  // was dat net jouw aanvraag, dan hoort je pas er nog bij
  leegPas(); nep.stuk = () => null; await aanvragen(); L.kiesScherm('inloggen'); P.email = 'Noor@test.invalid'; L.kiesScherm('code'); assert.equal(L.inMaken(), true);
});

test('er is net al een code gestuurd: door naar die code, met de pas', async () => { nep.stuk = w => (w === 'signUp' ? limiet : null); const r = await aanvragen(); assert.equal(r.naar, 'code'); assert.equal(L.inMaken(), true) });

test('staat de vlag uit, dan is alles zoals het was', async () => {
  flags.filmpas = false; try { L.kiesScherm('registreren'); assert.equal(L.inMaken(), false); vul(); const r = await L.verstuur('registreren', { ...V, leeftijd16: true }); L.kiesScherm(r.naar); assert.equal(L.inMaken(), false); nep.gevraagd = [];
    assert.deepEqual(await L.verstuur('code', { code: '12345678', wachtwoord: 'film1234' }), { klaar: true }); assert.ok(!wat().includes('maak_profiel')) } finally { flags.filmpas = true }
});

// ---------- de pas op je account ----------
test('de code klopt: je naam en je kleur staan in de app, en je profiel op de server', async () => {
  await aanvragen(); nep.gevraagd = []; assert.deepEqual(await L.verstuur('code', { code: '1234 5678' }), { klaar: true, fout: undefined });
  assert.deepEqual(nep.gevraagd.filter(g => g[0] === 'maak_profiel').map(g => g[1]), [{ gebruikersnaam: 'noorvisser', weergavenaam: 'Noor Visser' }]); assert.ok(!wat().includes('wijzig'), 'openbaar is hij al');
  assert.deepEqual([mijnNaam(), mijnKleur(), pasWacht(), mem.has('kb-poort')], ['Noor Visser', 4, null, false]);
});

test('je naam is bezet: je account is er, je kiest een andere, en de rest hoef je niet opnieuw te doen', async () => {
  await aanvragen(); nep.stuk = w => (w === 'maak_profiel' ? bezet : null); assert.deepEqual(await L.verstuur('code', { code: '12345678' }), { klaar: true, fout: 'naam-bezet' });
  assert.deepEqual([pasWacht().fout, mijnNaam()], ['naam-bezet', 'Noor Visser']); assert.equal(M.andereNaam('naam-bezet'), 'gebruikersnaam'); assert.equal(M.andereNaam('weergavenaam'), 'naam'); assert.equal(M.andereNaam('offline'), ''); assert.ok(ANDERE_NAAM.every(f => M.andereNaam(f)));
  nep.stuk = () => null; nep.gevraagd = []; assert.deepEqual(await maakAf(), { fout: 'naam-bezet' }, 'vanzelf nog eens dezelfde naam vragen heeft geen zin'); assert.deepEqual(nep.gevraagd, []);
  C.gebruikersnaam = 'noor_v'; assert.deepEqual(await M.stuur('naam', {}), { klaar: true }); assert.deepEqual([nep.profiel.gebruikersnaam, pasWacht()], ['noor_v', null]);
});

test('geen internet vlak na de code: de app in, en je pas komt later vanzelf op je account. Ook \'Alleen vrienden\'', async () => {
  await aanvragen({ openbaar: false }); nep.stuk = w => (w === 'maak_profiel' ? weg : null); const r = await L.verstuur('code', { code: '12345678' }); assert.equal(r.klaar, true); assert.equal(M.andereNaam(r.fout), '', 'daar kun jij niets aan doen');
  assert.deepEqual([pasWacht().gebruikersnaam, pasWacht().hier, !!pasWacht().gemaakt], ['noorvisser', true, false]);
  nep.stuk = w => (w === 'wijzig' ? weg : null); assert.ok((await maakAf()).fout); assert.deepEqual([nep.profiel.openbaar, pasWacht().gemaakt], [true, true], 'zolang dit niet lukt, is het nog niet klaar');
  nep.stuk = () => null; nep.gevraagd = []; assert.deepEqual(await maakAf(), { ok: true }); assert.deepEqual([wat(), nep.profiel.openbaar, pasWacht()], [['wijzig'], false, null]); assert.deepEqual(await maakAf(), { ok: true }); assert.deepEqual(wat(), ['wijzig'], 'klaar is klaar');
});

test('het lukte wel, maar het antwoord kwam niet aan: geen tweede profiel, en \'Alleen vrienden\' komt er alsnog', async () => {
  onthoud({ id: 'acc-1', email: 'noor@test.invalid' }); nep.profiel = { gebruikersnaam: 'noorvisser', weergavenaam: 'Noor Visser', openbaar: true }; assert.deepEqual(await maakAf({ ...NOOR, openbaar: false }), { ok: true }); assert.deepEqual([nep.profiel.openbaar, pasWacht()], [false, null]);
});

test('je maakte er intussen een op een ander toestel: die blijft zoals hij is', async () => {
  onthoud({ id: 'acc-1', email: 'noor@test.invalid' }); nep.profiel = { gebruikersnaam: 'noor_v', weergavenaam: 'Noor', openbaar: true }; assert.deepEqual(await maakAf({ ...NOOR, openbaar: false }), { ok: true });
  assert.deepEqual([nep.profiel, pasWacht(), bekendProfiel().gebruikersnaam], [{ gebruikersnaam: 'noor_v', weergavenaam: 'Noor', openbaar: true }, null, 'noor_v']); assert.ok(!wat().includes('wijzig'));
});

test('intussen is er iemand anders ingelogd: die krijgt jouw pas niet', async () => {
  onthoud({ id: 'acc-1', email: 'noor@test.invalid' }); bewaarPas(NOOR); nep.stuk = w => { if (w === 'maak_profiel') onthoud({ id: 'acc-2', email: 'bob@test.invalid' }) };
  const klaag = console.error; console.error = () => {}; try { assert.deepEqual(await maakAf(), { fout: 'onbekend' }) } finally { console.error = klaag }
  assert.equal(pasWacht(), null, 'bij Bob wacht er niets'); onthoud({ id: 'acc-1', email: 'noor@test.invalid' }); assert.equal(pasWacht().gebruikersnaam, 'noorvisser', 'bij Noor nog wel');
});

test('twee keer tegelijk vragen is één keer maken, en een kleur die je later koos blijft', async () => {
  onthoud({ id: 'acc-1', email: 'noor@test.invalid' }); const [a, b] = await Promise.all([maakAf(NOOR), maakAf()]); assert.deepEqual([a, b, wat().filter(w => w === 'maak_profiel').length], [{ ok: true }, { ok: true }, 1]);
  nep.profiel = null; vergeetProfiel(); nep.stuk = w => (w === 'maak_profiel' ? weg : null); await maakAf(NOOR); await zetKleur(6); nep.stuk = () => null; await maakAf(); assert.equal(mijnKleur(), 6);
});
