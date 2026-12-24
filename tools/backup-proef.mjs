// Werkt het terugzetten van een backup nog? De hele keten op je eigen Mac: verzonnen mensen in een lege database, een kopie maken met de code van de
// Edge Function, die terugzetten met tools/backup-terug.mjs, en de mails erover. Draai dit na elke migratie: een kopie die je niet terug kunt zetten, is niets waard.
//
//   node tools/backup-proef.mjs <map>      (dezelfde map als bij tools/db-lokaal.mjs)
//
// Raakt geen enkel project. Nagemaakt zijn alleen Cloudflare (een Map), de maildienst en psql (een scriptje dat de SQL aan de database in dit proces geeft). De
// Postgres is die van PGlite; hoe het op Supabase zelf gaat, blijkt pas bij het oefenen op het testproject.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { nieuweDb, migraties } from './db-nieuw.mjs';
import { maakBackup } from '../supabase/functions/backup/backup.js';
import { lezer, maakSlot } from '../supabase/functions/backup/pakketten.js';
import { NIET, citeer } from '../supabase/functions/backup/vorm.js';
import { mailMeldingen } from '../supabase/functions/meldingen-mail/mail.js';
import { Encrypter, generateHybridIdentity, identityToRecipient } from '../supabase/functions/backup/vast/age.js';

const [map] = process.argv.slice(2);
if (!map) { console.error('Gebruik: node tools/backup-proef.mjs <map met node_modules>'); process.exit(1) }
let fouten = 0;
const zeg = (goed, wat, uitleg = '') => { console.log(`${goed ? '✓' : '✗'} ${wat}${goed || !uitleg ? '' : `\n    ${uitleg}`}`); if (!goed) fouten++ };

// ---------- databases met verzonnen mensen ----------
const metMigraties = async db => {
  await db.exec('create schema supabase_migrations; create table supabase_migrations.schema_migrations (version text primary key)');
  for (const f of migraties()) await db.query('insert into supabase_migrations.schema_migrations values ($1)', [f.split('_')[0]]);
  return db;
};
/** Twintig mensen met lastige tekens in hun teksten: aanhalingstekens, een tab, een enter, \N, \. op een eigen regel, emoji. */
const vul = db => db.exec(String.raw`set session_replication_role = replica;
create function pg_temp.u(t text) returns uuid language sql immutable as $$ select md5(t)::uuid $$;
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', pg_temp.u('m' || i), 'authenticated', 'authenticated', 'mens' || i || '@test.invalid', '$2a$10$' || md5('w' || i), now() - i * interval '1 hour 0.123456 sec',
    '{"provider":"email"}', '{"zestien":true}', now() - i * interval '1 day', now() from generate_series(1, 20) i;
insert into auth.identities (provider_id, user_id, identity_data, provider, created_at) select id::text, id, jsonb_build_object('sub', id, 'email', upper(email)), 'email', now() from auth.users;
insert into auth.sessions select pg_temp.u('s' || id), id, now(), now() from auth.users;
insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at, secret) select pg_temp.u('t' || id), id, 'totp', 'verified', now(), now(), 'geheim' from auth.users limit 3;
insert into auth.webauthn_credentials (user_id, credential_id, public_key) select id, '\x00ff0a5c', '\x' from auth.users limit 2;
insert into public.profielen (user_id, gebruikersnaam, weergavenaam, bio, code) select pg_temp.u('m' || i), 'mens_' || i, 'Mens "' || i || '" 🎬 \ é', E'een\ntwee \\. en \\N', translate(substr(md5('c' || i), 1, 8), '01', 'xy') from generate_series(1, 20) i;
insert into public.films (id, user_id, key, film_id, rating, watch, watch_at, upd, updated_at, extra) select pg_temp.u('f' || i || '-' || j), pg_temp.u('m' || i), 'm' || j, j, case when j % 5 > 0 then 10 + 2 * (i * j % 46) end,
  j % 5 = 0, 1760000000000 + j, 1766000000000 + i * j, now() - (i + j) * interval '7 min 0.654321 sec', '{}' from generate_series(1, 20) i, generate_series(1, 300) j;
insert into public.kijkbeurten (id, user_id, film_key, d, r, rev, at) select pg_temp.u('k' || i || '-' || j), pg_temp.u('m' || i), 'm' || j, date '2026-01-01' + j, 10 + 2 * (j % 46),
  case when j % 20 = 0 then E'Mooi!\ttab\n\\.\nregel \\ "q" ''x'' 🍿\r\v\f\b' when j % 33 = 0 then '' end, 1766000000000 + j from generate_series(1, 20) i, generate_series(1, 300) j;
insert into public.lijsten (id, user_id, name, items, at, upd) select pg_temp.u('l' || i || '-' || j), pg_temp.u('m' || i), 'Lijst ' || j || ' \n "é"', '[{"id":603,"k":"m603"}]', 1766000000000, 1766000000000 from generate_series(1, 20) i, generate_series(1, 3) j;
insert into public.voorkeuren (id, user_id, name, value) select pg_temp.u('v' || i), pg_temp.u('m' || i), 'diensten', '["8","337"]' from generate_series(1, 20) i;
insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at) select least(x, y), greatest(x, y), x, 'vrienden', now() from (select pg_temp.u('m' || i) x, pg_temp.u('m' || i % 20 + 1) y from generate_series(1, 20) i) z;
insert into intern.gesprekken (id, soort, paar_a, paar_b, gemaakt_door) select pg_temp.u('g' || a || b), 'twee', a, b, a from public.vriendschappen;
insert into intern.gesprek_leden (gesprek_id, user_id) select g.id, p from intern.gesprekken g, unnest(array[g.paar_a, g.paar_b]) p;
insert into intern.berichten (id, gesprek_id, afzender, tekst) select pg_temp.u('b' || g.id || j), g.id, g.paar_a, E'Hoi 😀\nzin met \\t en \\\\' from intern.gesprekken g, generate_series(1, 30) j;
insert into public.app_vlaggen (naam, aan, waarde) values ('proef', true, 'uit de kopie') on conflict (naam) do nothing;
set session_replication_role = origin;`);
const een = async (db, vraag) => Object.values((await db.query(vraag)).rows[0])[0];
const TABELLEN = `select n.nspname::text s, c.relname::text t from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and (n.nspname in ('public', 'intern')
  or n.nspname = 'auth' and c.relname <> 'sessions') order by 1, 2`;
/** Per tabel een vingerafdruk van alle rijen, ook van de kolommen die de database zelf uitrekent. */
async function afdruk(db, zonder = []) {
  const uit = {};
  for (const { s, t } of (await db.query(TABELLEN)).rows) if (!NIET[`${s}.${t}`] && !zonder.includes(`${s}.${t}`))
    uit[`${s}.${t}`] = await een(db, `select count(*) || ' rijen ' || coalesce(md5(string_agg(x::text, chr(10) order by x::text)), '') from ${citeer(s)}.${citeer(t)} x`);
  return uit;
}
const verschil = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => a[k] !== b[k]).map(k => `${k}: ${a[k]} / ${b[k]}`).join('; ');
const mis = async (db, sql) => { try { await db.exec(sql); return '' } catch (e) { return e.message } };

// ---------- een nacht: de code van de Edge Function ----------
const geheim = await generateHybridIdentity(), openbaar = await identityToRecipient(geheim), cloudflare = new Map();
/** Doet zich voor als het pakket postgres, met de database in dit proces. */
const alsPostgres = db => () => ({
  begin: async (soort, werk) => {
    await db.exec(`begin ${soort}`);
    try { const r = await werk({ unsafe: async q => (await db.exec(q)).at(-1).rows }); await db.exec('commit'); return r } catch (e) { await db.exec('rollback'); throw e }
  },
  end: async () => {}
});
/** Doet zich voor als de Supabase-client met de secret key. */
const alsServer = db => ({
  rpc: async (naam, args = {}) => {
    await db.exec('set role service_role');
    try {
      const rijen = (await db.query(`select row_to_json(x)::text r from (select * from public.${naam}(${Object.keys(args).map((k, i) => `${k} => $${i + 1}`).join(', ')})) x`,
        Object.values(args).map(v => typeof v === 'object' ? JSON.stringify(v) : v))).rows.map(x => JSON.parse(x.r));
      return { data: rijen.length && naam in rijen[0] ? rijen[0][naam] : rijen, error: null };
    } catch (e) { return { data: null, error: { message: e.message } } } finally { await db.exec('reset role') }
  }
});
async function nacht(db) {
  const r = await maakBackup(new Request('https://x.invalid', { method: 'POST' }), {
    admin: alsServer(db), cfg: { slot: openbaar, adres: 'x', id: 'x', geheim: 'x', database: 'x', projectUrl: 'https://abcdefghijklmnopqrst.supabase.co' },
    lezen: lezer(alsPostgres(db), 'x'), maakSlot: s => maakSlot(Encrypter, s),
    bak: { zet: async (naam, data) => { cloudflare.set(naam, data) }, haal: async naam => cloudflare.get(naam) }
  });
  return { status: r.status, ...(await r.json()) };
}
/** De ochtendtaak: de code van de Edge Function meldingen-mail. → de mails die hij stuurde */
async function ochtend(db) {
  const mails = [];
  await mailMeldingen(new Request('https://x.invalid', { method: 'POST' }), { admin: alsServer(db), cfg: { brevoKey: 'x', naar: 'x', van: 'x', appNaam: 'Fillem' },
    stuur: async (url, o) => { const { subject, textContent } = JSON.parse(o.body); mails.push(`${subject}\n${textContent}`); return { ok: true } } });
  return mails;
}

// ---------- het script om terug te zetten ----------
const tmp = mkdtempSync(join(tmpdir(), 'backup-proef-'));   // alleen verzonnen, versleutelde kopieën; macOS ruimt deze map zelf op
/** Zoals psql met ON_ERROR_STOP: opdracht voor opdracht, en de rijen na 'copy … from stdin;' tot aan \. */
async function alsPsql(db, sql) {
  const uit = [], doe = async tekst => { if (tekst.trim()) for (const r of await db.exec(tekst)) for (const rij of r.rows) uit.push(Object.values(rij).join('|')) };
  let p = 0, van = 0;
  while (p < sql.length) {
    const e = sql.indexOf(10, p), regel = sql.subarray(p, Math.min(e, p + 4000)).toString();
    if (!/^copy .* from stdin;$/.test(regel)) { p = e + 1; continue }
    await doe(sql.subarray(van, p).toString());
    let q = e + 1; while (!/^\\\.\r?\n/.test(sql.subarray(q, q + 4).toString('latin1'))) q = sql.indexOf(10, q) + 1;
    await db.query(regel.replace('from stdin;', "from '/dev/blob'"), [], { blob: new Blob([sql.subarray(e + 1, q)]) });
    p = van = sql.indexOf(10, q) + 1;
  }
  await doe(sql.subarray(van).toString());
  return uit.join('\n');
}
let doel;   // de database waar 'psql' nu bij uitkomt
const psql = createServer(async (vraag, antw) => {
  const delen = []; for await (const d of vraag) delen.push(d);
  try { const uit = await alsPsql(doel, Buffer.concat(delen)); antw.end(uit + '\n') } catch (e) { await doel.exec('rollback'); antw.statusCode = 500; antw.end(e.message) }
});
await new Promise(ok => psql.listen(0, '127.0.0.1', ok));
// net als de echte: een fout komt op het scherm, en dan is de uitslag 3
writeFileSync(join(tmp, 'psql'), `#!/bin/sh\nif uit=$(curl -s --fail-with-body --data-binary @- http://127.0.0.1:${psql.address().port}/); then echo "$uit"; else echo "ERROR:  $uit" >&2; exit 3; fi\n`, { mode: 0o755 });
/** tools/backup-terug.mjs zoals Laurens hem gebruikt. antwoorden: wat er ingetypt wordt. → {code, tekst} */
async function script(db, args, antwoorden) {
  doel = db;
  const p = spawn(process.execPath, ['tools/backup-terug.mjs', ...args], { env: { ...process.env, PSQL: join(tmp, 'psql') } }), uit = [];
  p.stdout.on('data', d => uit.push(d)); p.stderr.on('data', d => uit.push(d)); p.stdin.on('error', () => {});
  p.stdin.end(antwoorden.join('\n') + '\n');
  const code = await new Promise(ok => p.on('close', ok));
  return { code, tekst: Buffer.concat(uit).toString() };
}
const HIER = 'postgresql://postgres:[YOUR-PASSWORD]@localhost:5432/postgres', ALLES = [geheim, HIER, 'lokaal'];

try {
  // ---------- 1. een kopie maken ----------
  const A = await metMigraties(await nieuweDb(map)); await vul(A);
  const voor = await afdruk(A), r = await nacht(A), [naam] = cloudflare.keys(), bestand = join(tmp, naam || 'geen');
  zeg(r.status === 200 && r.nodig === true, 'de kopie van vannacht is gemaakt en afgerond', JSON.stringify(r));
  zeg((await nacht(A)).nodig === false, 'een tweede keer in dezelfde nacht doet hij niets');
  zeg(!verschil(voor, await afdruk(A)), 'een kopie maken verandert niets aan de gegevens');
  writeFileSync(bestand, cloudflare.get(naam));
  const kijk = await script(A, ['kijk', bestand], [geheim]);
  zeg(kijk.code === 0 && /De kopie is heel/.test(kijk.tekst) && /Accounts: +20/.test(kijk.tekst), 'nakijken: heel, met 20 accounts', kijk.tekst);
  zeg(!kijk.tekst.includes(geheim) && !/@test\.invalid/.test(kijk.tekst), 'de sleutel en gegevens van mensen komen niet op het scherm');

  // de mails: maak de kopie er een van de nacht die nu klaar moet zijn, dan maakt het niet uit hoe laat je dit draait
  await A.exec('update intern.backups set nacht = intern.backup_nacht_af()');
  const goed = await ochtend(A);
  zeg(goed.length === 1 && /de backups gaan goed/.test(goed[0]) && /20 accounts, 6000 films/.test(goed[0]), 'de ochtend erna komt er een mail dat het goed gaat', goed.join('\n'));
  zeg((await ochtend(A)).length === 0, 'en die komt maar één keer');
  await A.exec("update intern.backups set nacht = nacht - 1; insert into intern.backups (nacht, fout) values (intern.backup_nacht_af(), 'bewaren')");
  const slecht = await ochtend(A);
  zeg(slecht.length === 1 && /geen backup gemaakt/.test(slecht[0]) && /het bewaren bij Cloudflare/.test(slecht[0]) && /20 accounts/.test(slecht[0]), 'na een mislukte nacht komt er een waarschuwing', slecht.join('\n'));

  // ---------- 2. een nieuw project ----------
  const B = await metMigraties(await nieuweDb(map)), nieuw = await script(B, ['nieuw', bestand], ALLES);
  zeg(nieuw.code === 0, 'terugzetten in een nieuw project', nieuw.tekst);
  zeg(!verschil(voor, await afdruk(B)), `daar zijn alle ${Object.keys(voor).length} tabellen precies gelijk`, verschil(voor, await afdruk(B)));
  const teller = db => een(db, "select last_value from pg_sequences where sequencename = 'berichten_volgnr_seq'");
  zeg(await teller(A) === await teller(B), 'de nummering van berichten loopt door');
  zeg(/duplicate key/.test(await mis(B, 'insert into public.films (id, user_id, key, film_id) select gen_random_uuid(), user_id, key, film_id from public.films limit 1'))
    && /violates foreign key/.test(await mis(B, "insert into public.voorkeuren (id, user_id, name, value) values (gen_random_uuid(), gen_random_uuid(), 'diensten', '[]')")), 'de regels van de database werken daarna weer');
  zeg(await een(B, 'select count(*)::int from auth.sessions') === 0, 'niemand is nog ingelogd');
  const nogEens = await script(B, ['nieuw', bestand], ALLES);
  zeg(nogEens.code === 1 && /geen nieuw project/.test(nogEens.tekst), "'nieuw' weigert als er al accounts zijn", nogEens.tekst);

  // ---------- 3. hetzelfde project, na schade ----------
  await A.exec(`delete from public.films where rating > 50; update public.profielen set weergavenaam = 'stuk'; delete from auth.users where email like 'mens1%';
    insert into auth.users (id, email) values (gen_random_uuid(), 'nieuw@test.invalid'); update public.app_vlaggen set waarde = 'van nu' where naam = 'proef';
    insert into intern.berichten (id, gesprek_id, afzender, tekst) select gen_random_uuid(), id, paar_a, 'na de kopie' from intern.gesprekken limit 5`);
  const stuk = await afdruk(A), hoog = await teller(A);
  const fout = await script(A, ['alles', bestand], [geheim, HIER, 'iets anders']);
  zeg(fout.code === 1 && /niet de code/.test(fout.tekst) && !verschil(stuk, await afdruk(A)), 'de code van het project verkeerd overgetypt: er verandert niets', fout.tekst);
  const alles = await script(A, ['alles', bestand], ALLES), zonder = ['public.app_vlaggen'];
  zeg(alles.code === 0 && !verschil(await afdruk(B, zonder), await afdruk(A, zonder)), 'na schade alles terug: weer precies gelijk', alles.tekst + verschil(await afdruk(B, zonder), await afdruk(A, zonder)));
  zeg(await een(A, "select waarde from public.app_vlaggen where naam = 'proef'") === 'van nu', 'de vlaggen bleven zoals ze stonden (de noodknop dus ook)');
  zeg(hoog > await teller(B) && await teller(A) === hoog, 'een nieuw bericht krijgt nooit een nummer dat een telefoon al kent');

  // ---------- 4. een stukje terug ----------
  const lijsten = db => een(db, 'select count(*)::int from public.lijsten'), er = await lijsten(A);
  await A.exec("delete from public.lijsten where user_id = md5('m3')::uuid");
  const naast = await script(A, ['ernaast', bestand], ALLES);
  zeg(naast.code === 0 && await lijsten(A) === er - 3, 'de kopie ernaast zetten raakt de echte tabellen niet', naast.tekst);
  zeg(/permission denied/.test(await mis(A, 'set role authenticated; select * from herstel.auth_users')), 'de app kan er niet bij'); await A.exec('reset role');
  await A.exec("insert into public.lijsten select * from herstel.public_lijsten where user_id = md5('m3')::uuid");
  zeg(await lijsten(A) === er, 'de lijsten van één persoon zijn terug');
  const dubbel = await script(A, ['ernaast', bestand], ALLES);
  zeg(dubbel.code === 1 && /Er staat al een kopie/.test(dubbel.tekst), 'er kan er maar één tegelijk naast staan', dubbel.tekst);
  const weg = await script(A, ['weg'], [HIER, 'lokaal']);
  zeg(weg.code === 0 && await een(A, "select to_regnamespace('herstel') is null"), 'en weer weg', weg.tekst);

  // ---------- 5. kapot, nagemaakt of te oud ----------
  const heel = Buffer.from(cloudflare.get(naam)), nu = await afdruk(A), kapot = join(tmp, 'kapot.age');
  for (const [wat, data] of [['een halve kopie', heel.subarray(0, heel.length >> 1)], ['een kopie zonder de laatste byte', heel.subarray(0, -1)],
    ['een kopie met één beschadigde byte', Buffer.from(heel.map((x, i) => i === heel.length >> 1 ? x ^ 1 : x))]]) {
    writeFileSync(kapot, data);
    const k = await script(A, ['alles', kapot], ALLES);
    zeg(k.code === 1 && /beschadigd/.test(k.tekst) && !verschil(nu, await afdruk(A)), `${wat} wordt geweigerd, en er verandert niets`, k.tekst);
  }
  const ander = await script(A, ['alles', bestand], [await generateHybridIdentity(), HIER, 'lokaal']);
  zeg(ander.code === 1 && /past niet/.test(ander.tekst), 'met een andere sleutel gaat hij niet open', ander.tekst);
  await A.exec("update intern.backups set sha256 = repeat('0', 64)");
  const vreemd = await script(A, ['alles', bestand], ALLES);
  zeg(vreemd.code === 1 && /staat niet in de lijst/.test(vreemd.tekst) && !verschil(nu, await afdruk(A)), 'een bestand dat deze server niet kent, wordt geweigerd', vreemd.tekst);
  await A.exec(`alter table public.films add column later text not null default 'x'; create table public.recensies (id int primary key, van uuid references auth.users (id)); insert into public.recensies values (1);
    insert into supabase_migrations.schema_migrations values ('20991231235959')`);
  const nieuwer = await script(A, ['alles', bestand, '--toch'], ALLES);
  zeg(nieuwer.code === 0 && /public\.recensies/.test(nieuwer.tekst) && /20991231235959/.test(nieuwer.tekst), 'een nieuwere server met een extra kolom en tabel: lukt, met een waarschuwing', nieuwer.tekst);
  await A.exec('insert into public.recensies values (2); alter table public.kijkbeurten add constraint streng check (r < 20) not valid');
  const halverwege = await afdruk(A), mislukt = await script(A, ['alles', bestand, '--toch'], ALLES);
  zeg(mislukt.code === 1 && /streng/.test(mislukt.tekst) && !verschil(halverwege, await afdruk(A)), 'gaat het halverwege mis, dan is er niets veranderd', mislukt.tekst);
  await A.exec('alter table public.kijkbeurten drop constraint streng; alter table public.films drop column fav');
  const kolom = await script(A, ['alles', bestand, '--toch'], ALLES);
  zeg(kolom.code === 1 && /public\.films\.fav/.test(kolom.tekst), 'een kolom die niet meer bestaat: geweigerd, met de naam erbij', kolom.tekst);
  const tekst = await script(A, ['ernaast', bestand, '--toch'], ALLES);
  zeg(tekst.code === 0 && await een(A, 'select count(*)::int from herstel.public_films') === 6000, 'ernaast zetten lukt dan nog wel', tekst.tekst);
  await A.exec("update intern.backups set nacht = nacht - 1, begonnen_at = begonnen_at - interval '1 day'");
  const morgen = await nacht(A);
  zeg(morgen.nodig === true && await een(A, "select rijen ? 'public.recensies' from intern.backups order by nacht desc limit 1"), 'een nieuwe tabel gaat de nacht erna vanzelf mee', JSON.stringify(morgen));
} finally { psql.close() }
console.log(fouten ? `Er ging iets mis: ${fouten}.` : `Alles goed: een kopie van deze versie (migratie ${migraties().at(-1).split('_')[0]}) is terug te zetten.`);
process.exit(fouten ? 1 : 0);
