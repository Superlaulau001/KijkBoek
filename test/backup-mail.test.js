// De mails over de backup van de server (supabase/functions/meldingen-mail/backupmail.js): wat erin staat, dat ze los staan van de herinnering over
// meldingen, en dat een bericht pas klaar is als de mail echt weg is. Wanneer er een mail komt, beslist de database: supabase/tests/database/backup.test.sql.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maakBackupMail } from '../supabase/functions/meldingen-mail/backupmail.js';
import { mailMeldingen } from '../supabase/functions/meldingen-mail/mail.js';

const NU = { nacht: '2027-01-02', bytes: 7240000, accounts: 200, films: 60000 }, VORIGE = { nacht: '2027-01-01', bytes: 512, accounts: 1, films: 1, dagen: 27 };
const bericht = { nacht: '2027-01-02', redenen: [], pogingen: 1, fout: null, nu: NU, vorige: VORIGE, gelukt: 28, nachten: 28 };
const geen = anders => ({ ...bericht, soort: 'geen', pogingen: 3, nu: null, gelukt: 27, ...anders });
const kijk = (redenen, anders) => ({ ...bericht, soort: 'kijk', redenen, vorige: { ...NU, nacht: '2027-01-01', dagen: 27 }, ...anders });
const maand = anders => ({ ...bericht, soort: 'maand', ...anders });
const tekst = b => maakBackupMail(b, 'TestApp').tekst, onderwerp = b => maakBackupMail(b, 'TestApp').onderwerp;
const SLEUTEL = /node tools\/backup-terug\.mjs kijk <bestand>/;

// ---------- wat erin staat ----------
test('geen backup: hoe vaak geprobeerd, waar het misging, en welke de laatste goede is', () => {
  assert.equal(onderwerp(geen()), 'TestApp: vannacht is er geen backup gemaakt');
  assert.match(tekst(geen({ fout: 'bewaren' })), /^Vannacht \(2 januari 2027\) is er geen backup van de server gemaakt\.\nHij probeerde het 3 keer\. Het ging mis bij: het bewaren bij Cloudflare\.\nDe laatste goede is van 1 januari 2027: 1 account, 1 film, 1 kB\. Die blijft nog 27 dagen bij Cloudflare staan\.\nKomende nacht probeert hij het vanzelf opnieuw\./);
  assert.match(tekst(geen()), /stopte halverwege/, 'zonder code: afgebroken door Supabase');
  assert.match(tekst(geen({ pogingen: 0, vorige: null })), /niet eens begonnen.*Edge Functions, backup, Logs.*\nEr is ook nog geen eerdere backup\.\nKomende nacht/);
  for (const code of ['slot', 'lezen', 'versleutelen', 'bewaren', 'controle', 'afronden', 'klein']) assert.doesNotMatch(tekst(geen({ fout: code })), new RegExp(`bij: ${code}\\.`), `${code} staat er in gewone woorden`);
});
test('lukt het al weken niet, dan telt hij af tot de laatste goede weg is', () => {
  const na = dagen => tekst(geen({ vorige: { ...VORIGE, dagen } }));
  assert.match(na(1), /Die blijft nog 1 dag bij Cloudflare staan/);
  for (const dagen of [0, -3]) {
    assert.match(na(dagen), /De laatste goede is van 1 januari 2027: .* Die is bij Cloudflare intussen opgeruimd\.\nEr is nu dus geen enkele backup meer\. Zoek dit vandaag nog uit\./);
    assert.doesNotMatch(na(dagen), /vanzelf opnieuw/, 'niet geruststellen');
  }
});
test('ineens veel minder: van hoeveel naar hoeveel, van welke nacht, en hoe lang de vorige kopie er nog is', () => {
  const b = kijk(['accounts', 'films'], { nu: { ...NU, accounts: 3, films: 20 } });
  assert.equal(onderwerp(b), 'TestApp: kijk even naar de backup van 2 januari 2027', 'met de datum: hij kan dagen later komen, als de maildienst eruit lag');
  assert.match(tekst(b), /^In de backup van 2 januari 2027 zitten ineens veel minder accounts: 3, en de keer ervoor 200\.\n\n.*veel minder films: 20, en de keer ervoor 60000\.\n\nKlopt dat niet\? Verander dan nog niets op de server\. De vorige backup is van 1 januari 2027\. Die blijft nog 27 dagen bij Cloudflare staan\. .*docs\/terugzetten\.md/);
});
test('een andere sleutel, of bijna te groot', () => {
  assert.match(tekst(kijk(['slot'])), /andere sleutel.*zelf geen nieuwe sleutel gemaakt\? .*verander daar meteen je wachtwoord\.\nHeb je er wel een gemaakt, kijk dan of hij past\./);
  assert.match(tekst(kijk(['slot'])), SLEUTEL);
  assert.match(tekst(kijk(['vol'])), /bijna te groot.*\(7,2 MB\)/);
  for (const r of ['slot', 'vol']) assert.doesNotMatch(tekst(kijk([r])), /Verander dan nog niets op de server/);
});
test('de maandmail: dat het goed gaat, en waarom hij komt', () => {
  assert.equal(onderwerp(maand()), 'TestApp: de backups gaan goed');
  assert.match(tekst(maand()), /^De backup van vannacht \(2 januari 2027\) is gelukt: 200 accounts, 60000 films, 7,2 MB\.\nIn de afgelopen 28 nachten lukte het 28 keer\.\n\nDeze mail komt elke maand\. Blijft hij een keer uit/);
  assert.doesNotMatch(tekst(maand()), /oefen|sleutel/i);
  assert.match(tekst(maand({ gelukt: 4, nachten: 4 })), /In de afgelopen 4 nachten lukte het 4 keer\./, 'in het begin niet 4 van de 28: dat lijkt op een storing');
});
test('bij de eerste backup en elk jaar in december: past je sleutel erop? Dat kan alleen Laurens nakijken', () => {
  const eerste = tekst(maand({ vorige: null, gelukt: 1, nachten: 1 })), december = tekst(maand({ nacht: '2027-12-01' }));
  assert.match(eerste, /Dit is de eerste\. Vanaf nu gaat het elke nacht vanzelf\./); assert.match(eerste, SLEUTEL);
  assert.match(december, SLEUTEL); assert.match(december, /Oefen het terugzetten/);
  for (const t of [eerste, december]) assert.match(t, /backup van dit project/, 'het testproject en het echte hebben elk hun eigen instellingen');
});
test('zonder naam van de app, en met iets wat de mail nog niet kent, komt er ook een mail', () => {
  assert.equal(maakBackupMail(geen(), '').onderwerp, 'de app: vannacht is er geen backup gemaakt');
  assert.match(tekst(kijk(['iets-nieuws'])), /iets-nieuws/); assert.match(tekst(geen({ fout: 'nieuw' })), /nieuw/);
});

// ---------- de ochtendtaak ----------
const CFG = { brevoKey: 'sleutel', naar: 'beheer@test.invalid', van: 'app@test.invalid', appNaam: 'TestApp' };
/** herinnering, over: wat de database teruggeeft (een Error: dan mislukt dat). mailt(onderwerp): lukt deze mail? */
function ochtend({ herinnering = [], over = null, klaar = null, mailt = () => true } = {}) {
  const log = [], mails = [];
  const admin = { log, auth: { getUser: async () => ({ data: { user: { id: 'u' } }, error: null }) }, rpc: async (naam, args) => {
    log.push([naam, args]);
    const uit = { meldingen_herinnering_claim: herinnering, backup_bericht_claim: over, backup_bericht_klaar: klaar, meldingen_claim: [] }[naam] ?? null;
    return uit instanceof Error ? { data: null, error: { message: uit.message } } : { data: uit, error: null };
  } };
  const stuur = async (url, o) => { const { subject } = JSON.parse(o.body); mails.push(subject); return { ok: mailt(subject), status: 500 } };
  return { log, mails, draai: async (kop = {}) => {
    const echt = console.error; console.error = () => {};
    try { return (await mailMeldingen(new Request('https://x.invalid', { method: 'POST', headers: kop }), { admin, cfg: CFG, stuur })).status } finally { console.error = echt }
  } };
}
const OPEN = [{ id: 'm1', soort: 'review', nieuw: true }];
const namen = o => o.log.map(x => x[0]).filter(n => n !== 'zet_project_url').sort();

test('niets aan de hand: geen mail', async () => { const o = ochtend(); assert.equal(await o.draai(), 200); assert.deepEqual([o.mails, namen(o)], [[], ['backup_bericht_claim', 'meldingen_herinnering_claim']]) });
test('alleen iets over de backup, of allebei: aparte mails, en daarna weet de database dat het gemaild is', async () => {
  const een = ochtend({ over: geen() });
  assert.equal(await een.draai(), 200); assert.deepEqual(een.mails, ['TestApp: vannacht is er geen backup gemaakt']);
  assert.deepEqual(een.log.at(-1), ['backup_bericht_klaar', { soort: 'geen', nacht: '2027-01-02' }]);
  const twee = ochtend({ over: maand(), herinnering: OPEN });
  assert.equal(await twee.draai(), 200); assert.deepEqual(twee.mails.sort(), ['TestApp: de backups gaan goed', 'TestApp: nog 1 open melding']);
});
test('mislukt de ene mail, dan gaat de andere gewoon door; over de backup blijft het bericht dan open staan', async () => {
  const a = ochtend({ over: geen(), herinnering: OPEN, mailt: s => !s.includes('backup') });
  assert.equal(await a.draai(), 502);
  assert.deepEqual(namen(a), ['backup_bericht_claim', 'meldingen_herinnering_claim'], 'niets afgevinkt: een uur later komt hetzelfde bericht weer');
  const b = ochtend({ over: maand(), herinnering: OPEN, mailt: s => s.includes('backup') });
  assert.equal(await b.draai(), 502);
  assert.deepEqual(namen(b), ['backup_bericht_claim', 'backup_bericht_klaar', 'meldingen_herinnering_claim', 'meldingen_herinnering_vrijgeven']);
});
test('een fout in de database bij de ene houdt de andere niet tegen', async () => {
  const a = ochtend({ over: new Error('functie bestaat niet'), herinnering: OPEN });   // de functie staat er al, migratie 34 nog niet
  assert.equal(await a.draai(), 500); assert.deepEqual(a.mails, ['TestApp: nog 1 open melding']);
  const b = ochtend({ over: geen(), herinnering: new Error('stuk') });
  assert.equal(await b.draai(), 500); assert.equal(b.mails.length, 1);
  const c = ochtend({ over: geen(), klaar: new Error('stuk') });
  assert.equal(await c.draai(), 500, 'afvinken lukte niet: dat staat in het logboek, en de mail komt nog eens'); assert.equal(c.mails.length, 1);
});
test('na een melding uit de app (met sessie) gaat het nooit over de backup', async () => {
  const o = ochtend({ over: geen() });
  assert.equal(await o.draai({ Authorization: 'Bearer token' }), 200);
  assert.deepEqual([o.mails, namen(o)], [[], ['meldingen_claim']]);
});
