// Fase 1 afronden (stap 1, 11 december): uitloggen blijft niet hangen, records van een ander account opruimen bij
// inloggen, de kopie van vóór het overzetten weg bij uitloggen, en wijzigingen die de server weigert weggooien.
// Met een nep-Supabase en nep-servers per account, zoals account.test.js. Geen netwerk.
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

const { flags } = await import('../src/flags.js');
flags.accounts = true; flags.overzetten = false;
const { store, STOP_WACHT } = await import('../src/core/store/index.js');
const { andereAccounts } = await import('../src/core/store/onderhoud.js');
const { kopieBijUitloggen } = await import('../src/core/store/adopt.js');
const sessie = await import('../src/core/sessie.js');

const servers = { 'acc-1': nepServer({ user_id: 'acc-1' }), 'acc-2': nepServer({ user_id: 'acc-2' }) };
let nu = 'acc-1', afmelden = null;
const nepSb = {
  geefClient: () => ({}), bijAfgemeld: fn => { afmelden = fn; return () => {} }, ruimSessie() {}, bestaatNog: async () => null,
  logUit: async () => ({ ok: true }), verwijderAccount: async () => ({ ok: true }), accountInfo: async () => null
};
const recs = () => JSON.parse(mem.get('kb3-films') || '[]');
const film = (id, rating = 70) => ({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating, watch: false, logs: [] });
const login = async id => { nu = id; await sessie.naInloggen({ id, email: id + '@voorbeeld.nl' }) };

before(async () => {
  await store.init();
  await sessie.startSessie({ laad: async () => nepSb, server: () => servers[nu] });
});

test('andereAccounts: alleen accounts waarvan alles verstuurd is; lokale films en het huidige account blijven', () => {
  const r = (id, user_id, dirty = 0) => ({ id, user_id, dirty });
  const per = { films_v3: [r('a', 'acc-1'), r('b', 'acc-2'), r('c', 'lokaal', 1), r('d', 'acc-3', 1)], logs: [r('e', 'acc-3')], lists: [r('f', 'acc-2')], prefs: [] };
  const uit = andereAccounts(per, 'acc-1');
  assert.deepEqual(uit.weg, { films_v3: ['b'], logs: [], lists: ['f'], prefs: [] });
  assert.deepEqual(uit.accounts, ['acc-2']);
  assert.deepEqual(uit.blijft, ['acc-3'], 'acc-3 heeft iets dat nog niet verstuurd is: helemaal laten staan');
});

test('je foto, je naam en je zin op Profiel kan de server nog niet krijgen: die houden de rest niet tegen (keuring 29 december 2026, nummer 29)', () => {
  const r = (id, dirty, name) => ({ id, user_id: 'acc-2', dirty, name }), per = { films_v3: [r('a', 0)], logs: [], lists: [], prefs: [r('p', 1, 'profielnaam')] };
  assert.deepEqual(andereAccounts(per, 'acc-1').weg, { films_v3: ['a'], logs: [], lists: [], prefs: ['p'] });
  assert.deepEqual(andereAccounts({ ...per, films_v3: [r('a', 1)] }, 'acc-1').accounts, [], 'een film die nog niet verstuurd is wel'); assert.deepEqual(andereAccounts({ ...per, prefs: [r('p', 1, 'diensten')] }, 'acc-1').accounts, [], 'en je diensten ook');
});

test('kopieBijUitloggen: meteen weg als alles verstuurd is en het account genoeg heeft', () => {
  const k = { at: Date.now(), aantal: { films_v3: 2, logs: 1, lists: 0 } };
  assert.equal(kopieBijUitloggen(null, {}, 0), 'geen');
  assert.equal(kopieBijUitloggen(k, { films_v3: 2, logs: 1, lists: 0 }, 0), 'opruimen', 'niet 30 dagen wachten');
  assert.equal(kopieBijUitloggen(k, { films_v3: 2, logs: 1, lists: 0 }, 1), 'blijft', 'nog iets niet verstuurd');
  assert.equal(kopieBijUitloggen(k, { films_v3: 1, logs: 1, lists: 0 }, 0), 'te-weinig');
});

test('sessie kwijt, daarna logt een ander in: de records van het eerste account gaan weg (alles was verstuurd)', async () => {
  await login('acc-1');
  await store.films.put(film(13)); await store.syncNu();
  assert.ok(mem.get('kb-sync-acc-1-reserve'));
  afmelden();   // Supabase raakt de sessie kwijt: niets gewist
  assert.ok(recs().some(r => r.user_id === 'acc-1'));
  mem.set('kb-adopt-kopie', JSON.stringify({ account: 'acc-1', at: Date.now(), aantal: { films_v3: 1, logs: 0, lists: 0 }, records: {} }));
  await login('acc-2'); assert.equal(mem.get('kb-adopt-kopie'), undefined, 'zijn kopie van vóór het overzetten gaat mee');
  assert.ok(!recs().some(r => r.user_id === 'acc-1'), 'acc-1 is van het toestel');
  assert.equal(mem.get('kb-sync-acc-1-reserve'), undefined, 'ook de cursors');
});

test('... maar niet als er van dat account nog iets niet verstuurd is', async () => {
  await sessie.uitloggen({ toch: true });
  await login('acc-1');
  servers['acc-1'].zetOffline(true);
  await store.films.put(film(14)); await store.syncNu();
  afmelden();
  await login('acc-2');
  assert.ok(recs().some(r => r.user_id === 'acc-1' && r.key === 'm14'), 'acc-1 blijft staan tot het weer inlogt');
  servers['acc-1'].zetOffline(false);
  await login('acc-1');   // weer ingelogd: de wachtende wijziging gaat alsnog mee
  await store.syncNu();
  assert.ok([...servers['acc-1'].tabellen.films.values()].some(f => f.key === 'm14'));
});

/** Zoals de app opnieuw openen terwijl er niemand is ingelogd (het inlogscherm). */
const open = async () => { await store.init(); await sessie.startSessie({ laad: async () => nepSb, server: () => servers[nu] }); await new Promise(r => setTimeout(r, 20)) };
const cursor = (id, dagen) => { const k = `kb-sync-${id}-reserve`, c = JSON.parse(mem.get(k)); for (const x of Object.values(c)) if (x.gesynct) x.gesynct = Date.now() - dagen * 864e5; mem.set(k, JSON.stringify(c)) };
test('account op een ander toestel verwijderd: hier gaat alles weg als je de app na 30 dagen opent', async () => {
  await sessie.uitloggen({ toch: true }); await login('acc-1'); await store.films.put(film(21)); await store.syncNu();
  afmelden(); cursor('acc-1', 29); await open();
  assert.ok(recs().some(r => r.user_id === 'acc-1'), 'na 29 dagen nog niet: misschien log je gewoon weer in');
  cursor('acc-1', 31); servers['acc-1'].zetOffline(true); await open();
  assert.ok(recs().some(r => r.user_id === 'acc-1'), 'zonder internet niet: dan weten we niet of de server is teruggezet'); servers['acc-1'].zetOffline(false);
  await open();
  assert.ok(!recs().some(r => r.user_id === 'acc-1')); assert.equal(mem.get('kb-sync-acc-1-reserve'), undefined);
});

test('... ook als je een naam bij Profiel had ingevuld: die staat alleen op dit toestel, en ging eerst nooit weg', async () => {
  await login('acc-1'); await store.films.put(film(24)); await store.prefs.set('profielnaam', 'Anna'); await store.syncNu(); assert.equal(store.status().alleenHier, 1);
  const prefs = () => JSON.parse(mem.get('kb3-prefs') || '[]').filter(r => r.user_id === 'acc-1');
  afmelden(); cursor('acc-1', 29); await open(); assert.ok(recs().some(r => r.user_id === 'acc-1')); assert.ok(prefs().some(r => r.name === 'profielnaam'), 'log je weer in, dan is je naam er nog');
  cursor('acc-1', 31); await open(); assert.ok(!recs().some(r => r.user_id === 'acc-1')); assert.deepEqual(prefs(), []);
  await login('acc-1'); await store.films.put(film(25)); await store.prefs.set('profielnaam', 'Anna'); await store.syncNu(); afmelden(); await login('acc-2');
  assert.ok(!recs().some(r => r.user_id === 'acc-1'), 'logt er een ander in, dan meteen'); assert.deepEqual(prefs(), []); await sessie.uitloggen({ toch: true });
});

test('is de server teruggezet en staat hier iets dat hij kwijt is, dan blijft dat account staan, ook als er een ander inlogt', async () => {
  await login('acc-1'); const van = servers['acc-1'].nu(); await store.films.put(film(22)); await store.syncNu(); afmelden();
  for (const s of Object.values(servers)) { s.zetKlok(Date.parse('2026-12-20T12:00:00Z')); s.zetMerk(van) }   // in het echt is het één server, met één klok
  cursor('acc-1', 40); await open(); assert.ok(recs().some(r => r.user_id === 'acc-1' && r.key === 'm22'));
  await login('acc-2'); assert.ok(recs().some(r => r.user_id === 'acc-1' && r.key === 'm22'));
  await sessie.uitloggen({ toch: true }); await login('acc-1'); await store.syncNu();   // weer ingelogd: het gaat opnieuw omhoog
  afmelden(); await login('acc-2'); assert.ok(!recs().some(r => r.user_id === 'acc-1'), 'nu kan het weg');
  for (const s of Object.values(servers)) s.zetMerk(null, false);
});

test('uitloggen vlak nadat de server is teruggezet: eerst gaat alles van na de backup opnieuw omhoog', async () => {
  await sessie.uitloggen({ toch: true }); await login('acc-1'); await store.syncNu(); const srv = servers['acc-1'], b = srv.backup(), van = srv.nu();
  await store.films.put(film(23, 90)); await store.syncNu();
  srv.zetTerug(b); srv.zetMerk(van);
  const echt = Date.now; Date.now = () => echt() + 6 * 60e3;   // de laatste hele ronde is zes minuten geleden
  try { assert.deepEqual(await sessie.uitloggen(), { ok: true }) } finally { Date.now = echt }
  assert.ok([...srv.tabellen.films.values()].some(f => f.key === 'm23' && f.rating === 90)); srv.zetMerk(null, false);
  await login('acc-1');
});

test('uitloggen ruimt de kopie van vóór het overzetten op als het account genoeg heeft, anders blijft hij', async () => {
  assert.equal(store.status().gebruiker, 'acc-1');
  mem.set('kb-adopt-kopie', JSON.stringify({ account: 'acc-1', at: Date.now(), aantal: { films_v3: 99, logs: 0, lists: 0 }, records: {} }));
  await sessie.uitloggen();
  assert.ok(mem.get('kb-adopt-kopie'), 'te weinig films op het account: de kopie blijft als vangnet');
  await login('acc-1'); await store.syncNu();
  mem.set('kb-adopt-kopie', JSON.stringify({ account: 'acc-1', at: Date.now(), aantal: { films_v3: 1, logs: 0, lists: 0 }, records: {} }));
  await sessie.uitloggen();
  assert.equal(mem.get('kb-adopt-kopie'), undefined, 'alles verstuurd en genoeg: weg, ook binnen 30 dagen');
});

test('uitloggen bij een server die niet antwoordt: hooguit even wachten, daarna schrijft de late ronde niets terug', async () => {
  await login('acc-1'); await store.syncNu();
  const srv = servers['acc-1']; let los;
  srv.voorStuur(() => new Promise(r => { los = r }));   // het verzoek blijft hangen
  STOP_WACHT.ms = 50;
  await store.films.put(film(15, 90));
  const t0 = Date.now();
  const r = await sessie.uitloggen({ wacht: 50 });
  assert.equal(r.nietVerstuurd, 1, 'waarschuwing in plaats van eindeloos wachten');
  const r2 = await sessie.uitloggen({ toch: true, wacht: 50 });
  assert.deepEqual(r2, { ok: true });
  assert.ok(Date.now() - t0 < 2000, 'snel klaar');
  assert.ok(!recs().some(x => x.user_id === 'acc-1'), 'acc-1 is van het toestel');
  los(); await new Promise(r => setTimeout(r, 20));   // nu komt het antwoord alsnog
  assert.ok(!recs().some(x => x.user_id === 'acc-1'), 'de late ronde schreef niets terug');
  assert.equal(mem.get('kb-sync-acc-1-reserve'), undefined, 'en geen cursors');
  srv.voorStuur(null); STOP_WACHT.ms = 5000;
});

test("'Alles wissen' of een ander account terwijl het ophalen nog hangt: het late antwoord zet niets terug", async () => {
  await login('acc-1'); await store.syncNu(); const srv = servers['acc-1'], haal = srv.haal;
  for (const wis of [() => store.leegAccount(new Date().toISOString()), () => store.wisAccount()]) {
    let los; const wacht = new Promise(r => { los = r });
    // een ander toestel zette er een film bij; onze ronde haalt hem op, maar het antwoord komt pas na het wissen
    srv.zet('films', { id: '00000000-0000-4000-8000-0000000000aa', key: 'm77', film_id: 77, custom: false, rating: 70, watch: false, upd: 1, created_at: '2026-12-01T10:00:00.000Z', updated_at: new Date(Date.parse('2027-01-01T00:00:00Z')).toISOString(), deleted_at: null, user_id: 'acc-1', extra: {} });
    srv.haal = async (...a) => { const uit = await haal.apply(srv, a); await wacht; return uit };
    STOP_WACHT.ms = 30; const ronde = store.syncNu(); await new Promise(r => setTimeout(r, 10));
    try { await wis(); assert.ok(!recs().some(r => r.user_id === 'acc-1' && r.key === 'm77')) } finally { los(); srv.haal = haal; STOP_WACHT.ms = 5000 }
    await ronde; await new Promise(r => setTimeout(r, 30));
    assert.ok(!recs().some(r => r.key === 'm77'), 'de late ronde schreef niets terug'); assert.ok(!store.films.get('m77'));
    await login('acc-1'); await store.syncNu();
  }
  srv.tabellen.films.delete('00000000-0000-4000-8000-0000000000aa');
});

test('de server weigert een wijziging blijvend: telt als geweigerd, weggooien haalt de versie van de server terug', async () => {
  await login('acc-1'); await store.syncNu();
  const srv = servers['acc-1'];
  assert.equal(store.films.get('m13').rating, 70);
  srv.weiger((tabel, rij) => (tabel === 'films' && rij.rating === 100 ? '23514' : null));   // zoals een check in de database
  await store.films.put(film(13, 100));
  await store.films.put(film(16, 100));
  await store.syncNu();
  assert.equal(store.status().geweigerd, 2); assert.equal(store.status().nietVerstuurd, 2);
  await store.films.put(film(16, 100 - 0));   // zelfde inhoud: geen nieuwe versie, blijft geweigerd
  await new Promise(r => setTimeout(r, 5));   // versies gaan op tijdstempel (ms): in de app zit er altijd een netwerkronde tussen
  await store.films.put({ ...film(16, 100), watch: true });   // wel aangepast: krijgt eerst een nieuwe kans
  const n = await store.gooiGeweigerdWeg();
  assert.equal(n, 1, 'alleen de versie die echt geweigerd werd');
  assert.equal(store.status().geweigerd, 0);
  await store.syncNu();
  assert.equal(store.films.get('m13').rating, 70, 'de versie van de server is terug');
  assert.equal(store.status().geweigerd, 1, 'm16 is weer geprobeerd en weer geweigerd');
  srv.weiger(null);
});
