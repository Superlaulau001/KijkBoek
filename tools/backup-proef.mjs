// Werkt het terugzetten van een backup nog? De hele keten op je eigen Mac: verzonnen mensen in een lege database, een kopie maken met de code van de
// Edge Function, die terugzetten met tools/backup-terug.mjs, en de mails erover. Draai dit na elke migratie: een kopie die je niet terug kunt zetten, is niets waard.
//
//   node tools/backup-proef.mjs <map>      (dezelfde map als bij tools/db-lokaal.mjs)
//
// Raakt geen enkel project. Nagemaakt zijn alleen Cloudflare (een Map), de maildienst en psql (een scriptje dat de SQL aan de database in dit proces geeft). De
// Postgres is die van PGlite; hoe het op Supabase zelf gaat, blijkt pas bij het oefenen op het testproject.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { nieuweDb, migraties } from './db-nieuw.mjs';
import { maakBackup } from '../supabase/functions/backup/backup.js';
import { lezer, maakSlot } from '../supabase/functions/backup/pakketten.js';
import { NIET, citeer } from '../supabase/functions/backup/vorm.js';
import { mailMeldingen } from '../supabase/functions/meldingen-mail/mail.js';
import { Decrypter, Encrypter, generateHybridIdentity, identityToRecipient } from '../supabase/functions/backup/vast/age.js';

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
/**
 * Twintig mensen met lastige tekens in hun teksten: aanhalingstekens, een tab, een enter, \N, \. op een eigen regel, emoji. In elke tabel moet iets staan:
 * van een lege tabel zegt de proef niets. Komt er een tabel bij, zet er hier dan ook iets in (de proef zegt welke er leeg is).
 */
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
insert into public.kijkbeurten (id, user_id, film_key, d, r, rev, at, openbaar) select pg_temp.u('k' || i || '-' || j), pg_temp.u('m' || i), 'm' || j, date '2026-01-01' + j, 10 + 2 * (j % 46),
  case when j % 20 = 0 then E'Mooi!\ttab\n\\.\nregel \\ "q" ''x'' 🍿\r\v\f\b' when j % 33 = 0 then '' end, 1766000000000 + j, j % 40 = 0 from generate_series(1, 20) i, generate_series(1, 300) j;
insert into public.lijsten (id, user_id, name, items, at, upd) select pg_temp.u('l' || i || '-' || j), pg_temp.u('m' || i), 'Lijst ' || j || ' \n "é"', '[{"id":603,"k":"m603"}]', 1766000000000, 1766000000000 from generate_series(1, 20) i, generate_series(1, 3) j;
insert into public.voorkeuren (id, user_id, name, value) select pg_temp.u('v' || i), pg_temp.u('m' || i), 'diensten', '["8","337"]' from generate_series(1, 20) i;
insert into public.vriendschappen (a, b, aangevraagd_door, status, geaccepteerd_at) select least(x, y), greatest(x, y), x, 'vrienden', now() from (select pg_temp.u('m' || i) x, pg_temp.u('m' || i % 20 + 1) y from generate_series(1, 20) i) z;
insert into intern.gesprekken (id, soort, paar_a, paar_b, gemaakt_door) select pg_temp.u('g' || a || b), 'twee', a, b, a from public.vriendschappen;
insert into intern.gesprek_leden (gesprek_id, user_id) select g.id, p from intern.gesprekken g, unnest(array[g.paar_a, g.paar_b]) p;
insert into intern.berichten (id, gesprek_id, afzender, tekst) select pg_temp.u('b' || g.id || j), g.id, g.paar_a, E'Hoi 😀\nzin met \\t en \\\\' from intern.gesprekken g, generate_series(1, 30) j;
insert into public.app_vlaggen (naam, aan, waarde) values ('proef', true, 'uit de kopie') on conflict (naam) do nothing;
insert into public.films (id, user_id, key, film_id, custom, t, extra, deleted_at, fav) values (pg_temp.u('eigen'), pg_temp.u('m1'), 'm100000000001', 100000000001, true, E'Eigen\nfilm \\ "x"', '{"k": "v\n\\"}', now(), 1);
insert into intern.gesprekken (id, soort, naam, gemaakt_door, naam_door) values (pg_temp.u('groep'), 'groep', 'Groep 🎬 "x" \ y', pg_temp.u('m1'), pg_temp.u('m1'));
insert into intern.beheerders (user_id) values (pg_temp.u('m1'));
insert into intern.geschorst (user_id, door) values (pg_temp.u('m2'), pg_temp.u('m1'));
insert into intern.meldingen (melder, soort, doel, doel_user, film_id, reden, toelichting, status, besluit, afgehandeld_at, gemaild_at, inhoud) values
  (pg_temp.u('m1'), 'review', 'x', pg_temp.u('m2'), 5, 'anders', E'een\ntwee "q"', 'open', null, null, now(), E'inhoud\t\\ x'), (null, 'profiel', 'y', null, null, 'spam', null, 'afgehandeld', 'laten', now(), null, null);
insert into intern.verborgen (soort, doel, doel_user, reden, oud) values ('review', 'x', pg_temp.u('m2'), 'beheer', '{"a": "b\nc\\d", "n": null}'), ('profiel', pg_temp.u('is er niet meer')::text, null, 'automatisch', null),
  ('tmdb_review', '0123456789abcdef01234567', null, 'beheer', null);
insert into public.tmdb_verborgen (review) values ('0123456789abcdef01234567');
insert into intern.ontdek_weg (pad) values ('makers/oud.webp');
insert into intern.aangekomen (user_id, toestel, bon) values (pg_temp.u('m1'), pg_temp.u('telefoon'), pg_temp.u('bon'));
insert into public.account_stand (user_id, gewist_op) values (pg_temp.u('m3'), now()), (pg_temp.u('m4'), null);
insert into public.blokkades (blokker, geblokkeerd) values (pg_temp.u('m1'), pg_temp.u('m2'));
insert into public.makers (id, voornaam, achternaam, leeftijd, citaat_nl, foto, over_nl, toestemming_op, gepubliceerd) values (pg_temp.u('maker'), 'Jan', 'O''Brien "de" \ Groot', 20, E'citaat\nmet enter', 'makers/a.webp', E'over\tmij', date '2026-12-01', true);
insert into public.makers_items (id, maker_id, titel, minuten, beeld, toestemming_op) values (pg_temp.u('item'), pg_temp.u('maker'), 'Titel', 12, 'films/b.webp', date '2026-12-01');
insert into public.maker_vragen (maker_id, nr, vraag_nl, antwoord_nl) values (pg_temp.u('maker'), 1, 'Vraag?', 'Antwoord');
insert into public.maker_weken (maandag, maker_id) values (date '2026-12-21', pg_temp.u('maker'));
insert into public.filmhuizen (id, naam, plaats, toestemming_op) values (pg_temp.u('huis'), 'Huis', 'Plaats', date '2026-12-01');
insert into public.vertoningen (filmhuis_id, item_id, datum, tijd) values (pg_temp.u('huis'), pg_temp.u('item'), date '2026-12-31', '20:15');
insert into public.voorkeuren (id, user_id, name, value) values (pg_temp.u('import'), pg_temp.u('m4'), 'import', '{"films": 214, "op": 1766000000000}');
insert into intern.goud (user_id, films) values (pg_temp.u('m4'), 214);
-- de filmquiz van vorige week, helemaal klaar: de uitslag is er, de kaartjes zijn gestuurd en elke mail is weg. Na het terugzetten valt er dus niets te mailen
insert into intern.gesprekken (id, soort) values (pg_temp.u('quizgroep'), 'quiz'), (pg_temp.u('prijsgesprek'), 'fillem');
insert into intern.gesprek_leden (gesprek_id, user_id) select pg_temp.u('quizgroep'), pg_temp.u('m' || i) from generate_series(1, 5) i;
insert into intern.gesprek_leden (gesprek_id, user_id) values (pg_temp.u('prijsgesprek'), pg_temp.u('m1'));
insert into intern.berichten (id, gesprek_id, tekst, kaart) values (pg_temp.u('uitslag'), pg_temp.u('quizgroep'), 'De uitslag is er.', 'uitslag'),
  (pg_temp.u('kaartjes'), pg_temp.u('prijsgesprek'), E'Veel plezier!\n🎬 \\ "x"', 'kaartjes');
insert into intern.quizzen (id, maandag, genre, films, open_op, dicht_op, films_op, start_op, uitslag_op, sluit_op,
    gesprek_id, besloten_op, aanmeldingen, uitslag_gemaakt_op, spelers, winnaar)
  select pg_temp.u('quiz'), w.maandag, 'horror', '{694,948,1091}', t.*, pg_temp.u('quizgroep'), t.dicht_op, 6, t.uitslag_op, 5, pg_temp.u('m1')
  from (select date_trunc('week', now())::date - 7 as maandag) w, intern.quiz_tijden(w.maandag) t;
insert into intern.quiz_vragen (quiz_id, nr, vraag, antwoorden, goed, film_id, bron, niveau, geschrapt_op, gespeeld, goed_door)
  select pg_temp.u('quiz'), i, 'Vraag "' || i || '" \ 🎬?', array['a, b', '{c}', 'd "e" \', 'null'], 1 + i % 4, 694, E'bron\nmet enter', 'gemiddeld',
    case when i = 9 then now() end, 6, i % 6 from generate_series(1, 15) i;
insert into intern.quiz_deelnemers (quiz_id, user_id, uitgesloten_op, reden, punten, goed, ms, plek) select pg_temp.u('quiz'), pg_temp.u('m' || i),
  case when i = 6 then now() end, case when i = 6 then E'te "snel" \\ é' end, 1500 - i, 11, 40000 + i, i from generate_series(1, 6) i;
insert into intern.quiz_antwoorden (quiz_id, user_id, nr, keuze, ms, weg) select pg_temp.u('quiz'), pg_temp.u('m' || i), nr,
  case when nr <> i then 1 + nr % 4 end, 600 * nr + i, nr = i from generate_series(1, 6) i, generate_series(1, 15) nr;
insert into intern.quiz_akkoord (user_id, regels) select pg_temp.u('m' || i), 1 from generate_series(1, 6) i;
insert into intern.quiz_prijzen (quiz_id, winnaar, plek, gesprek_id, tot, film_id, film2_id, bioscoop, dag, dagdeel, ingevuld_op, gestuurd_op, beelden, created_at)
  select q.id, q.winnaar, 1, pg_temp.u('prijsgesprek'), q.uitslag_op + interval '7 days', 694, 948, E'Bios "\\ é" 🎬', q.maandag + 14, 'avond', now(), now(),
    array['prijs/a.png', 'prijs/"b", {c}.png'], q.uitslag_op from intern.quizzen q;
insert into intern.fouten (dag, versie, toestel, scherm, melding, plek, aantal) values (current_date, '14.0', 'app iOS 18', 'film', 'TypeError: "x", {y}', 'app.js:1:2', 3);
insert into intern.quiz_mails (soort, quiz_id, user_id, created_at, bezig_at, pogingen, gemaild_at)
  select m.soort, q.id, case when m.speler then q.winnaar end, q.uitslag_op, q.uitslag_op, 1, now()
  from intern.quizzen q, (values ('gewonnen', true), ('ingevuld', false), ('kaartjes', true)) m (soort, speler);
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
const md5 = tekst => createHash('md5').update(tekst).digest('hex').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');   // zoals md5(…)::uuid in vul()
const mis = async (db, sql) => { try { await db.exec(sql); return '' } catch (e) { return e.message } };

// ---------- een nacht: de code van de Edge Function ----------
const geheim = await generateHybridIdentity(), openbaar = await identityToRecipient(geheim), cloudflare = new Map();
const PROJECT = 'abcdefghijklmnopqrst', NIEUW = 'nieuwnieuwnieuwnieuw';   // de codes van twee verzonnen projecten
/** Doet zich voor als het pakket postgres, met de database in dit proces. */
const alsPostgres = db => () => ({
  unsafe: async q => (await db.exec(q)).at(-1).rows,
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
    admin: alsServer(db), cfg: { slot: openbaar, adres: 'x', id: 'x', geheim: 'x', database: 'x', projectUrl: `https://${PROJECT}.supabase.co`, regio: 'eu-central-1' },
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
    if (!/^copy .* from stdin;$/i.test(regel)) { p = e + 1; continue }
    await doe(sql.subarray(van, p).toString());
    let q = e + 1; while (!/^\\\.\r?\n/.test(sql.subarray(q, q + 4).toString('latin1'))) q = sql.indexOf(10, q) + 1;
    await db.query(regel.replace(/from stdin;$/i, "from '/dev/blob'"), [], { blob: new Blob([sql.subarray(e + 1, q)]) });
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
/** De verbinding zoals het dashboard hem geeft. Hij wordt nooit gebruikt: psql is hier een scriptje. */
const naar = ref => `postgresql://postgres.${ref}:[YOUR-PASSWORD]@x.invalid:5432/postgres`;
const HIER = naar(PROJECT), ALLES = [geheim, HIER, PROJECT];

try {
  // ---------- 1. een kopie maken ----------
  const A = await metMigraties(await nieuweDb(map)); await vul(A);
  const voor = await afdruk(A), r = await nacht(A), [naam] = cloudflare.keys(), bestand = join(tmp, naam || 'geen');
  zeg(r.status === 200 && r.nodig === true, 'de kopie van vannacht is gemaakt en afgerond', JSON.stringify(r));
  zeg((await nacht(A)).nodig === false, 'een tweede keer in dezelfde nacht doet hij niets');
  zeg(!verschil(voor, await afdruk(A)), 'een kopie maken verandert niets aan de gegevens');
  const leeg = Object.entries(await een(A, 'select rijen from intern.backups')).filter(([, n]) => !n).map(([t]) => t);
  zeg(!leeg.length, 'in elke tabel van de kopie staat iets', `zet bovenin bij vul() ook iets in: ${leeg.join(', ')}`);
  writeFileSync(bestand, cloudflare.get(naam));
  const kijk = await script(A, ['kijk', bestand], [geheim]);
  zeg(kijk.code === 0 && /De kopie is heel/.test(kijk.tekst) && kijk.tekst.includes(PROJECT) && /Accounts: +20/.test(kijk.tekst), 'nakijken: heel, van het goede project, met 20 accounts', kijk.tekst);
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
  const B = await metMigraties(await nieuweDb(map)), LEEG = [geheim, naar(NIEUW), NIEUW], nieuw = await script(B, ['nieuw', bestand], LEEG);
  zeg(nieuw.code === 0, 'terugzetten in een nieuw project', nieuw.tekst);
  zeg(!verschil(voor, await afdruk(B)), `daar zijn alle ${Object.keys(voor).length} tabellen precies gelijk`, verschil(voor, await afdruk(B)));
  const teller = db => een(db, "select last_value from pg_sequences where sequencename = 'berichten_volgnr_seq'");
  zeg(await teller(A) === await teller(B), 'de nummering van berichten loopt door');
  zeg(/duplicate key/.test(await mis(B, 'insert into public.films (id, user_id, key, film_id) select gen_random_uuid(), user_id, key, film_id from public.films limit 1'))
    && /violates foreign key/.test(await mis(B, "insert into public.voorkeuren (id, user_id, name, value) values (gen_random_uuid(), gen_random_uuid(), 'diensten', '[]')")), 'de regels van de database werken daarna weer');
  zeg(await een(B, 'select count(*)::int from auth.sessions') === 0, 'niemand is nog ingelogd');
  await B.exec('begin; select intern.quiz_werk()');   // de taak die daar meteen elke vijf minuten draait; daarna ongedaan, want B blijft het voorbeeld
  const hangt = await een(B, "select string_agg(soort, ', ') from intern.quiz_mails where gemaild_at is null"); await B.exec('rollback');
  zeg(!hangt, 'over de filmquiz die al klaar was, krijgt niemand nog eens een mail', hangt);
  const nogEens = await script(B, ['nieuw', bestand], LEEG);
  zeg(nogEens.code === 1 && /geen nieuw project/.test(nogEens.tekst), "'nieuw' weigert als er al accounts zijn", nogEens.tekst);
  await een(B, 'select intern.backup_bel()');
  zeg(await een(B, 'select url from net.http_request_queue order by id desc limit 1') === `https://${NIEUW}.supabase.co/functions/v1/backup`, 'de cron belt meteen de backupfunctie van het nieuwe project, niet die van het oude');
  const vergeten = await ochtend(B);
  zeg(vergeten.length === 1 && /niet eens begonnen/.test(vergeten[0]), 'vergeet je die functie, dan komt daar de ochtend erna een mail over', vergeten.join('\n'));

  // ---------- zonder ons script: alleen age, gunzip en psql (docs/plan-backup.md, 'Terugzetten zonder ons script') ----------
  const C = await metMigraties(await nieuweDb(map)), d = new Decrypter(); d.addIdentity(geheim);
  const los = gunzipSync(await d.decrypt(cloudflare.get(naam))), VOL = ['intern.woordfilter', 'public.app_vlaggen'], alVol = [];
  for (const t of Object.keys(voor)) if (await een(C, `select count(*)::int from ${t}`)) alVol.push(t);
  zeg(alVol.join() === VOL.join(), 'deze tabellen vullen de migraties zelf al: die moeten eerst leeg', `in de docs staat ${VOL.join(' en ')}, het zijn er nu: ${alVol.join(', ')}`);
  await alsPsql(C, Buffer.concat([Buffer.from(`begin;\ntruncate ${VOL.join(', ')};\n`), los, Buffer.from('commit;\n')]));
  zeg(!verschil(voor, await afdruk(C)), 'het bestand zelf is gewone SQL: ook zonder ons script komt alles precies gelijk terug', verschil(voor, await afdruk(C)));

  // ---------- 3. hetzelfde project, na schade ----------
  await A.exec(`delete from public.films where rating > 50; update public.profielen set weergavenaam = 'stuk'; delete from auth.users where email like 'mens1%';
    insert into auth.users (id, email) values (gen_random_uuid(), 'nieuw@test.invalid'); update public.app_vlaggen set waarde = 'van nu' where naam = 'proef';
    insert into intern.berichten (id, gesprek_id, afzender, tekst) select gen_random_uuid(), id, paar_a, 'na de kopie' from intern.gesprekken limit 5`);
  const stuk = await afdruk(A), hoog = await teller(A);
  const fout = await script(A, ['alles', bestand], [geheim, HIER, 'iets anders']);
  zeg(fout.code === 1 && /niet de code/.test(fout.tekst) && !verschil(stuk, await afdruk(A)), 'de code van het project verkeerd overgetypt: er verandert niets', fout.tekst);
  const verkeerd = await script(A, ['alles', bestand], LEEG);
  zeg(verkeerd.code === 1 && /Deze kopie is van/.test(verkeerd.tekst) && !verschil(stuk, await afdruk(A)), 'een kopie van een ander project wordt geweigerd, en er verandert niets', verkeerd.tekst);
  const alles = await script(A, ['alles', bestand], ALLES), zonder = ['public.app_vlaggen'];
  zeg(alles.code === 0 && !verschil(await afdruk(B, zonder), await afdruk(A, zonder)), 'na schade alles terug: weer precies gelijk', alles.tekst + verschil(await afdruk(B, zonder), await afdruk(A, zonder)));
  zeg(await een(A, "select waarde from public.app_vlaggen where naam = 'proef'") === 'van nu', 'de vlaggen bleven zoals ze stonden (de noodknop dus ook)');
  zeg(hoog > await teller(B) && await teller(A) === hoog, 'een nieuw bericht krijgt nooit een nummer dat een telefoon al kent');
  await A.exec('delete from auth.users');
  const allesWeg = await script(A, ['nieuw', bestand], ALLES);
  zeg(allesWeg.code === 1 && /maakte zelf al backups/.test(allesWeg.tekst), "zijn alle accounts weg, dan is het nog steeds geen nieuw project: 'nieuw' weigert", allesWeg.tekst);
  const weer = await script(A, ['alles', bestand], ALLES);
  zeg(weer.code === 0 && !/Neem dan 'nieuw'/.test(weer.tekst) && !verschil(await afdruk(B, zonder), await afdruk(A, zonder)), "'alles' zet ze gewoon terug", weer.tekst);

  // ---------- het hele draaiboek, met de opdrachten die letterlijk in docs/terugzetten.md staan ----------
  const doc = readFileSync(new URL('../docs/terugzetten.md', import.meta.url), 'utf8'), blok = n => doc.split('```sql ' + n + '\n')[1].split('\n```')[0];
  const van = (...n) => n.map(i => md5(`m${i}`)).sort().join(), wis = i => `insert into public.account_stand (user_id, gewist_op) values ('${van(i)}', now()) on conflict (user_id) do update set gewist_op = now(); ${
    ['films', 'kijkbeurten', 'lijsten', 'voorkeuren'].map(t => `delete from public.${t} where user_id = '${van(i)}'`).join('; ')}`;
  const TIJD = /De tijd die je daar invult[^:]*: (\S+)/.exec(weer.tekst)?.[1] || '', invullen = (naam, tijd = TIJD) => blok(naam).replace('2026-12-23T03:00:00Z', tijd);
  // na de kopie: een nieuw account, 1 verwijderde het zijne, 2 wiste alles, 3 ging op privé, 4 kreeg een andere naam, 5 blokkeerde 8, 6 verwijderde het zijne en
  // begon opnieuw met hetzelfde mailadres en dezelfde naam, en een beheerder verborg de naam van de groep en die van 7
  await A.exec(`insert into auth.users (id, email, email_confirmed_at, created_at) values ('${md5('na')}', 'na@test.invalid', now(), now()); insert into public.profielen (user_id, gebruikersnaam, weergavenaam, code) values ('${md5('na')}', 'na_de_kopie', 'Na', 'abcdefgh');
    delete from auth.users where id = '${van(1)}'; ${wis(2)}; update public.profielen set openbaar = false where user_id = '${van(3)}'; update public.profielen set weergavenaam = 'Andere naam' where user_id = '${van(4)}';
    insert into public.blokkades (blokker, geblokkeerd) values ('${van(5)}', '${van(8)}'); delete from auth.users where id = '${van(6)}';
    insert into auth.users (id, email, email_confirmed_at, created_at) values ('${md5('weer')}', 'Mens6@test.invalid', now(), now()); insert into public.profielen (user_id, gebruikersnaam, weergavenaam, code) values ('${md5('weer')}', 'mens_6', 'Weer', 'bcdefgha');
    select intern.verberg('groep', '${md5('groep')}', '${van(5)}', 'beheer'), intern.verberg('profiel', '${van(7)}', '${van(7)}', 'beheer')`);
  const bewaard = await een(A, invullen('bewaren')), overdoen = (b, anders = x => x) => anders(blok('overdoen')).replace('PLAK HIER', () => JSON.stringify(b));
  const klopt = naam => een(A, `select (select count(*) from auth.users where id = '${van(1)}') = 0 and exists (select 1 from public.profielen where gebruikersnaam = 'na_de_kopie')
    and (select count(*) > 0 and bool_and(deleted_at is not null) from public.films where user_id = '${van(2)}') and (select not openbaar from public.profielen where user_id = '${van(3)}')
    and exists (select 1 from public.profielen where user_id = '${van(4)}' and weergavenaam ${naam}) and exists (select 1 from public.blokkades where blokker = '${van(5)}' and geblokkeerd = '${van(8)}')
    and (select string_agg(u.id || ' ' || p.weergavenaam, ',') from auth.users u left join public.profielen p on p.user_id = u.id where lower(u.email) = 'mens6@test.invalid') = '${md5('weer')} Weer'
    and (select naam from intern.gesprekken where id = '${md5('groep')}') = 'Groep' and (select weergavenaam = 'mens_7' and bio is null from public.profielen where user_id = '${van(7)}')
    and (select string_agg(oud ->> 'naam', '') from intern.verborgen where doel = '${md5('groep')}') like 'Groep 🎬%'`);
  /** Stap 3 en 4: alles terug, en de nieuwe accounts opnieuw maken. Op Supabase doet de dienst voor de accounts dat, hier een gewone rij; net als daar kan het
   *  niet als het mailadres al bezet is. */
  const terug = async () => {
    const s = await script(A, ['alles', bestand], ALLES); await A.exec(blok('vrijmaken').replace('PLAK HIER', () => JSON.stringify(bewaard))); let er = 0;
    for (const u of bewaard.nieuw) er += (await A.query(`insert into auth.users (id, email, email_confirmed_at, created_at) select $1::uuid, $2::text, now(), now()
      where not exists (select 1 from auth.users where lower(email) = lower($2::text)) returning id`, [u.id, u.email])).rows.length;
    return s.code === 0 && er === bewaard.nieuw.length;
  };
  zeg(await terug() && !await klopt("= 'Andere naam'") && !await mis(A, overdoen(bewaard)) && await klopt("= 'Andere naam'"), 'het draaiboek: na het terugzetten staat ook weer goed wat er na de kopie gebeurde', JSON.stringify(bewaard).slice(0, 600));
  await A.exec(invullen('merk'));
  zeg(await een(A, "select waarde from public.app_vlaggen where naam = 'teruggezet'") === TIJD && !Number.isNaN(Date.parse(TIJD)), 'en de telefoons horen vanaf welke tijd ze opnieuw moeten opsturen', TIJD);
  const kapotte = { ...bewaard, profielen: bewaard.profielen.map(p => (p.user_id === md5('weer') ? p : { ...p, weergavenaam: 'stuk' })) }, weinig = s => s.replace('hooguit int := 20', 'hooguit int := 5');
  await terug(); const ervoor = await afdruk(A), rem = await mis(A, overdoen(kapotte, weinig));
  zeg(/te veel profielen/.test(rem) && !verschil(ervoor, await afdruk(A)), 'zit de ramp ook in de profielen, dan stopt hij, en er verandert niets', rem);
  zeg(!await mis(A, overdoen(kapotte, s => weinig(s).replace('alleen_prive boolean := false', 'alleen_prive boolean := true'))) && await klopt("not in ('stuk', 'Andere naam')")
    && await een(A, `select count(*)::int from public.profielen where weergavenaam = 'stuk' and user_id <> '${md5('na')}'`) === 0, "met 'alleen_prive' blijven de namen uit de kopie staan, en privé blijft privé");
  await script(A, ['alles', bestand], ALLES);

  // ---------- 4. een stukje terug: 'Een deel herstellen' uit het draaiboek ----------
  /** Van wie is er iets anders dan in de kopie? Zonder updated_at: die hoort nieuwer te zijn, want daardoor halen de telefoons het op. */
  const EIGEN = ['films', 'kijkbeurten', 'lijsten', 'voorkeuren', 'profielen'], anders = async () => (await A.query(`select distinct wie from (${EIGEN.map(t =>
    `select coalesce(nu.user_id, h.user_id) as wie from public.${t} nu full join herstel.public_${t} h on ${t === 'profielen' ? 'h.user_id = nu.user_id' : 'h.id = nu.id'} where to_jsonb(nu) - 'updated_at' is distinct from to_jsonb(h) - 'updated_at'`).join(' union all ')}) x`))
    .rows.map(r => r.wie).sort().join();
  const heelA = await afdruk(A), naast = await script(A, ['ernaast', bestand], ALLES);
  zeg(naast.code === 0 && !verschil(heelA, await afdruk(A)) && !await anders(), 'de kopie ernaast zetten raakt de echte tabellen niet', naast.tekst);
  zeg(/permission denied/.test(await mis(A, 'set role authenticated; select * from herstel.auth_users')), 'de app kan er niet bij'); await A.exec('reset role');
  // na de kopie zette 5 zijn profiel op privé, wiste 6 alles, verwijderde 7 zijn account, haalde 8 zijn reviews weg en zette 9 de zijne op privé
  await A.exec(`update public.profielen set openbaar = false where user_id = '${van(5)}'; delete from auth.users where id = '${van(7)}'; ${wis(6)};
    update public.kijkbeurten set deleted_at = now(), rev = '' where user_id = '${van(8)}'; update public.kijkbeurten set openbaar = false where user_id = '${van(9)}'`);
  const zelf = van(5, 6, 7, 8, 9), blijft = () => een(A, `select (select not p.openbaar and p.weergavenaam = h.weergavenaam from public.profielen p join herstel.public_profielen h using (user_id) where user_id = '${van(5)}')
    and (select bool_and(deleted_at is not null) from public.kijkbeurten where user_id = '${van(8)}')
    and (select bool_or(h.openbaar) and not bool_or(k.openbaar) and bool_and(k.rev is not distinct from h.rev) from public.kijkbeurten k join herstel.public_kijkbeurten h using (id) where k.user_id = '${van(9)}')`);
  zeg(await anders() === zelf && await blijft(), 'wat vijf mensen na de kopie zelf deden');
  const tijd = () => een(A, "select to_char(clock_timestamp() at time zone 'utc', 'YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"')"), mis1 = await tijd();
  await A.exec(`update public.films set rating = 10, fav = 1; update public.kijkbeurten set rev = 'stuk', r = null; update public.lijsten set deleted_at = now(); update public.voorkeuren set value = '[]'; update public.profielen set weergavenaam = 'stuk'`);
  const mis2 = await tijd(), veel = await anders();
  await A.exec(blok('herstellen').replace('2026-12-23T09:14:00Z', mis1).replace('2026-12-23T09:15:00Z', mis2));
  zeg(veel.split(',').length === 20 && await anders() === zelf && await blijft(), "'herstellen' uit het draaiboek: verkeerde gegevens terug naar de kopie, en wat die vijf zelf deden blijft zo", await anders());
  await A.exec(`delete from public.films where user_id in ('${van(3)}', '${van(4)}'); delete from public.kijkbeurten where user_id = '${van(4)}'; delete from public.lijsten where user_id = '${van(3)}'; delete from public.voorkeuren`);
  await A.exec(blok('terughalen'));
  zeg(await anders() === zelf, "'terughalen' uit het draaiboek: wat weg was is terug, maar niet van wie alles wiste of zijn account verwijderde", await anders());
  zeg(await een(A, `select count(*)::int from intern.goud where user_id = '${van(4)}'`) === 1, 'en wie een gouden stoel had, heeft die weer');
  zeg(await een(A, "select waarde from public.app_vlaggen where naam = 'teruggezet'") === '2026-12-23T03:00:00Z' && await een(A, "select (select min(updated_at) from public.voorkeuren) > at from public.app_vlaggen where naam = 'teruggezet'"),
    'en de telefoons weten dat ze moeten opsturen wat er na de kopie bij kwam');
  const dubbel = await script(A, ['ernaast', bestand], ALLES);
  zeg(dubbel.code === 1 && /Er staat al een kopie/.test(dubbel.tekst), 'er kan er maar één tegelijk naast staan', dubbel.tekst);
  const weg = await script(A, ['weg'], [HIER, PROJECT]);
  zeg(weg.code === 0 && await een(A, "select to_regnamespace('herstel') is null"), 'en weer weg', weg.tekst);

  // ---------- 5. kapot, nagemaakt of te oud ----------
  const heel = Buffer.from(cloudflare.get(naam)), nu = await afdruk(A), kapot = join(tmp, 'kapot.age');
  for (const [wat, data] of [['een halve kopie', heel.subarray(0, heel.length >> 1)], ['een kopie zonder de laatste byte', heel.subarray(0, -1)],
    ['een kopie met één beschadigde byte', Buffer.from(heel.map((x, i) => i === heel.length >> 1 ? x ^ 1 : x))]]) {
    writeFileSync(kapot, data);
    const k = await script(A, ['alles', kapot], ALLES);
    zeg(k.code === 1 && /beschadigd/.test(k.tekst) && !verschil(nu, await afdruk(A)), `${wat} wordt geweigerd, en er verandert niets`, k.tekst);
  }
  const ander = await script(A, ['alles', bestand], [await generateHybridIdentity(), HIER, PROJECT]);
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
  zeg(tekst.code === 0 && await een(A, "select (select count(*) from herstel.public_films) = (select (rijen ->> 'public.films')::int from intern.backups order by nacht limit 1)"), 'ernaast zetten lukt dan nog wel', tekst.tekst);
  await A.exec("update intern.backups set nacht = nacht - 1, begonnen_at = begonnen_at - interval '1 day'");
  const morgen = await nacht(A);
  zeg(morgen.nodig === true && await een(A, "select rijen ? 'public.recensies' from intern.backups order by nacht desc limit 1"), 'een nieuwe tabel gaat de nacht erna vanzelf mee', JSON.stringify(morgen));
} finally { psql.close() }
console.log(fouten ? `Er ging iets mis: ${fouten}.` : `Alles goed: een kopie van deze versie (migratie ${migraties().at(-1).split('_')[0]}) is terug te zetten.`);
process.exit(fouten ? 1 : 0);
