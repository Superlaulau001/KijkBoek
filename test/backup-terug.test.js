// Een backup van de server terugzetten (tools/backup-terug.mjs): mag het, welke SQL komt eruit, en wat zegt het script bij een verkeerd bestand of een
// verkeerde sleutel. Of de SQL ook echt werkt, laat tools/backup-proef.mjs zien: de hele keten met een echte Postgres.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { oordeel, sqlErnaast, sqlKijk, sqlVervang, sqlWeg, verbinding } from '../tools/backup-sql.mjs';
import { lees, sha256 } from '../supabase/functions/backup/vorm.js';
import { maakSlot } from '../supabase/functions/backup/pakketten.js';
import { Encrypter, generateHybridIdentity, identityToRecipient } from '../supabase/functions/backup/vast/age.js';

const HIER = 'abcdefghijklmnopqrst', ANDER = 'ozdkidllkamoddzpiedu';
const TEKST = `-- Fillem-backup vorm 1, project ${HIER}, migratie 20261224124539, gemaakt 2026-12-25T04:10:03Z
-- rijen {"auth.users":1,"intern.berichten":2,"public.app_vlaggen":1,"public.films":1}
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SET session_replication_role = replica;

COPY "auth"."users" ("id", "email") FROM stdin;
u1\ta@test.invalid
\\.

COPY "intern"."berichten" ("id", "te'kst") FROM stdin;
b1\tHoi; drop table public.films;
b2\t\\\\.
\\.

COPY "public"."app_vlaggen" ("naam", "aan") FROM stdin;
appDicht\tf
\\.

COPY "public"."films" ("id", "gek ""x""") FROM stdin;
f1\t\\N
\\.

SELECT pg_catalog.setval('"intern"."berichten_volgnr_seq"', 812, true);
`;
const buf = Buffer.from(`${TEKST}-- einde ${sha256(Buffer.from(TEKST))}\n`), k = lees(buf);
const sql = delen => delen.map(String).join('');
/** De SQL zonder de rijen: wat de server als opdracht te zien krijgt. */
const opdrachten = tekst => tekst.replace(/( from stdin;\n)[\s\S]*?\n?\\\.\n/g, '$1');

// ---------- de verbinding ----------
test('de verbinding uit het dashboard: het project eruit gehaald, het wachtwoord nooit doorgegeven', () => {
  const pooler = 'aws-1-eu-central-1.pooler.supabase.com:5432/postgres', ref = 'abcdefghijklmnopqrst';
  for (const plek of ['[YOUR-PASSWORD]', '[YOUR-DATABASE-PASSWORD]']) {
    assert.deepEqual(verbinding(` postgresql://postgres.${ref}:${plek}@${pooler}\n`), { adres: `postgresql://postgres.${ref}@${pooler}?sslmode=require`, ref, metWachtwoord: false }, plek);
  }
  assert.deepEqual(verbinding(`"postgres://postgres.${ref}:ge%40heim@${pooler}"`), { adres: `postgresql://postgres.${ref}@${pooler}?sslmode=require`, ref, metWachtwoord: true });
  assert.equal(verbinding(`postgresql://postgres:[YOUR-PASSWORD]@db.${ref}.supabase.co:5432/postgres`).ref, ref);
  assert.equal(verbinding('postgresql://postgres@localhost:54322/postgres').ref, 'lokaal');
  for (const w of ['100%zeker', '%', '%zz', 'a%20b']) assert.deepEqual(verbinding(`postgresql://postgres.${ref}:${w}@${pooler}`), { adres: `postgresql://postgres.${ref}@${pooler}?sslmode=require`, ref, metWachtwoord: true }, w);
  for (const x of ['', 'hallo', 'https://supabase.com', `postgresql://${pooler}`, `postgresql://postgres@${pooler}`, `postgresql://postgres.kort@${pooler}`]) assert.ok(verbinding(x).fout, x);
});

// ---------- mag het? ----------
const KOLOMMEN = { 'auth.users': ['id', 'email', 'nieuw'], 'intern.berichten': ['id', "te'kst"], 'public.app_vlaggen': ['naam', 'aan'], 'public.films': ['id', 'gek "x"'] };
const server = (anders = {}) => ({ migratie: '20261224124539', accounts: 3, kopieen: 5, bekend: true, herstel: false, kolommen: KOLOMMEN,
  ook_leeg: ['auth.sessions', 'intern.verzoek_teller'], blijft: ['intern.backups', 'public.tmdb_cache'], ...anders });
const mag = (stand, anders, opties) => oordeel(stand, k, server(anders), { ref: HIER, ...opties });
const nieuw = (anders, opties) => mag('nieuw', { accounts: 0, kopieen: 0, bekend: false, ...anders }, { ref: ANDER, ...opties });
const stil = { nee: [], letOp: [] };
test('alles in orde: het mag, zonder waarschuwing', () => {
  assert.deepEqual(mag('alles'), stil);
  assert.deepEqual(nieuw().nee, []);
  assert.deepEqual(mag('ernaast'), stil);
});
test('een kopie van een ander project: niet, tenzij je het zeker weet; een nieuw project is altijd een ander', () => {
  for (const stand of ['alles', 'ernaast']) {
    assert.deepEqual(mag(stand, { bekend: false }, { ref: ANDER }).nee, [`Deze kopie is van een project dat ik niet ken (${HIER}), en dit is het testproject (${ANDER}). Weet je het zeker, zet er dan --toch achter.`], stand);
    assert.deepEqual(mag(stand, { bekend: false }, { ref: ANDER, toch: true }), { nee: [], letOp: [`Deze kopie is van een project dat ik niet ken (${HIER}), en dit is het testproject (${ANDER}).`] }, stand);
    assert.deepEqual(mag(stand, {}, { ref: 'lokaal' }), stil, 'op je eigen Mac mag alles');
  }
  assert.doesNotMatch(nieuw().letOp.join(), /en dit is/);
});
test('een bestand dat de server niet kent: niet, tenzij je het zeker weet', () => {
  for (const stand of ['alles', 'ernaast']) assert.match(mag(stand, { bekend: false, accounts: 0 }).nee.join(), /staat niet in de lijst.*--toch/, stand);
  const toch = mag('alles', { bekend: false }, { toch: true });
  assert.deepEqual([toch.nee, toch.letOp.length], [[], 1], 'met --toch blijft de waarschuwing staan');
  // is er geen lijst, dan zegt alleen de tijd bij Cloudflare of het bestand echt van die nacht is: die kan een ander niet verzinnen
  for (const r of [nieuw(), nieuw({ kopieen: undefined }), mag('alles', { bekend: false, kopieen: 0 })]) assert.match(r.letOp[0], /geen lijst met kopieën.*bij Cloudflare.*na 'Gemaakt'.*gebruik het dan niet/);
});
test('een project met accounts of met backups is geen nieuw project: ook niet als alle accounts net weg zijn', () => {
  assert.deepEqual(nieuw({ accounts: 3 }).nee, ["Er staan al 3 accounts op deze server, dus dit is geen nieuw project. Neem 'alles' in plaats van 'nieuw'."]);
  assert.match(nieuw({ kopieen: 5 }).nee.join(), /maakte zelf al backups, dus dit is geen nieuw project.*Neem 'alles'/);
  assert.match(mag('alles', { accounts: 0, kopieen: 0 }).letOp.join(), /Neem dan 'nieuw'/);
  assert.deepEqual(mag('alles', { accounts: 0 }), stil, "bij een leeg project met backups geen tip om 'nieuw' te nemen: dan gaat de noodknop uit");
});
test('de server moet minstens zo nieuw zijn als de kopie; is hij nieuwer, dan komen de latere migraties in beeld', () => {
  assert.match(mag('alles', { migratie: '20261223000000' }).nee.join(), /loopt achter/);
  assert.match(nieuw({ migratie: undefined, accounts: undefined, kopieen: undefined, kolommen: {} }).nee.join(), /nog geen tabellen/);
  const later = mag('alles', { migratie: '20270102000000' }, { migraties: ['20261224124539', '20270101000000', '20270102000000', '20270103000000'] });
  assert.deepEqual(later.nee, []);
  assert.match(later.letOp.join(), /\(20270101000000, 20270102000000\)/);
});
test('een kolom of tabel die niet meer bestaat: niet, met de namen erbij; ernaast zetten kan dan nog wel', () => {
  const kolommen = { ...KOLOMMEN, 'public.films': ['id'], 'intern.berichten': undefined };
  assert.match(mag('alles', { kolommen }).nee.join(), /intern\.berichten, public\.films\.gek "x"/);
  assert.deepEqual(mag('ernaast', { kolommen }).nee, []);
  assert.deepEqual(mag('alles', { kolommen: { ...KOLOMMEN, 'public.app_vlaggen': undefined } }).nee, [], 'de vlaggen worden bij alles niet aangeraakt');
});
test('andere tabellen die leeg worden: van Supabase zelf mag niet, van ons met een waarschuwing', () => {
  assert.match(mag('alles', { ook_leeg: ['auth.sessions', 'storage.objects'] }).nee.join(), /storage\.objects/);
  const { nee, letOp } = mag('alles', { ook_leeg: ['public.recensies'], blijft: ['public.los'] });
  assert.deepEqual(nee, []);
  assert.match(letOp.join(), /worden toch leeg: public\.recensies\..*blijven zoals ze zijn: public\.los\./);
});
test('er kan maar één kopie naast de echte tabellen staan', () => assert.match(mag('ernaast', { herstel: true }).nee.join(), /Haal die eerst weg/));

// ---------- de SQL ----------
test('alles vervangen: één transactie, eerst leeg, dan elke tabel met precies zijn rijen, dan natellen', () => {
  const t = sql(sqlVervang('alles', k, buf));
  assert.match(t, /^begin;\n/); assert.match(t, /\ncommit;\n$/);
  assert.equal(t.match(/^(begin|commit|rollback);/gm).length, 2, 'nergens tussendoor vastgelegd');
  assert.match(t, /set local statement_timeout = 0;/);
  assert.match(t, /\ntruncate "auth"\."users", "intern"\."berichten", "public"\."films" cascade;\n/);
  assert.ok(t.indexOf('session_replication_role = replica') < t.indexOf('truncate') && t.indexOf('truncate') < t.indexOf('copy '));
  assert.ok(t.includes('copy "intern"."berichten" ("id", "te\'kst") from stdin;\nb1\tHoi; drop table public.films;\nb2\t\\\\.\n\\.\n'));
  assert.ok(t.includes('copy "public"."films" ("id", "gek ""x""") from stdin;\nf1\t\\N\n\\.\n'));
  assert.doesNotMatch(opdrachten(t), /drop table|test\.invalid/, 'wat in een rij staat, wordt nooit een opdracht');
  for (const [tabel, n] of [['"auth"."users"', 1], ['"intern"."berichten"', 2], ['"public"."films"', 1]]) assert.ok(t.includes(`from ${tabel}; if n <> ${n} then raise exception`), tabel);
});
test("de vlaggen gaan alleen mee naar een nieuw project: anders gaat de noodknop halverwege uit", () => {
  assert.doesNotMatch(sql(sqlVervang('alles', k, buf)), /app_vlaggen/);
  assert.match(sql(sqlVervang('nieuw', k, buf, ANDER)), /truncate [^;]*"public"\."app_vlaggen"[^;]*;[\s\S]*copy "public"\."app_vlaggen"/);
});
test('een nieuw project weet meteen zijn eigen adres, en dat er elke nacht een backup hoort te komen', () => {
  const t = sql(sqlVervang('nieuw', k, buf, ANDER)), eigen = t.indexOf(`select public.zet_project_url('https://${ANDER}.supabase.co');\ninsert into intern.backups (`);
  assert.ok(eigen > t.lastIndexOf('copy ') && eigen < t.indexOf('\ncommit;\n'), 'in dezelfde transactie: mislukt dit, dan is er niets veranderd');
  for (const x of [sqlVervang('alles', k, buf, ANDER), sqlVervang('nieuw', k, buf, 'lokaal')]) assert.doesNotMatch(sql(x), /zet_project_url|insert into/);
});
test('de nummering van berichten gaat nooit terug: een telefoon ziet een nieuw bericht met een oud nummer niet', () => {
  assert.match(sql(sqlVervang('alles', k, buf)), /setval\(''"intern"\."berichten_volgnr_seq"'', greatest\(812, \(select last_value from "intern"\."berichten_volgnr_seq"\)\), true\)/);
});
test('ernaast: alles in het schema herstel, dicht voor de app; wat niet meer bestaat, wordt tekst', () => {
  const { 'intern.berichten': _, ...kolommen } = KOLOMMEN, t = sql(sqlErnaast(k, buf, server({ kolommen }))), o = opdrachten(t);
  assert.match(o, /create table herstel\."public_films" as select "id", "gek ""x""" from "public"\."films" with no data;/);
  assert.match(o, /create table herstel\."intern_berichten" \("id" text, "te'kst" text\);/);
  assert.equal(o.match(/enable row level security/g).length, k.blokken.length);
  assert.match(o, /revoke all on all tables in schema herstel from public, anon, authenticated, service_role;/);
  assert.doesNotMatch(o, /truncate|delete|insert|update|drop|setval|session_replication_role/, 'de echte tabellen blijven zoals ze zijn');
  for (const m of o.matchAll(/^copy (\S+)/gm)) assert.match(m[1], /^herstel\./);
  assert.match(sqlWeg(), /\ndrop schema if exists herstel cascade;\ncommit;\n$/);
});
test('kijken verandert niets', () => {
  const t = sqlKijk(k, 'a'.repeat(64));
  assert.match(t, /^begin read only;\n/);
  assert.doesNotMatch(t, /\b(truncate|delete|insert|update|drop|create|alter)\b/i);
});

// ---------- het script ----------
const geheim = await generateHybridIdentity(), dicht = await maakSlot(Encrypter, await identityToRecipient(geheim))(gzipSync(buf));
const map = mkdtempSync(join(tmpdir(), 'backup-terug-')), pad = (naam, data) => { const p = join(map, naam); writeFileSync(p, data); return p };
const goed = pad('goed.age', dicht);
const draai = (args, antwoorden = [], env = {}) => { const r = spawnSync(process.execPath, ['tools/backup-terug.mjs', ...args], { input: antwoorden.join('\n') + '\n', encoding: 'utf8', env: { ...process.env, ...env } }); return { code: r.status, tekst: r.stdout + r.stderr } };
test('kijk: heel, met tijd en aantallen, en zonder de sleutel of gegevens van mensen op het scherm', () => {
  const r = draai(['kijk', goed], [geheim]);
  assert.equal(r.code, 0, r.tekst);
  assert.match(r.tekst, /De kopie is heel\.\n {2}Van: +een project dat ik niet ken \(abcdefghijklmnopqrst\)\n {2}Gemaakt: +vrijdag 25 december 2026 om 05:10 \(2026-12-25T04:10:03Z\)\n {2}Accounts: +1\n/);
  assert.ok(r.tekst.includes(sha256(dicht)));
  assert.doesNotMatch(r.tekst, /AGE-SECRET-KEY-PQ|test\.invalid/);
});
test('een verkeerde sleutel, een beschadigd bestand of een ander bestand: een gewone zin, geen foutcode', async () => {
  const stuk = Uint8Array.from(dicht); stuk[dicht.length - 5] ^= 1;
  for (const [args, sleutel, wat] of [
    [['kijk', goed], await generateHybridIdentity(), /past niet op dit bestand, of het bestand is beschadigd/], [['kijk', goed], geheim.slice(0, -3), /niet compleet of verkeerd overgenomen/],
    [['kijk', pad('stuk.age', stuk)], geheim, /beschadigd/], [['kijk', pad('half.age', dicht.subarray(0, 900))], geheim, /beschadigd/], [['kijk', pad('ander.age', 'hallo')], geheim, /beschadigd/],
    [['kijk', join(map, 'bestaat-niet')], geheim, /is er niet/], [['kijk', goed], 'iets anders', /geen antwoord/]
  ]) { const r = draai(args, [sleutel]); assert.equal(r.code, 1); assert.match(r.tekst, wat); assert.doesNotMatch(r.tekst, /\n {4}at /, 'geen lijst met regels code') }
});
test('een verkeerd wachtwoord verandert niets; valt de verbinding halverwege weg, dan is dat niet zeker', () => {
  const adres = `postgresql://postgres.${HIER}:[YOUR-DATABASE-PASSWORD]@x.invalid:5432/postgres`;
  const met = (naam, einde) => { const p = join(map, naam); writeFileSync(p, `#!/bin/sh\ncat > /dev/null\n${einde}\n`, { mode: 0o755 }); return draai(['weg'], [adres, HIER], { PSQL: p }) };
  for (const [naam, einde, wel, niet] of [
    ['niet-binnen', 'exit 2', /Er is niets veranderd\.\nKlopt het wachtwoord\?/, /viel weg/], ['viel-weg', 'echo verbonden; exit 2', /viel weg\. Kijk eerst of het toch gelukt is/, /niets veranderd/],
    ['fout-in-sql', 'echo verbonden; exit 3', /Er ging iets mis .*Er is niets veranderd/, /viel weg/]
  ]) { const r = met(naam, einde); assert.equal(r.code, 1, naam); assert.match(r.tekst, wel, naam); assert.doesNotMatch(r.tekst, niet, naam) }
  const goed = met('gelukt', 'echo verbonden'); assert.equal(goed.code, 0, goed.tekst); assert.match(goed.tekst, /de kopie ernaast is weg/);
});
test('een verkeerde aanroep laat zien hoe het wel moet', () => {
  for (const args of [[], ['iets'], ['kijk'], ['alles'], ['weg', goed], ['sleutel', goed], ['kijk', goed, goed]]) { const r = draai(args); assert.equal(r.code, 1); assert.match(r.tekst, /backup-terug\.mjs kijk <bestand>/) }
});

// ---------- een nieuwe sleutel ----------
/** Het script draaien met een nagemaakt klembord en een eigen thuismap: nooit het echte klembord van degene die de tests draait. */
function maak(thuis = mkdtempSync(join(tmpdir(), 'backup-sleutel-'))) {
  const bord = join(thuis, 'klembord'), nep = join(thuis, 'pbcopy'), slot = join(thuis, 'fillem-slot.txt');
  writeFileSync(nep, `#!/bin/sh\ncat > '${bord}'\n`, { mode: 0o755 });
  const p = spawn(process.execPath, ['tools/backup-terug.mjs', 'sleutel'], { env: { ...process.env, HOME: thuis, PBCOPY: nep } });
  let tekst = '', gezien = 0; for (const s of [p.stdout, p.stderr]) s.on('data', d => { tekst += d });
  const uit = new Promise(ok => p.on('close', ok));
  /** Wachten tot dit er ná de vorige keer bij kwam, en dan antwoorden. */
  const na = async (wat, antwoord) => {
    for (let i = 0; !tekst.includes(wat, gezien); i++) { if (i > 1000) assert.fail(`'${wat}' kwam niet:\n${tekst}`); await new Promise(r => setTimeout(r, 10)) }
    gezien = tekst.indexOf(wat, gezien) + wat.length; if (antwoord !== undefined) p.stdin.write(antwoord + '\n');
  };
  return { thuis, slot, na, stop: () => p.stdin.end(), klembord: () => readFileSync(bord, 'utf8'), klaar: async () => ({ code: await uit, tekst }) };
}
test('sleutel: hij staat alleen op het klembord, en het slot komt er pas als je hem goed terugplakt', async () => {
  const s = maak(); await s.na('Druk op Enter');
  const nieuweSleutel = s.klembord(); assert.match(nieuweSleutel, /^AGE-SECRET-KEY-PQ-1[0-9A-Z]{50,}$/);
  await s.na('', ''); await s.na('Plak de geheime sleutel', geheim);
  assert.equal(s.klembord(), '', 'wat je plakt, komt dus uit je wachtwoordbeheerder');
  await s.na('Dit is een andere sleutel'); await s.na('Plak de geheime sleutel', nieuweSleutel.slice(0, -1));
  await s.na('Dit is een andere sleutel'); assert.equal(existsSync(s.slot), false, 'nog geen slot'); await s.na('Plak de geheime sleutel', nieuweSleutel);
  const { code, tekst } = await s.klaar();
  assert.equal(code, 0, tekst); assert.match(tekst, /De sleutel klopt/); assert.equal(s.klembord(), '');
  assert.equal(readFileSync(s.slot, 'utf8'), `BACKUP_SLOT=${await identityToRecipient(nieuweSleutel)}\n`);
  assert.equal(tekst.includes(nieuweSleutel.slice(20, 40)), false, 'nooit op het scherm');

  const weer = maak(s.thuis), r = await weer.klaar();
  assert.equal(r.code, 1); assert.match(r.tekst, /al een sleutel gemaakt/); assert.equal(readFileSync(s.slot, 'utf8'), `BACKUP_SLOT=${await identityToRecipient(nieuweSleutel)}\n`);
});
test('sleutel: halverwege gestopt, dan is er niets en is het klembord leeg', async () => {
  const s = maak(); await s.na('Druk op Enter'); assert.notEqual(s.klembord(), ''); s.stop();
  const { code, tekst } = await s.klaar(); assert.equal(code, 1); assert.match(tekst, /geen antwoord/); assert.equal(s.klembord(), ''); assert.equal(existsSync(s.slot), false);
});
