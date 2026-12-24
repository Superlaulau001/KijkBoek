// De mails over de backup van de server (supabase/functions/meldingen-mail/backupmail.js): wat erin staat, en dat ze los staan van de herinnering
// over meldingen. Wanneer er een mail komt, beslist de database: supabase/tests/database/backup.test.sql.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maakBackupMail } from '../supabase/functions/meldingen-mail/backupmail.js';
import { mailMeldingen } from '../supabase/functions/meldingen-mail/mail.js';

const NU = { nacht: '2027-01-02', bytes: 7240000, accounts: 200, films: 60000 }, VORIGE = { nacht: '2027-01-01', bytes: 512, accounts: 1, films: 1 };
const mis = (redenen, anders) => ({ soort: 'mis', nacht: '2027-01-02', redenen, pogingen: 3, fout: null, nu: null, vorige: VORIGE, gelukt: 27, nachten: 28, ...anders });
const maand = anders => ({ soort: 'maand', nacht: '2027-01-02', redenen: [], pogingen: 1, fout: null, nu: NU, vorige: VORIGE, gelukt: 28, nachten: 28, ...anders });

// ---------- wat erin staat ----------
test('geen backup: hoe vaak geprobeerd, waar het misging, en welke de laatste goede is', () => {
  const { onderwerp, tekst } = maakBackupMail(mis(['geen'], { fout: 'bewaren' }), 'TestApp');
  assert.equal(onderwerp, 'TestApp: vannacht is er geen backup gemaakt');
  assert.match(tekst, /^Vannacht \(2 januari 2027\) is er geen backup van de server gemaakt\.\nHij probeerde het 3 keer\. Het ging mis bij: het bewaren bij Cloudflare\.\nDe laatste goede is van 1 januari 2027: 1 account, 1 film, 1 kB\./);
  assert.match(tekst, /vanzelf opnieuw/);
  assert.match(maakBackupMail(mis(['geen']), '').tekst, /stopte halverwege/, 'zonder code: afgebroken door Supabase');
  assert.match(maakBackupMail(mis(['geen'], { pogingen: 0, vorige: null }), '').tekst, /niet eens begonnen.*\nEr is ook nog geen eerdere backup\./);
  for (const code of ['slot', 'lezen', 'versleutelen', 'bewaren', 'controle', 'afronden']) assert.doesNotMatch(maakBackupMail(mis(['geen'], { fout: code })).tekst, new RegExp(`bij: ${code}\\.`), `${code} staat er in gewone woorden`);
});
test('ineens veel minder: van hoeveel naar hoeveel, en dat de vorige kopie er nog is', () => {
  const { onderwerp, tekst } = maakBackupMail(mis(['accounts', 'films'], { nu: { ...NU, accounts: 3, films: 20 }, vorige: { ...NU, nacht: '2027-01-01' } }), 'TestApp');
  assert.equal(onderwerp, 'TestApp: kijk even naar de backup van vannacht');
  assert.match(tekst, /minder accounts: eerst 200, nu 3\.\n\n.*minder films: eerst 60000, nu 20\.\n\n.*Verander dan nog niets op de server\. De backup van 1 januari 2027 staat er nog, .*docs\/terugzetten\.md/);
});
test('een andere sleutel, of bijna te groot', () => {
  assert.match(maakBackupMail(mis(['slot'], { nu: NU })).tekst, /andere sleutel.*verander daar meteen je wachtwoord/);
  assert.match(maakBackupMail(mis(['vol'], { nu: NU })).tekst, /bijna te groot.*\(7,2 MB\)/);
});
test('de maandmail: dat het goed gaat, en waarom hij komt; in december ook om te oefenen', () => {
  const { onderwerp, tekst } = maakBackupMail(maand(), 'TestApp');
  assert.equal(onderwerp, 'TestApp: de backups gaan goed');
  assert.match(tekst, /^De backup van vannacht \(2 januari 2027\) is gelukt: 200 accounts, 60000 films, 7,2 MB\.\nIn de afgelopen 28 nachten lukte het 28 keer\./);
  assert.match(tekst, /Blijft hij een keer uit/);
  assert.doesNotMatch(tekst, /oefen/);
  assert.match(maakBackupMail(maand({ nacht: '2027-12-01' })).tekst, /oefen deze maand het terugzetten/);
  assert.match(maakBackupMail(maand({ gelukt: 4, nachten: 4 })).tekst, /In de afgelopen 4 nachten lukte het 4 keer\./, 'in het begin niet 4 van de 28: dat lijkt op een storing');
  assert.match(maakBackupMail(maand({ vorige: null, gelukt: 1, nachten: 1 })).tekst, /Dit is de eerste/);
});

// ---------- de ochtendtaak ----------
const CFG = { brevoKey: 'sleutel', naar: 'beheer@test.invalid', van: 'app@test.invalid', appNaam: 'TestApp' };
/** herinnering, bericht: wat de database teruggeeft (een Error: dan mislukt dat). mailt(onderwerp): lukt deze mail? */
function ochtend({ herinnering = [], bericht = null, mailt = () => true } = {}) {
  const log = [], mails = [];
  const admin = { log, auth: { getUser: async () => ({ data: { user: { id: 'u' } }, error: null }) }, rpc: async (naam, args) => {
    log.push([naam, args]);
    const uit = naam === 'meldingen_herinnering_claim' ? herinnering : naam === 'backup_bericht_claim' ? bericht : naam === 'meldingen_claim' ? [] : null;
    return uit instanceof Error ? { data: null, error: { message: uit.message } } : { data: uit, error: null };
  } };
  const stuur = async (url, o) => { const { subject } = JSON.parse(o.body); mails.push(subject); return { ok: mailt(subject), status: 500 } };
  return { log, mails, draai: async (kop = {}) => {
    const echt = console.error; console.error = () => {};
    try { return (await mailMeldingen(new Request('https://x.invalid', { method: 'POST', headers: kop }), { admin, cfg: CFG, stuur })).status } finally { console.error = echt }
  } };
}
const GEEN = mis(['geen']), OPEN = [{ id: 'm1', soort: 'review', nieuw: true }];
const namen = o => o.log.map(x => x[0]).filter(n => n !== 'zet_project_url').sort();

test('niets aan de hand: geen mail', async () => { const o = ochtend(); assert.equal(await o.draai(), 200); assert.deepEqual(o.mails, []) });
test('alleen iets over de backup, of allebei: aparte mails', async () => {
  const een = ochtend({ bericht: GEEN });
  assert.equal(await een.draai(), 200); assert.deepEqual(een.mails, ['TestApp: vannacht is er geen backup gemaakt']);
  const twee = ochtend({ bericht: maand(), herinnering: OPEN });
  assert.equal(await twee.draai(), 200); assert.deepEqual(twee.mails.sort(), ['TestApp: de backups gaan goed', 'TestApp: nog 1 open melding']);
});
test('mislukt de ene mail, dan gaat de andere gewoon door; alleen die ene komt weer vrij', async () => {
  const a = ochtend({ bericht: GEEN, herinnering: OPEN, mailt: s => !s.includes('backup') });
  assert.equal(await a.draai(), 502);
  assert.deepEqual(a.log.at(-1), ['backup_bericht_vrijgeven', { soort: 'mis' }]);
  assert.deepEqual(namen(a), ['backup_bericht_claim', 'backup_bericht_vrijgeven', 'meldingen_herinnering_claim']);
  const b = ochtend({ bericht: maand(), herinnering: OPEN, mailt: s => s.includes('backup') });
  assert.equal(await b.draai(), 502);
  assert.deepEqual(namen(b), ['backup_bericht_claim', 'meldingen_herinnering_claim', 'meldingen_herinnering_vrijgeven']);
});
test('een fout in de database bij de ene houdt de andere niet tegen', async () => {
  const a = ochtend({ bericht: new Error('functie bestaat niet'), herinnering: OPEN });   // de functie staat er al, migratie 34 nog niet
  assert.equal(await a.draai(), 500); assert.deepEqual(a.mails, ['TestApp: nog 1 open melding']);
  const b = ochtend({ bericht: GEEN, herinnering: new Error('stuk') });
  assert.equal(await b.draai(), 500); assert.equal(b.mails.length, 1);
});
test('na een melding uit de app (met sessie) gaat het nooit over de backup', async () => {
  const o = ochtend({ bericht: GEEN });
  assert.equal(await o.draai({ Authorization: 'Bearer token' }), 200);
  assert.deepEqual([o.mails, namen(o)], [[], ['meldingen_claim']]);
});
