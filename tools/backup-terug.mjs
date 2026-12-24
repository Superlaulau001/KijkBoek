#!/usr/bin/env node
// De sleutel van de server-backup maken, en een backup nakijken of terugzetten (docs/plan-backup.md). Alles terugzetten doe je met het draaiboek ernaast:
// docs/terugzetten.md.
//
//   node tools/backup-terug.mjs sleutel             een nieuwe sleutel maken, en nakijken of je hem goed bewaard hebt
//   node tools/backup-terug.mjs kijk <bestand>      is de kopie heel, en wat zit erin? Maakt geen verbinding
//   node tools/backup-terug.mjs ernaast <bestand>   de kopie náást de echte tabellen zetten (schema herstel), om er een stukje uit terug te halen
//   node tools/backup-terug.mjs weg                 die kopie ernaast weer weghalen
//   node tools/backup-terug.mjs alles <bestand>     alles terugzetten in een project dat nog bestaat. De vlaggen blijven zoals ze staan
//   node tools/backup-terug.mjs nieuw <bestand>     alles in een nieuw, leeg project zetten. Eerst de migraties erop
//
// <bestand> is de kopie zoals je hem bij Cloudflare downloadt (fillem-….sql.gz.age). Het script vraagt om de geheime sleutel en om de verbinding, laat
// zien welk project het is en wat er gaat gebeuren, en doet pas iets nadat je de code van het project hebt overgetypt. Het wachtwoord van de database
// vraagt psql zelf, twee keer: één keer om te kijken, één keer om het te doen. De sleutel en de uitgepakte kopie komen nooit op de schijf.
// Nodig: psql (brew install libpq).
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { Readable, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { gunzipSync } from 'node:zlib';
import { maakSlot } from '../supabase/functions/backup/pakketten.js';
import { Decrypter, Encrypter, generateHybridIdentity, identityToRecipient } from '../supabase/functions/backup/vast/age.js';
import { lees, sha256, BackupFout } from '../supabase/functions/backup/vorm.js';
import { oordeel, project, sqlErnaast, sqlKijk, sqlVervang, sqlWeg, verbinding } from './backup-sql.mjs';

const STANDEN = {
  sleutel: '', kijk: '', weg: 'Dit haalt de kopie naast de echte tabellen weg. De echte tabellen blijven zoals ze zijn.',
  ernaast: 'Dit zet de kopie naast de echte tabellen. Aan de echte tabellen verandert niets.',
  alles: 'Dit gooit alle accounts en gegevens op deze server weg, en zet die uit de kopie ervoor in de plaats. Iedereen moet daarna opnieuw inloggen.',
  nieuw: 'Dit vult dit nieuwe project met alles uit de kopie.'
};
/** Een reden om te stoppen die geen fout in het script is. */
class Stop extends Error {}
const zeg = tekst => process.stdout.write(tekst + '\n');

// ---------- vragen ----------
// Zonder toetsenbord (een test, of een wachtwoordbeheerder die de sleutel doorgeeft) komt elk antwoord van een eigen regel.
const regels = process.stdin.isTTY ? null : createInterface({ input: process.stdin })[Symbol.asyncIterator]();
/** Eén vraag. goed(regel) → het antwoord, of iets leegs: dan vraagt hij het nog eens. geheim: je ziet niets terwijl je plakt. */
async function vraag(tekst, goed, { geheim = false, anders = '' } = {}) {
  process.stdout.write(tekst);
  if (regels) {
    for (;;) {
      const r = await regels.next(); if (r.done) { zeg(''); throw new Stop('Er kwam geen antwoord.') }
      const a = goed(r.value.trim()); if (a) { zeg(''); return a }
    }
  }
  // per vraag een nieuwe: na close() is het toetsenbord weer vrij, ook voor psql dat om het wachtwoord vraagt
  const rl = createInterface({ input: process.stdin, output: geheim ? new Writable({ write: (d, e, klaar) => klaar() }) : process.stdout, terminal: true });
  try {
    return await new Promise((ok, nee) => {
      rl.on('line', r => {
        try { const a = goed(r.trim()); if (a) ok(a); else if (r.trim() && !r.startsWith('#') && anders) process.stdout.write('\n' + anders) } catch (e) { nee(e) }
      });
      rl.on('close', () => nee(new Stop('Gestopt. Er is niets veranderd.')));   // Ctrl-C of Ctrl-D
    });
  } finally { rl.close(); if (geheim) zeg('') }
}
const vraagSleutel = () => vraag('Plak de geheime sleutel en druk op Enter. Je ziet niets terwijl je plakt: ',
  r => /^AGE-SECRET-KEY-(PQ-)?1[0-9A-Z]+$/i.exec(r)?.[0], { geheim: true, anders: 'Dat is geen geheime sleutel: die begint met AGE-SECRET-KEY. Probeer het nog eens: ' });

// ---------- een nieuwe sleutel ----------
const SLOT = join(homedir(), 'fillem-slot.txt');
const klembord = tekst => { if (spawnSync(process.env.PBCOPY || 'pbcopy', { input: tekst }).status !== 0) throw new Stop('Ik kan niet bij het klembord. Er is geen sleutel gemaakt.') };
/** De geheime helft komt alleen op het klembord, nooit op het scherm of de schijf. De openbare helft komt er pas als je de geheime goed bewaard hebt. */
async function maakSleutel() {
  if (existsSync(SLOT)) throw new Stop(`Je hebt al een sleutel gemaakt: het slot staat in ${SLOT}. Wil je echt een nieuwe, haal dat bestand dan eerst weg.`);
  const geheim = await generateHybridIdentity(), openbaar = await identityToRecipient(geheim);
  // geen vergelijking van letters, maar een echte proef: op slot zoals de server het doet, en open met wat jij plakt
  const proef = randomBytes(32), dicht = await maakSlot(Encrypter, openbaar)(proef);
  const past = async sleutel => { const d = new Decrypter(); try { d.addIdentity(sleutel); return proef.equals(await d.decrypt(dicht)) } catch { return false } };
  try {
    klembord(geheim);
    zeg(`Er staat nu een nieuwe geheime sleutel op je klembord. Je ziet hem hier niet, en hij staat nergens op de schijf.

  1. Plak hem in je wachtwoordbeheerder en sla hem op, bijvoorbeeld als 'Fillem backup'.
  2. Neem hem daaruit ook over op een tweede plek, bijvoorbeeld op papier.
`);
    await vraag('Druk op Enter als hij in je wachtwoordbeheerder staat. ', () => true, { geheim: true });   // geheim: hij staat nog op het klembord
    klembord('');
    zeg('Het klembord is weer leeg. Kopieer de sleutel nu uit je wachtwoordbeheerder: zo weten we dat hij daar goed in staat.');
    while (!await past(await vraagSleutel())) zeg('Dit is een andere sleutel, of niet de hele. Kopieer hem nog eens. Staat hij er niet goed in, druk dan op Ctrl-C en begin opnieuw.');
  } finally { klembord('') }
  writeFileSync(SLOT, `BACKUP_SLOT=${openbaar}\n`, { mode: 0o600, flag: 'wx' });
  zeg(`
De sleutel klopt: een proefbestand ging op slot, en met jouw sleutel weer open. Het klembord is weer leeg.
Het slot staat in ${SLOT}. Dat is niet geheim, en gaat straks naar de server.
Staat de geheime sleutel ook op een tweede plek? Raak je hem kwijt, dan krijgt niemand de backups nog open.`);
}

// ---------- de kopie ----------
/** Het bestand openen en nakijken. → {k: wat erin zit, buf: de uitgepakte kopie, som: het controlegetal van het bestand} */
async function open(bestand) {
  if (!existsSync(bestand)) throw new Stop(`Dit bestand is er niet: ${bestand}`);
  const dicht = readFileSync(bestand), sleutel = await vraagSleutel(), d = new Decrypter();
  let buf;
  try { d.addIdentity(sleutel) } catch { throw new Stop('Deze sleutel is niet compleet of verkeerd overgenomen.') }
  try { buf = gunzipSync(await d.decrypt(dicht)) } catch { throw new Stop('Deze sleutel past niet op dit bestand, of het bestand is beschadigd.') }
  const k = lees(buf), aantallen = Object.entries(k.rijen).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  zeg(`\nDe kopie is heel.
  Van:            ${project(k.project)}
  Gemaakt:        ${new Date(k.gemaakt).toLocaleString('nl-NL', { timeZone: 'Europe/Amsterdam', dateStyle: 'full', timeStyle: 'short' })} (${k.gemaakt})
  Accounts:       ${k.rijen['auth.users']}
  Rijen:          ${aantallen.map(([naam, n]) => `${naam} ${n}`).join(', ')}
  Migratie:       ${k.migratie}
  Controlegetal:  ${sha256(dicht)}`);
  return { k, buf, som: sha256(dicht) };
}

// ---------- de server ----------
const PSQL = [process.env.PSQL, ...(process.env.PATH || '').split(':').map(p => `${p}/psql`), '/opt/homebrew/opt/libpq/bin/psql', '/usr/local/opt/libpq/bin/psql'].find(p => p && existsSync(p));
const GEEN = `Geen verbinding met de server. Er is niets veranderd.
Klopt het wachtwoord? Het is dat van de database, niet van je Supabase-account, en ook niet de geheime sleutel. Supabase laat het nooit meer zien.
Weet je het niet, maak dan een nieuw (dashboard: Database, Settings, Reset database password), bewaar het, en wacht een minuut.`;
/**
 * SQL uitvoeren met psql, dat zelf om het wachtwoord vraagt. Bij de eerste fout stopt hij. Klopt het wachtwoord niet, dan mag je het opnieuw invullen:
 * de sleutel en de verbinding hoef je dan niet nog eens te plakken. → wat er op het scherm zou komen
 */
async function psql(adres, delen, wat) {
  // foutmeldingen zonder de rij waar het misging: daar kunnen gegevens van mensen in staan. 'verbonden' komt pas als hij binnen is: zo weten we dat zeker
  const opties = ['-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=terse', '-v', 'SHOW_CONTEXT=never', '-c', '\\echo verbonden', '-f', '-', '-d', adres];
  for (;;) {
    const p = spawn(PSQL, opties, { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, PGCLIENTENCODING: 'UTF8', PGCONNECT_TIMEOUT: '15', PGAPPNAME: 'fillem-terugzetten' } });
    const uit = [], klaar = new Promise((ok, nee) => { p.on('error', nee); p.on('close', ok) });
    p.stdout.on('data', d => uit.push(d));
    await pipeline(Readable.from(delen), p.stdin).catch(() => {});   // stopt psql eerder, dan zegt zijn uitslag hieronder waarom
    const code = await klaar, tekst = Buffer.concat(uit).toString(), binnen = tekst.startsWith('verbonden\n');
    if (code === 0) return tekst.replace(/^verbonden\n/, '');
    if (code !== 2 && code !== null) throw new Stop('Er ging iets mis (zie hierboven). Er is niets veranderd.');
    if (wat === 'doen' && (binnen || code === null)) throw new Stop('De verbinding viel weg. Kijk eerst of het toch gelukt is, voordat je het nog eens doet.');
    if (regels) throw new Stop(GEEN);
    zeg(`\n${GEEN}`);
    await vraag('Druk op Enter om het opnieuw te proberen, of op Ctrl-C om te stoppen. ', () => true, { geheim: true });   // geheim: misschien plakt hij hier al
  }
}
async function vraagVerbinding() {
  const v = await vraag('\nPlak de verbinding van het project (dashboard: Connect, dan Direct, dan Session pooler). Laat [YOUR-DATABASE-PASSWORD] gewoon staan:\n',
    r => { if (!r) return null; const x = verbinding(r); if (x.fout) { zeg(x.fout); return null } return x });
  if (v.metWachtwoord) zeg('Er stond een wachtwoord in. Dat gebruik ik niet: psql vraagt er zo zelf om.');
  zeg(`\nDit is ${project(v.ref)}.`);
  return v;
}
const bevestig = async (stand, ref, k) => {
  zeg(`\n${STANDEN[stand]}${k ? ` De kopie is van ${project(k.project)}.` : ''}`);
  await vraag(`Typ ${ref} om door te gaan, of druk op Ctrl-C om te stoppen: `, r => { if (r && r !== ref) throw new Stop('Dat is niet de code van dit project. Er is niets veranderd.'); return r });
};

// ---------- de standen ----------
async function doe(stand, bestand, toch) {
  if (stand === 'sleutel') return maakSleutel();
  if (stand !== 'kijk' && !PSQL) throw new Stop('Het programma psql staat niet op deze Mac. Installeer het met: brew install libpq');
  if (stand === 'weg') {
    const { adres, ref } = await vraagVerbinding();
    await bevestig(stand, ref); await psql(adres, [sqlWeg()], 'doen');
    return zeg('\nKlaar: de kopie ernaast is weg.');
  }
  const { k, buf, som } = await open(bestand);
  if (stand === 'kijk') return;

  const { adres, ref } = await vraagVerbinding();
  zeg('Eerst kijken hoe het er op de server uitziet.');
  const server = JSON.parse(await psql(adres, [sqlKijk(k, som)], 'kijken'));
  zeg(`Er staan nu ${server.accounts ?? 'geen'} accounts op deze server; in de kopie ${k.rijen['auth.users']}.`);
  const migraties = readdirSync(new URL('../supabase/migrations', import.meta.url)).map(f => /^(\d{14})_.*\.sql$/.exec(f)?.[1]).filter(Boolean).sort();
  const { nee, letOp } = oordeel(stand, k, server, { ref, migraties, toch });
  for (const x of letOp) zeg(`\nLet op: ${x}`);
  if (nee.length) throw new Stop(`${nee.join('\n\n')}\n\nEr is niets veranderd.`);

  await bevestig(stand, ref, k);
  await psql(adres, stand === 'ernaast' ? sqlErnaast(k, buf, server) : sqlVervang(stand, k, buf, ref), 'doen');
  if (stand === 'ernaast') return zeg('\nKlaar. De kopie staat in het schema herstel, bijvoorbeeld herstel.public_films. Alles staat er nu dubbel, dus haal hem daarna weer weg:\n  node tools/backup-terug.mjs weg');
  zeg(`\nKlaar: alles uit de kopie staat er, en de aantallen kloppen.
Ga verder met docs/terugzetten.md, na de stap 'Terugzetten'. De tijd die je daar invult (vijf minuten vóór de kopie): ${new Date(Date.parse(k.gemaakt) - 3e5).toISOString().replace('.000Z', 'Z')}`);
  if (stand === 'nieuw') zeg(`
Dit nieuwe project heeft zelf nog geen backup. Zet daarom ook de functies backup en meldingen-mail erop, met hun geheimen (docs/plan-backup.md, 'Techniek').
Morgenochtend hoort er dan een mail te komen dat de eerste backup gelukt is. Komt er geen mail, dan is er iets vergeten.
De filmquiz staat hier uit. Zet hem pas weer aan als alles klopt: in de app, Instellingen → Filmquiz.`);
}

const [stand, ...rest] = process.argv.slice(2), toch = rest.includes('--toch'), [bestand, ...over] = rest.filter(x => x !== '--toch');
if (!Object.hasOwn(STANDEN, stand ?? '') || over.length || ['sleutel', 'weg'].includes(stand) === !!bestand) {
  zeg(readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(r => r.startsWith('//   node')).map(r => r.slice(5)).join('\n')); process.exitCode = 1;
} else {
  try { await doe(stand, bestand, toch) } catch (e) {
    if (!(e instanceof Stop || e instanceof BackupFout)) throw e;
    console.error(`\n${e.message}`); process.exitCode = 1;
  }
}
process.stdin.destroy();
