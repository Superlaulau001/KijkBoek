// Edge Function backup: de vorm van het bestand (schrijven, en streng weer lezen), het slot, en de stappen van een nacht. Met een nep-database en een
// nep-Cloudflare; het slot is het echte (supabase/functions/backup/vast/age.js). De hele keten met een echte Postgres: tools/backup-proef.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { kopie, lees, sha256, NIET, BackupFout } from '../supabase/functions/backup/vorm.js';
import { maakBackup, VOL } from '../supabase/functions/backup/backup.js';
import { maakSlot, lezer } from '../supabase/functions/backup/pakketten.js';
import { Encrypter, Decrypter, generateHybridIdentity, identityToRecipient } from '../supabase/functions/backup/vast/age.js';

const TABELLEN = {
  'auth.users': { kolommen: ['id', 'email'], rijen: ['1\ta@test.invalid', '2\tb@test.invalid'] },
  'intern.berichten': { kolommen: ['id', 'tekst'], rijen: ['7\teen\\nnieuwe regel met \\\\. en 🍿', '8\t\\N'] },
  'intern.leeg': { kolommen: ['id'], rijen: [] },
  'public.films': { kolommen: ['id', 'gek "naam"'], rijen: Array.from({ length: 300 }, (_, i) => `${i}\t${'x'.repeat(400)}`) },
  'public.tmdb_cache': { kolommen: ['id'], rijen: ['geheim-van-tmdb'] }
};
const PER_BLAD = 10;
const PROJECT = 'abcdefghijklmnopqrst', FILMS = 298;   // twee van de 300 films zijn door iemand weggehaald
/** Een database die precies kent wat vorm.js vraagt. teWeinig: van deze tabel komt één rij niet door. los: deze tabel wordt niet vastgehouden. */
function nepDb({ tabellen = TABELLEN, migratie = '20261224124539', teWeinig = '', los = '', fout = null } = {}) {
  return {
    vast: Object.keys(tabellen).filter(n => n !== los).map(n => n.split('.').map(x => `"${x}"`).join('.')),
    rijen: async q => {
      if (fout) throw fout;
      if (q.includes('pg_class')) return Object.entries(tabellen).map(([n, t]) => ({ s: n.split('.')[0], t: n.split('.')[1], kolommen: JSON.stringify(t.kolommen.map(naam => ({ naam, type: 'text' }))),
        bladen: String(Math.ceil(t.rijen.length / PER_BLAD)), bytes: '3000000' }));
      if (q.includes('pg_sequences')) return [{ s: 'intern', t: 'berichten_volgnr_seq', waarde: '812' }];
      if (q.includes('schema_migrations')) return [{ migratie, gemaakt: '2026-12-25T04:10:03Z' }];
      const b = /from "(\w+)"\."(\w+)" where ctid >= '\((\d+),0\)' and ctid < '\((\d+),0\)'$/.exec(q);
      if (b) {   // een brok: de rijen van een paar bladzijden
        const naam = `${b[1]}.${b[2]}`, r = tabellen[naam].rijen.slice(b[3] * PER_BLAD, b[4] * PER_BLAD);
        return [{ regels: (teWeinig === naam ? r.slice(1) : r).map(x => x + '\n').join('') }];
      }
      assert.match(q, /from public\.films where deleted_at is null\)::text as films$/);
      return [{ films: String(FILMS), ...Object.fromEntries([...q.matchAll(/from "(\w+)"\."(\w+)"\)::text as (n\d+)/g)].map(([, s, t, n]) => [n, String(tabellen[`${s}.${t}`].rijen.length)])) }];
    }
  };
}
const schrijf = async (db, info, project = PROJECT) => { const d = []; for await (const x of kopie(db, project, info)) d.push(x); return Buffer.concat(d) };
/** Een bestand met een kloppend controlegetal, maar met iets erin veranderd: dat kan iedereen maken die de openbare sleutel heeft. */
const vervals = (buf, oud, nieuw) => {
  const t = buf.subarray(0, buf.length - 74).toString(), anders = t.replace(oud, () => nieuw);
  assert.notEqual(anders, t, 'er is echt iets veranderd');
  return Buffer.from(`${anders}-- einde ${sha256(Buffer.from(anders))}\n`);
};

// ---------- de vorm ----------
test('schrijven en weer lezen: alle tabellen, precies dezelfde rijen, en de teller', async () => {
  const info = {}, buf = await schrijf(nepDb(), info), k = lees(buf);
  assert.deepEqual([k.project, k.migratie, k.gemaakt], [PROJECT, '20261224124539', '2026-12-25T04:10:03Z']);
  assert.deepEqual(k.rijen, { 'auth.users': 2, 'intern.berichten': 2, 'intern.leeg': 0, 'public.films': 300 });
  assert.deepEqual([k.rijen, FILMS], [info.rijen, info.films]);
  for (const b of k.blokken) assert.equal(buf.subarray(b.van, b.tot).toString(), TABELLEN[`${b.s}.${b.t}`].rijen.map(r => r + '\n').join(''));
  assert.deepEqual(k.blokken.at(-1).kolommen, ['id', 'gek "naam"']);
  assert.deepEqual(k.tellers, [{ s: 'intern', t: 'berichten_volgnr_seq', waarde: '812' }]);
});
test('het bestand is gewone SQL, zonder iets dat wist', async () => {
  const t = (await schrijf(nepDb())).toString();
  assert.match(t, /^-- Fillem-backup vorm 1, project abcdefghijklmnopqrst, migratie 20261224124539, gemaakt 2026-12-25T04:10:03Z\n-- rijen \{"auth\.users":2/);
  assert.match(t, /\nCOPY "public"\."films" \("id", "gek ""naam"""\) FROM stdin;\n0\tx/);
  assert.doesNotMatch(t, /\b(drop|delete|truncate)\b/i);
});
test('wat op de lijst NIET staat, gaat er niet in; elke uitzondering heeft een reden', async () => {
  assert.doesNotMatch((await schrijf(nepDb())).toString(), /tmdb/);
  for (const [naam, reden] of Object.entries(NIET)) { assert.match(naam, /^(public|intern)\.\w+$/); assert.ok(reden.length > 10) }
});
test('een tabel die niet wordt vastgehouden: geen kopie, want die kan tijdens het lezen leeg lijken', async () => {
  await assert.rejects(schrijf(nepDb({ los: 'intern.berichten' })), /intern\.berichten kwam er net bij/);
  assert.ok(await schrijf(nepDb({ los: 'public.tmdb_cache' })), 'wat er toch niet in gaat, hoeft ook niet vast');
});
test('er mist een rij, de migratie, het project of de tabel met accounts: dan is er geen kopie', async () => {
  for (const p of ['', null, 'Hoofdletter', 'een project', "x', '"]) await assert.rejects(schrijf(nepDb(), {}, p), BackupFout);
  await assert.rejects(schrijf(nepDb({ teWeinig: 'intern.berichten' })), /intern\.berichten: 1 rijen gelezen, 2 geteld/);
  await assert.rejects(schrijf(nepDb({ migratie: null })), BackupFout);
  await assert.rejects(schrijf(nepDb({ tabellen: { 'public.films': TABELLEN['public.films'] } })), BackupFout);
});
test('een halve kopie wordt altijd geweigerd, waar hij ook stopt', async () => {
  const buf = await schrijf(nepDb({ tabellen: { ...TABELLEN, 'public.films': { kolommen: ['id'], rijen: ['1'] } } }));
  assert.ok(lees(buf));
  for (let n = 0; n < buf.length; n++) assert.throws(() => lees(buf.subarray(0, n)), BackupFout, `afgekapt na ${n} bytes`);
  assert.throws(() => lees(Buffer.concat([buf, Buffer.from('\n')])), /niet compleet/);
});
test('één beschadigde byte ook, waar hij ook zit', async () => {
  const buf = await schrijf(nepDb({ tabellen: { ...TABELLEN, 'public.films': { kolommen: ['id'], rijen: ['1'] } } }));
  for (let n = 0; n < buf.length; n++) { const stuk = Buffer.from(buf); stuk[n] ^= 1; assert.throws(() => lees(stuk), BackupFout, `byte ${n}`) }
});
test('een nagemaakt bestand met een kloppend controlegetal: alles wat er niet hoort, wordt geweigerd', async () => {
  const buf = await schrijf(nepDb()), nee = (oud, nieuw, wat) => assert.throws(() => lees(vervals(buf, oud, nieuw)), wat || BackupFout, nieuw);
  nee('SELECT pg_catalog', 'DROP TABLE public.films;\nSELECT pg_catalog', /regel \d+ van de kopie/);
  nee('SELECT pg_catalog', '\\! rm iets\nSELECT pg_catalog', /regel \d+/);
  nee('true);\n', 'true); DELETE FROM public.films;\n', /regel \d+/);
  nee("SELECT pg_catalog.setval('\"intern\"", "SELECT pg_catalog.setval('\"auth\"", /regel \d+/);
  nee('COPY "intern"."leeg"', 'COPY "cron"."job"', /cron\.job hoort niet in een backup/);
  nee('COPY "auth"."users"', 'COPY "auth"."sessions"', /auth\.sessions hoort niet/);
  nee('COPY "intern"."leeg" ("id")', 'COPY "auth"."users" ("id")', /twee keer/);
  nee('("id") FROM stdin;', '("id") FROM PROGRAM \'iets\';', /regel \d+/);
  nee('8\t\\N\n', '', /intern\.berichten: 1 rijen, maar bovenaan staat 2/);
  nee('8\t\\N\n', '8\t\\N\n\\.\n', /regel \d+/);
  nee('8\t\\N\n', '\\.\r\n', /tekens in de kopie die er niet in horen/);   // hier denkt psql dat de rijen op zijn
  nee('8\t\\N\n', '8\t\0\n', /tekens in de kopie/);
  nee('COPY "intern"."leeg" ("id")', 'COPY "intern"."leeg" ("\x1b[2Jid")', /regel \d+/);
  nee('gemaakt 2026-12-25T04:10:03Z', 'gemaakt gisteren', /regel 1 /);
  nee(`project ${PROJECT}`, 'project \x1b[2J', /regel 1 /);
  nee('-- rijen {', '-- rijen {{', /regel 2 /);
  nee('COPY "intern"."leeg" ("id") FROM stdin;\n\\.\n\n', '', /intern\.leeg ontbreekt/);
  nee('vorm 1', 'vorm 2', /alleen vorm 1/);
  nee('-- Fillem-backup', '-- iets anders', /geen backup van Fillem/);
  nee('SET session_replication_role = replica;', "SET role = 'iemand';", /regel \d+/);
});
test('een oude kopie met een tabel die er nu buiten blijft: die wordt overgeslagen', async () => {
  const k = lees(vervals(vervals(await schrijf(nepDb()), 'COPY "intern"."leeg"', 'COPY "intern"."instellingen"'), '"intern.leeg"', '"intern.instellingen"'));
  assert.ok(!k.blokken.some(b => b.t === 'instellingen') && !('intern.instellingen' in k.rijen));
});

// ---------- het slot ----------
const sleutel = await generateHybridIdentity(), openbaar = await identityToRecipient(sleutel);
const open = async (data, met = sleutel) => { const d = new Decrypter(); d.addIdentity(met); return Buffer.from(await d.decrypt(data)) };
test('op slot met de openbare sleutel, open met de geheime; een andere sleutel past niet', async () => {
  const data = Buffer.from('films van a@test.invalid '.repeat(5000)), dicht = await maakSlot(Encrypter, openbaar)(data);
  assert.ok(!Buffer.from(dicht).includes('test.invalid'));
  assert.ok((await open(dicht)).equals(data));
  await assert.rejects(open(dicht, await generateHybridIdentity()));
  for (const n of [0, 100, 3000, dicht.length - 1]) await assert.rejects(open(dicht.subarray(0, n)), `afgekapt na ${n} bytes`);
  for (const n of [10, 3000, dicht.length - 1]) { const stuk = Uint8Array.from(dicht); stuk[n] ^= 1; await assert.rejects(open(stuk), `byte ${n}`) }
});
test('een verkeerde openbare sleutel valt meteen op, ook als het per ongeluk de geheime is', () => {
  for (const s of ['', 'age1', openbaar.slice(0, -1), sleutel, openbaar + 'q']) assert.throws(() => maakSlot(Encrypter, s), `${s.slice(0, 12)}…`);
});

// ---------- een nacht ----------
const cfg = { slot: openbaar, adres: 'https://x.eu.r2.cloudflarestorage.com/plek', id: 'id', geheim: 'geheim', database: 'postgres://x', projectUrl: `https://${PROJECT}.supabase.co`, regio: 'eu-central-1' };
const post = () => new Request('https://x.example', { method: 'POST', body: '{"naam":"iets"}' });
function nacht({ claim = [{ id: 'poging-1', nacht: '2026-12-25' }], db = nepDb(), bak = {}, klaar = true, anders = {} } = {}) {
  const log = [], bestanden = new Map();
  return { log, bestanden, opties: {
    cfg: { ...cfg, ...anders }, maakSlot: s => maakSlot(Encrypter, s),
    admin: { rpc: async (naam, args) => { log.push([naam, args]); return { data: naam === 'backup_claim' ? claim : naam === 'backup_klaar' ? klaar : null, error: null } } },
    lezen: async werk => { log.push(['lezen']); return werk(db) },
    bak: { zet: async (naam, data, som) => { log.push(['zet', naam, som]); bestanden.set(naam, data) }, haal: async naam => { log.push(['haal', naam]); return bestanden.get(naam) }, ...bak }
  } };
}
/** De functie draaien. → {status, body, fouten: wat er in het logboek kwam} */
async function draai(n, req = post()) {
  const echt = console.error, fouten = [];
  console.error = (...x) => fouten.push(x.join(' '));
  try { const r = await maakBackup(req, n.opties); return { status: r.status, body: await r.json(), fouten } } finally { console.error = echt }
}
const stappen = n => n.log.map(x => x[0]);

test('een goede nacht: lezen, op slot, bewaren, terughalen en afronden', async () => {
  const n = nacht(), r = await draai(n);
  assert.deepEqual([r.status, r.body, r.fouten], [200, { ok: true, nodig: true }, []], 'het antwoord zegt niets over grootte of aantallen');
  assert.deepEqual(stappen(n), ['zet_project_url', 'backup_claim', 'lezen', 'zet', 'haal', 'backup_klaar']);
  const { claim, gegevens: g } = n.log.at(-1)[1], dicht = n.bestanden.get(g.naam);
  assert.equal(claim, 'poging-1');
  assert.match(g.naam, /^fillem-2026-12-25-[0-9a-f]{12}\.sql\.gz\.age$/);
  assert.deepEqual([g.bytes, g.sha256, g.slot, g.migratie, g.vol], [dicht.length, sha256(dicht), openbaar.slice(-8), '20261224124539', false]);
  assert.deepEqual([g.rijen['auth.users'], g.rijen['public.films'], g.films], [2, 300, FILMS], 'de aantallen komen uit de kopie zelf');
  const k = lees(gunzipSync(await open(dicht)));
  assert.deepEqual([k.rijen, k.project], [g.rijen, PROJECT], 'en met de geheime sleutel gaat hij weer open');
});
test('niet nodig vannacht: geen verbinding met de database, en Cloudflare blijft met rust', async () => {
  const n = nacht({ claim: [] }), r = await draai(n);
  assert.deepEqual([r.status, r.body], [200, { ok: true, nodig: false }]);
  assert.deepEqual(stappen(n), ['zet_project_url', 'backup_claim']);
});
test('ergens anders dan in Frankfurt: hij leest niets, en schrijft ook geen poging op', async () => {
  for (const regio of ['us-east-1', 'eu-central-2', '']) {
    const n = nacht({ anders: { regio } }), r = await draai(n);
    assert.deepEqual([r.status, r.body], [403, { fout: 'regio' }], regio);
    assert.deepEqual(stappen(n), ['zet_project_url']);
    assert.match(r.fouten[0], new RegExp(`draait in ${regio || 'onbekend'}, en mag alleen in eu-central-1`));
  }
});
test('een geheim ontbreekt: niets doen, ook geen poging opschrijven, en het logboek noemt alleen de naam', async () => {
  const n = nacht({ anders: { geheim: '', slot: '' } }), r = await draai(n);
  assert.deepEqual([r.status, r.body], [200, { ok: true, backup: 'uit' }]);
  assert.deepEqual(stappen(n), ['zet_project_url']);
  assert.match(r.fouten[0], /BACKUP_SLOT, BACKUP_R2_GEHEIM$/);
});
test('alleen POST', async () => { const n = nacht(); assert.equal((await draai(n, new Request('https://x.example'))).status, 405); assert.equal(n.log.length, 0) });

const gaatMis = async (opties, code, inLog) => {
  const n = nacht(opties), r = await draai(n);
  assert.deepEqual([r.status, r.body], [500, { fout: 'mislukt' }]);
  assert.deepEqual(n.log.at(-1), ['backup_mislukt', { claim: 'poging-1', code }]);
  assert.equal(stappen(n).filter(s => s === 'backup_klaar').length, code === 'afronden' ? 1 : 0);
  assert.match(r.fouten.join('\n'), inLog);
  assert.doesNotMatch(r.fouten.join('\n'), /@/, 'geen gegevens van mensen in het logboek');
};
test('gaat er iets mis, dan staat er alleen in welke stap, met een code', async () => {
  const db = nepDb({ fout: Object.assign(new Error('dubbele waarde (a@test.invalid)'), { code: '23505' }) });
  await gaatMis({ anders: { slot: 'age1pq1kapot' } }, 'slot', /slot: \w+/);
  await gaatMis({ db }, 'lezen', /lezen: 23505$/);
  await gaatMis({ db: nepDb({ teWeinig: 'auth.users' }) }, 'lezen', /auth\.users: 1 rijen gelezen, 2 geteld/);
  await gaatMis({ bak: { zet: async () => { throw Object.assign(new Error('x'), { code: 403 }) } } }, 'bewaren', /bewaren: 403$/);
  await gaatMis({ bak: { haal: async () => new Uint8Array(10) } }, 'controle', /niet wat we stuurden/);
  await gaatMis({ bak: { haal: async () => { throw new DOMException('te laat', 'TimeoutError') } } }, 'controle', /controle: /);
  await gaatMis({ klaar: false }, 'afronden', /wilde de kopie niet afronden/);
});
test('vanaf een bepaalde grootte zegt hij dat het vol raakt', async () => {
  const n = nacht();
  n.opties.maakSlot = () => async () => new Uint8Array(VOL + 1);
  await draai(n);
  assert.equal(n.log.at(-1)[1].gegevens.vol, true);
});

// ---------- de verbinding ----------
test('lezen: één verbinding, eerst alle tabellen vasthouden en dan pas de momentopname, zonder schrijven, en altijd weer dicht', async () => {
  const log = [];
  const postgres = (adres, o) => {
    log.push([adres, o.max, o.prepare, o.ssl]);
    const unsafe = async q => { log.push(q); return [{ s: 'auth', t: 'users' }, { s: 'public', t: 'gek "naam"' }] };
    return { unsafe, begin: async (soort, werk) => { log.push(soort); return werk({ unsafe }) }, end: async () => { log.push('dicht') } };
  };
  assert.deepEqual(await lezer(postgres, 'postgres://x')(async db => { await db.rijen('select 1'); return db.vast }), ['"auth"."users"', '"public"."gek ""naam"""']);
  const [welke] = log.splice(1, 1), [eerst] = log.splice(2, 1);
  assert.deepEqual(log, [['postgres://x', 1, false, 'require'], 'isolation level repeatable read read only', 'select 1', 'dicht']);
  assert.match(welke, /^select [^;]*pg_class[^;]*$/, 'welke tabellen er zijn, vraagt hij vóór de transactie');
  // De momentopname begint bij de eerste select. Stond die vóór het vasthouden, dan kon een tabel die net leeggemaakt of verbouwd werd, leeg lijken.
  assert.match(eerst, /^(set local [\w ]+ = [^;]+; )+lock table "auth"\."users", "public"\."gek ""naam""" in access share mode$/);
  assert.match(eerst, /set local row_security = off;/, 'ziet de rol niet alles, dan een fout en geen halve kopie');
  assert.match(eerst, /set local lock_timeout = '10s';/, 'en nooit lang op een ander wachten');
  await assert.rejects(lezer(postgres, 'postgres://x')(async () => { throw new Error('stuk') }), /stuk/);
  assert.equal(log.at(-1), 'dicht');
});
