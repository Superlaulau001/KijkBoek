// Fase 1, deel 4: inloggen. Foutsoorten van Supabase, de controles van de inlogpoort, en de sessie van begin tot eind
// (core/sessie.js) met een nep-Supabase en de nep-server: poort → inloggen → sync → uitloggen. Geen netwerk.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, visibilityState: 'visible' };
mem.set('kb-docs', JSON.stringify([{ key: 'm550', id: 550, t: 'Fight Club', rating: 80, watch: false, logs: [{ d: '2026-12-01', r: 80, at: 1 }] }]));

const { flags } = await import('../src/flags.js');
flags.accounts = true; flags.overzetten = false;
const { foutSoort, logIn, nieuwWachtwoord, stuurOpnieuw, vraagCode, zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const { controleer } = await import('../src/features/account/logic.js');
const { store } = await import('../src/core/store/index.js');
const sessie = await import('../src/core/sessie.js');
const verborgenTmdb = await import('../src/core/moderatie/verborgen.js');
let vergeten = 0;
sessie.bijUitloggen(() => { vergeten += 1 });
sessie.bijUitloggen(() => { throw new Error('kapotte haak') });   // mag de rest niet tegenhouden

const server = nepServer({ user_id: 'acc-1' });
let poorten = 0, afmelden = null, uitgelogd = 0;
const nepSb = {
  // alleen wat 'Mijn gegevens downloaden' voor je profiel, vrienden en blokkades vraagt (de sync gebruikt de nep-server)
  geefClient: () => ({
    from: () => ({ select: () => ({ maybeSingle: async () => ({ data: { gebruikersnaam: 'film_fan', code: 'abcdefgh' }, error: null }) }) }),
    rpc: async naam => ({ data: naam === 'vrienden' ? [{ gebruikersnaam: 'bob_kijkt', weergavenaam: 'Bob', status: 'vrienden', sinds: '2026-12-12T10:00:00Z' }]
      : naam === 'mijn_quiz' ? { gouden_stoel: null, akkoord: { spelregels: 1 }, quizzen: [], gewonnen: [], kaartjes: [] } : naam === 'mijn_moderatie' ? { geschorst_sinds: null, verborgen: [], meldingen_over_jou: [] } : [], error: null })
  }),
  bijAfgemeld: fn => { afmelden = fn; return () => {} },
  ruimSessie() {}, bestaatNog: async () => null, sessieVan: async () => ({ id: 'acc-1' }),
  logUit: async () => { uitgelogd++; return { ok: true } },
  verwijderAntwoord: { ok: true },
  async verwijderAccount() { return this.verwijderAntwoord },
  accountInfo: async () => ({ id: 'acc-1', email: 'test@voorbeeld.nl', aangemaakt: '2026-12-10T18:00:00Z', leeftijd16_op: '2026-12-10T18:00:00Z' })
};
let poort = [];   // wat de poort achter elkaar liet zien
sessie.opPoort(w => { poort.push(w); if (!w.bezig) poorten++ });
const recs = () => JSON.parse(mem.get('kb3-films') || '[]');

before(async () => { await store.init(); });

test('foutSoort: Supabase-fouten → korte soorten voor het scherm', () => {
  assert.equal(foutSoort({ code: 'invalid_credentials', status: 400 }), 'gegevens');
  assert.equal(foutSoort({ code: 'email_not_confirmed' }), 'niet-bevestigd');
  assert.equal(foutSoort({ code: 'weak_password' }), 'zwak');
  assert.equal(foutSoort({ code: 'otp_expired' }), 'code');
  assert.equal(foutSoort({ code: 'over_email_send_rate_limit', status: 429 }), 'te-vaak');
  // verzoek kwam niet terug: alleen 'offline' als het toestel offline is, anders lag het aan de server
  const echt = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const zetOnline = onLine => Object.defineProperty(globalThis, 'navigator', { value: { onLine }, configurable: true, writable: true });
  try {
    zetOnline(false);
    assert.equal(foutSoort({ name: 'AuthRetryableFetchError', status: 0 }), 'offline');
    assert.equal(foutSoort({ message: 'Load failed' }), 'offline');   // Safari zonder netwerk
    zetOnline(true);
    assert.equal(foutSoort({ message: 'Load failed' }), 'server');    // iPhone: 500 zonder CORS-kop (mailserver weigerde)
    assert.equal(foutSoort({ name: 'AuthRetryableFetchError', status: 503 }), 'server');
  } finally { if (echt) Object.defineProperty(globalThis, 'navigator', echt); else delete globalThis.navigator }
  assert.equal(foutSoort({ code: 'unexpected_failure', status: 500 }), 'server');
  // de maildienst lag eruit (23 december 2026, Brevo): dan is er niets mis met wat je invulde, en helpt een kwartier wachten
  assert.equal(foutSoort({ code: 'unexpected_failure', status: 500, message: 'Error sending recovery email' }), 'mail');
  assert.equal(foutSoort({ code: 'unexpected_failure', status: 500, message: 'Error sending confirmation email' }), 'mail');
  assert.equal(foutSoort({ code: 'iets_nieuws', status: 400 }), 'onbekend');
  assert.equal(foutSoort(null), null);
});

test('wachtwoord vergeten en de code opnieuw: gaat er bij de server iets mis, dan is het de mail', async () => {
  let antwoord; const auth = { resetPasswordForEmail: async () => antwoord(), resend: async () => antwoord(), signInWithPassword: async () => antwoord() };
  zetClientVoorTest({ auth });
  try {
    antwoord = () => ({ error: { status: 500, message: 'x' } });
    assert.deepEqual([await vraagCode('a@b.nl'), await stuurOpnieuw('a@b.nl'), await logIn('a@b.nl', 'x')], [{ fout: 'mail' }, { fout: 'mail' }, { fout: 'server' }]);
    antwoord = () => { throw new TypeError('Load failed') };   // Safari: het antwoord van de server is niet te lezen
    assert.deepEqual(await vraagCode('a@b.nl'), { fout: 'mail' });
    antwoord = () => ({ error: { status: 429, code: 'over_email_send_rate_limit' } });
    assert.deepEqual(await vraagCode('a@b.nl'), { fout: 'te-vaak' });
    antwoord = () => ({ data: {}, error: null });
    assert.deepEqual(await vraagCode('a@b.nl'), { ok: true });
  } finally { zetClientVoorTest(null) }
});

test('controleer: vóór versturen (e-mail, wachtwoord 8+ met letters en cijfers, 16+, code)', () => {
  assert.equal(controleer('inloggen', { email: 'a@b', wachtwoord: 'x' }), 'email');
  assert.equal(controleer('inloggen', { email: 'a@b.nl', wachtwoord: '' }), 'leeg');
  assert.equal(controleer('inloggen', { email: ' a@b.nl ', wachtwoord: 'x' }), null);
  assert.equal(controleer('registreren', { email: 'a@b.nl', wachtwoord: 'kort1', leeftijd16: true }), 'zwak');
  assert.equal(controleer('registreren', { email: 'a@b.nl', wachtwoord: 'alleenletters', leeftijd16: true }), 'zwak');
  assert.equal(controleer('registreren', { email: 'a@b.nl', wachtwoord: 'film1234', leeftijd16: false }), 'leeftijd');
  assert.equal(controleer('registreren', { email: 'a@b.nl', wachtwoord: 'film1234', leeftijd16: true }), null);
  assert.equal(controleer('code', { code: '12 34' }), 'codevorm');
  assert.equal(controleer('code', { code: '123 456' }), null);
  assert.equal(controleer('nieuw', { code: '12345678', wachtwoord: 'nieuw2026' }), null);
  assert.equal(controleer('code', { code: '123456', wachtwoord: 'kort1' }), 'zwak', 'staat er een wachtwoordveld bij de code, dan telt dat ook');
  assert.equal(controleer('code', { code: '12', wachtwoord: 'kort1' }), 'codevorm', 'eerst het bovenste veld');
});

test('opstarten zonder account: de poort, en de sync start niet', async () => {
  await sessie.startSessie({ laad: async () => nepSb, server: () => server });
  assert.equal(poorten, 1);
  assert.equal(store.status().gebruiker, 'lokaal');
  assert.equal(server.tabellen.films.size, 0);
});

test('inloggen zonder overzetten: leeg account, je lokale films blijven apart staan', async () => {
  await sessie.naInloggen({ id: 'acc-1', email: 'test@voorbeeld.nl' });
  assert.equal(store.status().gebruiker, 'acc-1');
  assert.equal(store.films.all().length, 0);
  assert.deepEqual(JSON.parse(mem.get('kb-account')), { id: 'acc-1', email: 'test@voorbeeld.nl' });
  assert.ok(recs().some(r => r.user_id === 'lokaal' && r.key === 'm550'), 'lokale film nog op het toestel');
  assert.equal(sessie.ingelogd().email, 'test@voorbeeld.nl');
});

test('bewaren gaat naar de server; uitloggen zonder netwerk waarschuwt eerst', async () => {
  await store.films.put({ key: 'm13', id: 13, t: 'Forrest Gump', custom: false, rating: 70, watch: false, logs: [] });
  await store.syncNu();
  assert.equal([...server.tabellen.films.values()][0].key, 'm13');
  await store.films.put({ key: 'm13', id: 13, t: 'Forrest Gump', custom: false, rating: 90, watch: false, logs: [] });
  server.zetOffline(true);
  const r = await sessie.uitloggen();
  assert.equal(r.nietVerstuurd, 1); assert.equal(uitgelogd, 0);
  assert.equal(store.status().gebruiker, 'acc-1', 'nog ingelogd');
});

test('toch uitloggen: alles van het account van het toestel, de lokale films blijven, de poort komt terug', async () => {
  verborgenTmdb.verberg('a'.repeat(24));
  poort = []; const r = await sessie.uitloggen({ toch: true });
  assert.deepEqual(poort, [{ bewust: true, bezig: 'uitloggen' }, { bewust: true, bericht: '' }], 'de poort staat er meteen, het formulier pas als alles weg is');
  assert.deepEqual(r, { ok: true }); assert.equal(uitgelogd, 1); assert.equal(poorten, 2);
  assert.equal(vergeten, 1, 'de features vergeten hun sociale geheugen');
  assert.equal(verborgenTmdb.isVerborgen('a'.repeat(24)), false, 'zelf verborgen TMDB-reviews horen niet bij het volgende account');
  assert.equal(mem.get('kb-account'), undefined); assert.equal(mem.get('kb-sync-acc-1-reserve'), undefined);
  assert.ok(!recs().some(r => r.user_id === 'acc-1'), 'niets van acc-1 meer op het toestel');
  assert.ok(recs().some(r => r.user_id === 'lokaal'), 'lokale films staan er nog');
  assert.equal(store.status().gebruiker, 'lokaal');
  server.zetOffline(false);
});

test('opnieuw inloggen: de films komen terug van de server', async () => {
  await sessie.naInloggen({ id: 'acc-1', email: 'test@voorbeeld.nl' });
  await store.syncNu();
  assert.equal(store.films.get('m13').rating, 70, 'de versie die de server had');
});

test('Supabase raakt de sessie kwijt: poort, niets gewist', async () => {
  afmelden();
  assert.equal(poorten, 3); assert.equal(mem.get('kb-account'), undefined);
  assert.ok(recs().some(r => r.user_id === 'acc-1'), 'gegevens blijven (gaan mee na opnieuw inloggen)');
});

test('met flags.overzetten: inloggen zet de lokale films over naar het account', async () => {
  flags.overzetten = true;
  await sessie.naInloggen({ id: 'acc-1', email: 'test@voorbeeld.nl' });
  assert.ok(store.films.get('m550'), 'Fight Club staat nu in het account');
  assert.ok(!recs().some(r => r.user_id === 'lokaal'), 'geen lokale records meer');
  await store.syncNu();
  assert.ok([...server.tabellen.films.values()].some(r => r.key === 'm550'));
  flags.overzetten = false;
});

test('wachtwoord vergeten: code goed maar wachtwoord afgewezen → tweede poging zonder code (die werkt maar één keer)', async () => {
  const log = [];
  let updateFout = { code: 'same_password', status: 422 };
  zetClientVoorTest({ auth: {
    verifyOtp: async a => { log.push('verify:' + a.token); return { data: { session: { user: { id: 'acc-9', email: 'x@y.nl' } } }, error: null } },
    updateUser: async () => { log.push('update'); return updateFout ? { data: {}, error: updateFout } : { data: { user: { id: 'acc-9', email: 'x@y.nl' } }, error: null } },
    getSession: async () => ({ data: { session: { access_token: 'at', refresh_token: 'rt' } } }),
    setSession: async s => { log.push('sessie:' + s.refresh_token); return { data: { session: { user: { id: 'acc-9', email: 'x@y.nl' } } }, error: null } }
  } });
  const een = await nieuwWachtwoord('x@y.nl', '123456', 'oud12345');
  assert.deepEqual(een, { fout: 'zelfde', codeGoed: true });
  updateFout = null;
  const twee = await nieuwWachtwoord('x@y.nl', '', 'nieuw2026', { codeAlGoed: true });
  assert.deepEqual(twee, { ok: true, account: { id: 'acc-9', email: 'x@y.nl' } });
  assert.deepEqual(log, ['verify:123456', 'update', 'update', 'sessie:rt'], 'de code is maar één keer gebruikt, en je bent pas ingelogd als het wachtwoord staat');
  zetClientVoorTest(null);
});

test('uitloggen terwijl er nog een sync-ronde loopt: daarna staat er niets meer van het account op het toestel', async () => {
  assert.equal(store.status().gebruiker, 'acc-1');
  await store.films.put({ key: 'm680', id: 680, t: 'Pulp Fiction', custom: false, rating: 90, watch: false, logs: [] });
  server.voorStuur(() => new Promise(r => setTimeout(r, 30)));   // trage server: de ronde loopt nog als het wissen begint
  const ronde = store.syncNu();
  await new Promise(r => setTimeout(r, 5));
  await store.wisAccount();
  await ronde;
  assert.ok(!recs().some(r => r.user_id === 'acc-1'), 'de ronde schreef niets terug na het wissen');
  assert.equal(mem.get('kb-sync-acc-1-reserve'), undefined, 'geen cursors teruggeschreven');
  server.voorStuur(null);
});

test('alles wissen met een account: op de server en hier weg, je blijft ingelogd, en daarna gewoon verder', async () => {
  await sessie.naInloggen({ id: 'acc-1', email: 'test@voorbeeld.nl' });
  await store.films.put({ key: 'm11', id: 11, t: 'Star Wars', custom: false, rating: 90, watch: false, logs: [] });
  await store.syncNu();
  assert.ok(server.tabellen.films.size > 0);
  mem.set('kb-adopt-kopie', JSON.stringify({ account: 'acc-1', at: Date.now(), aantal: { films_v3: 99 }, records: {} }));
  const r = await sessie.wisAllesAccount();
  assert.deepEqual(r, { ok: true });
  assert.equal(server.tabellen.films.size, 0, 'server leeg');
  assert.equal(store.films.all().length, 0, 'scherm leeg');
  assert.ok(!recs().some(x => x.user_id === 'acc-1'), 'toestel leeg');
  assert.equal(store.status().gebruiker, 'acc-1', 'nog ingelogd');
  assert.ok(JSON.parse(mem.get('kb-sync-acc-1-reserve')).gewist.at, 'dit toestel onthoudt zijn eigen wissen');
  assert.equal(mem.get('kb-adopt-kopie'), undefined, 'ook de kopie van vóór het overzetten is weg');
  await store.films.put({ key: 'm12', id: 12, t: 'Nieuw', custom: false, rating: 80, watch: false, logs: [] });
  await store.syncNu();
  assert.ok(store.films.get('m12'), 'niet opnieuw gewist door de eigen gewist_op');
  assert.deepEqual([...server.tabellen.films.values()].map(f => f.key), ['m12']);
});

test('alles wissen zonder netwerk: niets gewist, sync loopt daarna weer', async () => {
  server.zetOffline(true);
  const r = await sessie.wisAllesAccount();
  assert.ok(r.fout); assert.ok(store.films.get('m12'), 'niets weg');
  server.zetOffline(false);
  await store.films.put({ key: 'm13', id: 13, t: 'Forrest Gump', custom: false, rating: 70, watch: false, logs: [] });
  await store.syncNu();
  assert.ok([...server.tabellen.films.values()].some(f => f.key === 'm13'), 'sync is weer gestart');
});

test('alles wissen lukte op de server, maar het antwoord kwam niet: nooit "er is niets gewist"', async () => {
  const { wisAlles, stand } = server; let daarna = () => {};
  server.wisAlles = async () => { await wisAlles(); daarna(); throw new TypeError('Load failed') };
  const vul = async () => { await store.films.put({ key: 'm14', id: 14, t: 'Elf', custom: false, rating: 70, watch: false, logs: [] }); await store.syncNu(); assert.ok(server.tabellen.films.size) };
  try {
    await vul(); assert.deepEqual(await sessie.wisAllesAccount(), { ok: true }, 'de server zegt dat het gelukt is'); assert.equal(store.films.all().length, 0);
    await vul(); daarna = () => { server.stand = async () => { throw new TypeError('Load failed') } };
    assert.deepEqual(await sessie.wisAllesAccount(), { fout: 'onzeker' }); assert.ok(store.films.get('m14'), 'hier nog niet gewist'); assert.equal(server.tabellen.films.size, 0);
    server.stand = stand; await store.syncNu(); assert.equal(store.films.all().length, 0, 'dat doet de volgende ronde');
    server.stand = async () => { throw new TypeError('Load failed') }; let gevraagd = 0; server.wisAlles = async () => { gevraagd++ };
    assert.deepEqual([(await sessie.wisAllesAccount()).fout, gevraagd], ['mislukt', 0], 'geen verbinding: er is zeker niets gewist');
  } finally { Object.assign(server, { wisAlles, stand }) }
  for (const id of [12, 13]) await store.films.put({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: 80, watch: false, logs: [] }); await store.syncNu();
});

test('mijn gegevens: alles uit de app plus de accountgegevens; volledig als alles verstuurd is', async () => {
  const d = await sessie.mijnGegevens();
  assert.equal(d.volledig, true);
  assert.equal(d.account.email, 'test@voorbeeld.nl'); assert.ok(d.account.leeftijd16_op);
  assert.deepEqual(d.films.map(f => f.key).sort(), ['m12', 'm13']);
  assert.equal(d.versie, 2);
  assert.equal(d.profiel.gebruikersnaam, 'film_fan', 'je profiel (fase 2) gaat mee');
  assert.deepEqual(d.vrienden.map(v => v.gebruikersnaam), ['bob_kijkt'], 'je vrienden (fase 2) gaan mee');
  assert.deepEqual(d.geblokkeerd, [], 'en wie je hebt geblokkeerd');
  assert.deepEqual(d.moderatie, { geschorst_sinds: null, verborgen: [], meldingen_over_jou: [] }, 'en wat de moderatie over je bewaart');
  assert.deepEqual(d.filmquiz.akkoord, { spelregels: 1 }, 'en de filmquiz');
});

test('mijn gegevens zonder internet, met iets dat nog niet verstuurd is: de download zegt dat hij niet volledig is', async () => {
  server.zetOffline(true); await store.films.put({ key: 'm12', id: 12, t: 'Nieuw', custom: false, rating: 88, watch: false, logs: [] });
  const d = await sessie.mijnGegevens({ wacht: 50 }); assert.equal(d.volledig, false); assert.equal(d.films.find(f => f.key === 'm12').rating, 88, 'maar hij staat er wel in');
  server.zetOffline(false); await store.syncNu(); assert.equal((await sessie.mijnGegevens()).volledig, true);
});

test('mijn gegevens terwijl het ophalen bij de server mislukt: niet volledig, ook al is alles verstuurd', async () => {
  const { haal } = server; server.haal = async () => { throw new TypeError('Load failed') };
  try { assert.equal(store.status().nietVerstuurd, 0); assert.equal((await sessie.mijnGegevens()).volledig, false) } finally { server.haal = haal }
  assert.equal((await sessie.mijnGegevens()).volledig, true);
  // stonden je films hier nog niet (nieuw toestel), dan ook niet
  server.haal = () => new Promise(r => setTimeout(r, 300, [])); try { assert.equal((await sessie.mijnGegevens({ wacht: 30 })).volledig, false, 'te traag') } finally { server.haal = haal; await store.syncNu() }
});

test('account verwijderen mislukt: er verandert niets', async () => {
  nepSb.verwijderAntwoord = { fout: 'mislukt' }; nepSb.bestaatNog = async () => true;
  const r = await sessie.verwijderAccount();
  assert.deepEqual(r, { fout: 'mislukt' }); assert.equal(mem.get('kb-verwijderen'), undefined);
  assert.equal(store.status().gebruiker, 'acc-1'); assert.ok(mem.get('kb-account')); assert.ok(store.films.get('m12'));
  await store.films.put({ key: 'm14', id: 14, t: 'Verder', custom: false, rating: 70, watch: false, logs: [] }); await store.syncNu();
  assert.ok([...server.tabellen.films.values()].some(f => f.key === 'm14'), 'de sync loopt weer');
});

test('account verwijderen zonder duidelijk antwoord: niet doen alsof er niets gebeurd is, en later nakijken', async () => {
  nepSb.verwijderAntwoord = { fout: 'mislukt' }; nepSb.bestaatNog = async () => null; const p = poorten;
  assert.deepEqual(await sessie.verwijderAccount(), { fout: 'onzeker' }); assert.equal(mem.get('kb-verwijderen'), 'acc-1'); assert.equal(poorten, p);
  assert.equal(store.status().gebruiker, 'acc-1', 'je kunt gewoon verder');
  nepSb.verwijderAntwoord = { fout: 'niet-ingelogd' }; assert.deepEqual(await sessie.verwijderAccount(), { fout: 'niet-ingelogd' });
  // de app gaat dicht en weer open. Het account bestaat nog: gewoon verder
  const start = () => sessie.startSessie({ laad: async () => nepSb, server: () => server });
  nepSb.bestaatNog = async () => true; await start(); assert.equal(mem.get('kb-verwijderen'), undefined); assert.deepEqual([store.status().gebruiker, poorten], ['acc-1', p]);
});

test('het account blijkt bij het opstarten echt weg: alles van het toestel, en de poort zegt waarom', async () => {
  mem.set('kb-verwijderen', 'acc-1'); nepSb.bestaatNog = async () => false; poort = [];
  await sessie.startSessie({ laad: async () => nepSb, server: () => server });
  assert.deepEqual(poort, [{ bewust: true, bezig: 'verwijderen' }, { bewust: true, bericht: 'verwijderd' }]);
  assert.ok(!recs().some(x => x.user_id === 'acc-1')); assert.deepEqual([mem.get('kb-account'), mem.get('kb-verwijderen')], [undefined, undefined]);
});

test('het antwoord op verwijderen raakt kwijt, maar het account is weg: gewoon verwijderd', async () => {
  await sessie.naInloggen({ id: 'acc-1', email: 'test@voorbeeld.nl' }); nepSb.verwijderAntwoord = { fout: 'mislukt' }; nepSb.bestaatNog = async () => false; poort = [];
  assert.deepEqual(await sessie.verwijderAccount(), { ok: true }); assert.equal(poort.at(-1).bericht, 'verwijderd'); assert.equal(store.status().gebruiker, 'lokaal');
});

test('na het verwijderen is ook de sessie weg: de poort zegt dat het account waarschijnlijk weg is', async () => {
  await sessie.naInloggen({ id: 'acc-1', email: 'test@voorbeeld.nl' }); nepSb.verwijderAntwoord = { fout: 'mislukt' }; nepSb.bestaatNog = async () => null; nepSb.sessieVan = async () => false; poort = [];
  assert.deepEqual(await sessie.verwijderAccount(), { ok: true }); await new Promise(r => setTimeout(r, 20));
  assert.equal(poort.at(-1).bericht, 'misschienVerwijderd'); assert.deepEqual([mem.get('kb-account'), mem.get('kb-verwijderen')], [undefined, undefined]);
  // en als Supabase het later pas meldt
  nepSb.sessieVan = async () => ({ id: 'acc-1' }); await sessie.naInloggen({ id: 'acc-1', email: 'test@voorbeeld.nl' }); await sessie.verwijderAccount(); poort = [];
  afmelden(); await new Promise(r => setTimeout(r, 20)); assert.equal(poort.at(-1).bericht, 'misschienVerwijderd');
  await sessie.naInloggen({ id: 'acc-1', email: 'test@voorbeeld.nl' }); assert.equal(mem.get('kb-verwijderen'), undefined);
  nepSb.verwijderAntwoord = { ok: true };
});

test('account verwijderen zonder internet: er wordt niets verstuurd', async () => {
  const echt = Object.getOwnPropertyDescriptor(globalThis, 'navigator'), verstuurd = nepSb.verwijderAccount; let n = 0; nepSb.verwijderAccount = async () => { n++; return { ok: true } };
  Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true, writable: true });
  try { assert.deepEqual(await sessie.verwijderAccount(), { fout: 'offline' }) } finally { if (echt) Object.defineProperty(globalThis, 'navigator', echt); else delete globalThis.navigator; nepSb.verwijderAccount = verstuurd }
  assert.deepEqual([n, mem.get('kb-verwijderen'), store.status().gebruiker], [0, undefined, 'acc-1']);
});

test('account verwijderen: weg van het toestel, uitgelogd, de poort', async () => {
  const p = poorten, echt = nepSb.logUit; let uitgelogd = 0; nepSb.logUit = async () => { uitgelogd++; return { ok: true } };
  // een verse kopie met meer films dan het account heeft: bij uitloggen zou die blijven, bij verwijderen gaat hij altijd mee
  mem.set('kb-adopt-kopie', JSON.stringify({ account: 'acc-1', at: Date.now(), aantal: { films_v3: 99 }, records: {} }));
  const r = await sessie.verwijderAccount().finally(() => { nepSb.logUit = echt });
  assert.deepEqual(r, { ok: true }); assert.equal(uitgelogd, 1, 'ook de sessie van het toestel: anders blijf je ingelogd op een account dat niet meer bestaat');
  assert.equal(poorten, p + 1); assert.equal(mem.get('kb-account'), undefined);
  assert.ok(!recs().some(x => x.user_id === 'acc-1')); assert.equal(mem.get('kb-sync-acc-1-reserve'), undefined);
  assert.equal(mem.get('kb-adopt-kopie'), undefined, 'kopie van het verwijderde account ook weg');
  assert.equal(store.status().gebruiker, 'lokaal');
});

test('uitloggen met alles al verstuurd: niet wachten op de server, ook niet als die blijft hangen', async () => {
  await sessie.naInloggen({ id: 'acc-1', email: 'test@voorbeeld.nl' }); await store.syncNu(); assert.equal(store.status().nietVerstuurd, 0);
  const t = Date.now(), n = server.keerGestuurd;
  assert.deepEqual(await sessie.uitloggen(), { ok: true }); assert.equal(server.keerGestuurd, n); assert.ok(Date.now() - t < 1000);
});

test('uitloggen terwijl versturen blijft hangen: eerst de waarschuwing, en na de tweede tik niet nog eens lang wachten', async () => {
  await sessie.naInloggen({ id: 'acc-1', email: 'test@voorbeeld.nl' }); await store.syncNu();
  await store.films.put({ key: 'm99', id: 99, t: 'Hangt', custom: false, rating: 70, watch: false, logs: [] });
  let los; server.voorStuur(() => new Promise(r => { los = r }));
  try {
    assert.deepEqual(await sessie.uitloggen({ wacht: 50 }), { nietVerstuurd: 1 }); assert.equal(store.status().gebruiker, 'acc-1');
    const t = Date.now(); assert.deepEqual(await sessie.uitloggen({ toch: true, wacht: 50 }), { ok: true }); assert.ok(Date.now() - t < 1000, 'de ronde die hangt, houdt niets op');
  } finally { server.voorStuur(null); los() }
  await new Promise(r => setTimeout(r, 20));
  assert.ok(!recs().some(r => r.user_id === 'acc-1'), 'ook niet als hij later toch nog klaar is');
});

test('uitloggen terwijl de opslag het niet doet: toch uitgelogd en naar de poort, niet half ingelogd blijven staan', async () => {
  await sessie.naInloggen({ id: 'acc-1', email: 'test@voorbeeld.nl' });
  const p = poorten, echt = store.wisAccount; store.wisAccount = async () => { throw new Error('opslag stuk') };
  try { assert.deepEqual(await sessie.uitloggen({ toch: true }), { ok: true }) } finally { store.wisAccount = echt }
  assert.equal(poorten, p + 1); assert.equal(mem.get('kb-account'), undefined); assert.equal(sessie.ingelogd(), null);
});
