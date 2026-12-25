// De mails over de filmquiz (supabase/functions/meldingen-mail/quizmail.js): wat erin staat, en dat ze één voor één de deur uit gaan en pas klaar zijn
// als de maildienst ze aanneemt. Wanneer er een mail komt en naar wie, beslist de database (migratie 38 tot en met 41).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { maakQuizMail } from '../supabase/functions/meldingen-mail/quizmail.js';
import { mailMeldingen } from '../supabase/functions/meldingen-mail/mail.js';

// ---------- wat erin staat ----------
const BEHEERDER = ['films', 'vragen', 'vragen-gezien', 'te-weinig', 'ingevuld', 'schreef', 'kopen', 'geen-reactie'];
const SPELER = ['gewonnen', 'herinnering', 'kaartjes', 'gaat-niet-door'];
const ALLE = [...BEHEERDER.map(soort => [soort, 'beheerder']), ...SPELER.map(soort => [soort, 'speler'])];
/** Zoals quiz_mail_claim hem geeft. De quiz is op woensdag 20 januari om 20:00, invullen kan tot en met donderdag 28 januari. */
const rij = (soort, voor, anders) => ({ id: 'id-' + soort, soort, voor, aan: voor === 'speler' ? 'speler@example.com' : null, genre: 'horror',
  films_op: '2027-01-18T11:00:00+00:00', start_op: '2027-01-20T19:00:00+00:00', aanmeldingen: 3, tot: '2027-01-28T22:59:00+00:00', dag: '2027-02-06', ...anders });
const mail = (soort, voor, anders) => maakQuizMail(rij(soort, voor, anders), 'TestApp');
const SQL = readdirSync('supabase/migrations').filter(f => f.endsWith('.sql')).sort().map(f => readFileSync('supabase/migrations/' + f, 'utf8')).join('\n');
/** De teksten tussen aanhalingstekens in een stuk van de migraties, zoals het er de laatste keer in kwam. */
const uitMigratie = stuk => [...[...SQL.matchAll(new RegExp(stuk, 'g'))].at(-1)[1].matchAll(/'([^']+)'/g)].map(x => x[1]);

test('elke soort die de database kent, heeft een mail; een andere soort of ontvanger niet', () => {
  assert.deepEqual(uitMigratie(/constraint quiz_mails_soort check \(soort in \(([^)]+)\)/).sort(), ALLE.map(([soort]) => soort).sort());
  for (const [soort, voor] of ALLE) {
    const { onderwerp, tekst } = mail(soort, voor);
    assert.match(onderwerp, /^TestApp: [a-z].{10,70}[a-z]$/, soort); assert.ok(tekst.length > 80, soort);
    assert.doesNotMatch(onderwerp + tekst, /undefined|null|NaN|\[object|\$\{| {2}|,\.|\.\./, soort); assert.ok(tekst.split('!').length < 3, `${soort}: rustig aan`);
    assert.equal(mail(soort, voor === 'speler' ? 'beheerder' : 'speler'), null, `${soort} is niet voor allebei`);
  }
  assert.equal(mail('iets-nieuws', 'beheerder'), null); assert.equal(mail('gewonnen', 'iemand-anders'), null);
});
test('nooit een link, een naam, of wat iemand invulde of schreef: ook niet als de database meer zou meesturen', () => {
  const meer = { winnaar: 'Anna Jansen', gebruikersnaam: 'annaj', bericht: 'Mag het ook later?',
    film: 'Suspiria', film_id: 11906, bioscoop: 'Tuschinski', dagdeel: 'middag' };
  for (const [soort, voor] of ALLE) {
    const { onderwerp, tekst } = mail(soort, voor, meer), alles = onderwerp + '\n' + tekst;
    assert.doesNotMatch(alles, /https?:|www\.|\.(nl|com)\b|@|<|>/i, `${soort}: geen link en geen adres`);
    assert.doesNotMatch(alles, /Anna|Jansen|Suspiria|11906|Tuschinski|middag|Mag het/i, soort);
    assert.doesNotMatch(alles, /6 februari|zaterdag/, `${soort}: de gekozen dag staat alleen in de app`);
    assert.doesNotMatch(alles, /id-/, soort);
  }
});
test('er staat waar je in de app moet zijn', () => {
  for (const soort of BEHEERDER) assert.match(mail(soort, 'beheerder').tekst, /in de app: Instellingen → Filmquiz\./, soort);
  for (const soort of ['gewonnen', 'herinnering', 'kaartjes'])
    assert.match(mail(soort, 'speler').tekst, /Open TestApp en ga naar Vrienden → Chat\. In je gesprek met TestApp /, soort);
  assert.match(mail('gaat-niet-door', 'speler').tekst, /in TestApp bij Vrienden → Groepen\./);
  for (const soort of SPELER) assert.doesNotMatch(mail(soort, 'speler').tekst, /Beheer|Filmquiz/, 'dat menu heeft een speler niet');
});
test('en tot wanneer iets kan, in Nederlandse tijd', () => {
  assert.match(mail('films', 'beheerder').tekst, /Er staan nog geen vijf films .*\n\nKies er vijf tot acht .*De spelers zien ze vanaf maandag 18 januari om 12:00\. Kiezen kan tot de quiz begint: woensdag 20 januari om 20:00\./);
  assert.match(mail('vragen', 'beheerder').tekst, /Dat kan tot woensdag 20 januari om 19:00\. Zijn ze er dan niet allemaal, dan gaat de quiz niet door\./);
  assert.match(mail('vragen-gezien', 'beheerder').tekst, /Dat kan tot de quiz begint: woensdag 20 januari om 20:00\. Telt er een uur ervoor geen enkele vraag meer mee/);
  assert.match(mail('gewonnen', 'speler').tekst, /Dat kan tot donderdag 28 januari om 23:59\. Daarna kunnen de kaartjes naar iemand anders gaan\./);
  assert.match(mail('herinnering', 'speler').tekst, /Dat kan nog tot donderdag 28 januari om 23:59\. Daarna/);
  const zonder = mail('gewonnen', 'speler', { tot: null }).tekst;
  assert.match(zonder, /op welke dag\.\n\nHeb je een vraag/); assert.doesNotMatch(zonder, /Dat kan/, 'geen tijd bekend: dan ook geen halve zin');
});
test('winter of zomer, rond middernacht, en waar de server ook staat: altijd de Nederlandse klok', async () => {
  const oud = process.env.TZ;
  try {
    for (const zone of ['UTC', 'Asia/Tokyo', 'America/New_York']) {
      process.env.TZ = zone;
      const vers = await import('../supabase/functions/meldingen-mail/quizmail.js?' + zone);   // opnieuw geladen, zoals op een server in die tijdzone
      const tot = t => vers.maakQuizMail(rij('gewonnen', 'speler', { tot: t }), 'TestApp').tekst.match(/Dat kan tot (.+?)\. Daarna/)[1];
      assert.equal(tot('2027-01-21T22:59:00+00:00'), 'donderdag 21 januari om 23:59', zone);
      assert.equal(tot('2027-07-15T21:59:00+00:00'), 'donderdag 15 juli om 23:59', zone);
      assert.equal(tot('2027-12-31T23:00:00+00:00'), 'zaterdag 1 januari om 00:00', zone);
      assert.equal(tot('2028-02-29T07:05:30.123456+00:00'), 'dinsdag 29 februari om 08:05', zone);
    }
  } finally { if (oud === undefined) delete process.env.TZ; else process.env.TZ = oud }
  assert.match(mail('vragen', 'beheerder', { start_op: '2027-03-28T01:30:00+00:00' }).tekst, /tot zondag 28 maart om 01:30\./, 'een uur eerder, over de zomertijd heen');
});
test('een speler leest onderaan waarom hij de mail krijgt; de beheerder niet', () => {
  for (const soort of ['gewonnen', 'herinnering', 'kaartjes'])
    assert.equal(mail(soort, 'speler').tekst.split('\n\n').at(-1), 'Je krijgt deze mail omdat je meedeed aan de filmquiz van TestApp.', soort);
  assert.equal(mail('gaat-niet-door', 'speler').tekst.split('\n\n').at(-1), 'Je krijgt deze mail omdat je je had opgegeven voor de filmquiz van TestApp.');
  for (const soort of SPELER) assert.match(mail(soort, 'speler').tekst, /^Hoi,\n\n/, soort);
  for (const soort of BEHEERDER) assert.doesNotMatch(mail(soort, 'beheerder').tekst, /Je krijgt deze mail/, soort);
});
test('gewonnen en herinnering kloppen ook als de prijs is doorgegeven of het kaartje opnieuw openstaat', () => {
  assert.doesNotMatch(Object.values(mail('gewonnen', 'speler')).join(), /gewonnen|winnaar|eerste/i, 'nummer twee heeft de quiz niet gewonnen');
  assert.doesNotMatch(mail('herinnering', 'speler').tekst, /nog niets|nog niet ingevuld/i);
});
test('te weinig aanmeldingen: hoeveel het er waren, en dat er mail naar de spelers gaat als die er zijn', () => {
  const t = aanmeldingen => mail('te-weinig', 'beheerder', { aanmeldingen }).tekst;
  assert.match(t(0), /^Niemand had zich opgegeven\. Daarom gaat de filmquiz over horrorfilms van woensdag 20 januari niet door\./);
  assert.match(t(1), /^Er was maar 1 aanmelding\. Daarom/); assert.match(t(4), /^Er waren maar 4 aanmeldingen\. Daarom/);
  assert.match(mail('geen-reactie', 'beheerder').tekst, /heeft het invulkaartje niet op tijd ingevuld, of heeft geen account meer\./);
  assert.match(t(1), /Wie zich had opgegeven, krijgt ook een mail\./); assert.doesNotMatch(t(0), /krijgt ook/);
  for (const [soort, voor] of [['te-weinig', 'beheerder'], ['gaat-niet-door', 'speler']])
    assert.equal(mail(soort, voor).onderwerp, 'TestApp: de filmquiz van woensdag 20 januari gaat niet door');
});
test('elk genre uit de database heeft een leesbare naam', () => {
  const genres = uitMigratie(/function intern\.quiz_genres\(\)[^$]+\$\$\s*select array\[([^\]]+)\]/);
  assert.equal(genres.length, 18);
  for (const genre of genres) {
    const naam = mail('films', 'beheerder', { genre }).tekst.match(/bij de filmquiz over (.+?)\.\n/)[1];
    assert.match(naam, /^[a-z ]*(films|komedies|thrillers|westerns|documentaires)$/, genre);
  }
  assert.match(mail('films', 'beheerder', { genre: 'sciencefiction' }).tekst, /over sciencefictionfilms\./);
  assert.match(mail('films', 'beheerder', { genre: 'anime' }).tekst, /over anime\./, 'een genre dat er later bij komt, houdt de mail niet tegen');
});
test('zonder naam van de app lees je de app', () => {
  assert.equal(maakQuizMail(rij('films', 'beheerder'), '').onderwerp, 'de app: kies de films voor de filmquiz');
  assert.match(maakQuizMail(rij('kaartjes', 'speler')).tekst, /Open de app en ga naar/);
});

// ---------- versturen ----------
const CFG = { brevoKey: 'sleutel', naar: 'beheer@example.com', van: 'app@example.com', appNaam: 'TestApp' };
const DRIE = [rij('te-weinig', 'beheerder', { id: 'a1' }), rij('gaat-niet-door', 'speler', { id: 'a2', aan: 'een@example.com' }),
  rij('gaat-niet-door', 'speler', { id: 'a3', aan: 'twee@example.com' })];
/** ligt, klaar: wat de database teruggeeft op quiz_mail_claim en quiz_mail_klaar ({error} of een Error: dan mislukt dat). maildienst(n): het antwoord van
 *  Brevo op de zoveelste mail (een status, of een Error). log: alles op volgorde. boos: wat er in het logboek van de functie kwam. */
async function ronde({ ligt = [], klaar = 1, maildienst = () => 201, cfg = CFG, body = '{"quiz": true}' } = {}) {
  const log = [], boos = [], db = { quiz_mail_claim: ligt, quiz_mail_klaar: klaar };
  const admin = { auth: { getUser: async () => assert.fail('er is geen sessie') }, rpc: async (naam, args) => {
    log.push(args ? [naam, args] : [naam]);
    if (!(naam in db)) assert.fail('dit hoort niet bij de quiz: ' + naam);
    if (db[naam] instanceof Error) throw db[naam];
    return db[naam]?.error ? { data: null, error: db[naam].error } : { data: db[naam], error: null };
  } };
  let k = 0;
  const stuur = async (url, o) => {
    const b = JSON.parse(o.body); log.push(['mail', b.to, b.subject]);
    const s = maildienst(++k); if (s instanceof Error) throw s;
    return { ok: s < 300, status: s };
  };
  const echt = console.error; console.error = (...x) => boos.push(x.join(' '));
  try {
    const r = await mailMeldingen(new Request('https://x.invalid', { method: 'POST', body }), { admin, cfg, stuur });
    return { status: r.status, uit: await r.json(), log, boos };
  } finally { console.error = echt }
}
const naar = r => r.log.filter(x => x[0] === 'mail').map(x => x[1][0].email), klaarGemeld = r => r.log.filter(x => x[0] === 'quiz_mail_klaar').flatMap(x => x[1].ids);

test('één voor één naar de goede, en elke mail is klaar zodra hij weg is', async () => {
  const r = await ronde({ ligt: DRIE });
  assert.deepEqual([r.status, r.uit, r.boos], [200, { ok: true, n: 3 }, []]);
  const nietDoor = 'TestApp: de filmquiz van woensdag 20 januari gaat niet door';
  assert.deepEqual(r.log, [['quiz_mail_claim'],
    ['mail', [{ email: 'beheer@example.com' }], nietDoor], ['quiz_mail_klaar', { ids: ['a1'] }],
    ['mail', [{ email: 'een@example.com' }], nietDoor], ['quiz_mail_klaar', { ids: ['a2'] }],
    ['mail', [{ email: 'twee@example.com' }], nietDoor], ['quiz_mail_klaar', { ids: ['a3'] }]]);
});
test('ligt er niets, dan gaat er niets weg', async () => {
  for (const ligt of [[], null]) { const r = await ronde({ ligt }); assert.deepEqual([r.status, r.uit, r.log], [200, { ok: true, n: 0 }, [['quiz_mail_claim']]]) }
});
test('weigert de maildienst er een, dan krijgt de rest hem gewoon, en blijft alleen die ene open', async () => {
  for (const fout of [500, 429, 402, 400, new Error('fetch failed')]) {
    const r = await ronde({ ligt: DRIE, maildienst: n => n === 2 ? fout : 201 });
    assert.deepEqual([r.status, r.uit], [502, { fout: 'mail', n: 2 }], String(fout));
    assert.deepEqual(naar(r), ['beheer@example.com', 'een@example.com', 'twee@example.com']); assert.deepEqual(klaarGemeld(r), ['a1', 'a3']);
  }
  const later = await ronde({ ligt: DRIE.slice(1, 2) });   // tien minuten later geeft de database wat er nog open stond
  assert.deepEqual([later.status, later.uit.n, naar(later)], [200, 1, ['een@example.com']]);
});
test('gaat het drie keer achter elkaar mis, dan stopt deze ronde; met een geslaagde ertussen niet', async () => {
  const ligt = Array.from({ length: 6 }, (_, i) => rij('gaat-niet-door', 'speler', { id: 'd' + (i + 1), aan: `speler${i + 1}@example.com` }));
  const stil = await ronde({ ligt, maildienst: () => 500 });
  assert.deepEqual([stil.status, stil.uit, naar(stil).length, klaarGemeld(stil)], [502, { fout: 'mail', n: 0 }, 3, []]);
  const omEnOm = await ronde({ ligt, maildienst: n => n === 3 || n === 6 ? 201 : 400 });
  assert.deepEqual([omEnOm.status, omEnOm.uit, naar(omEnOm).length, klaarGemeld(omEnOm)], [502, { fout: 'mail', n: 2 }, 6, ['d3', 'd6']]);
});
test('een testaccount heeft een adres dat niet bestaat: wel klaar, niet versturen', async () => {
  const r = await ronde({ ligt: [rij('gewonnen', 'speler', { id: 'e1', aan: 'test_anna@test.invalid' }), ...DRIE] });
  assert.deepEqual([r.status, r.uit, klaarGemeld(r)], [200, { ok: true, n: 4 }, ['e1', 'a1', 'a2', 'a3']]);
  assert.deepEqual(naar(r), ['beheer@example.com', 'een@example.com', 'twee@example.com']);
});
test('geeft de database een fout, dan gaat er niets weg', async () => {
  for (const ligt of [{ error: { message: 'stuk' } }, new Error('geen verbinding')]) {
    const r = await ronde({ ligt }); assert.deepEqual([r.status, r.uit, naar(r)], [500, { fout: 'mislukt', n: 0 }, []]); assert.equal(r.boos.length, 1);
  }
});
test('lukt het afvinken niet, dan stopt hij: anders gaan ze over tien minuten allemaal dubbel', async () => {
  for (const klaar of [{ error: { message: 'stuk' } }, new Error('geen verbinding')]) {
    const r = await ronde({ ligt: DRIE, klaar }); assert.deepEqual([r.status, r.uit, naar(r)], [500, { fout: 'mislukt', n: 0 }, ['beheer@example.com']]);
  }
});
test('een soort die hij niet kent of een speler zonder adres: overslaan en niet afvinken, de rest gaat door', async () => {
  const gek = [rij('iets-nieuws', 'beheerder', { id: 'b1' }), rij('gewonnen', 'speler', { id: 'b2', aan: null }), rij('films', 'speler', { id: 'b3' })];
  const r = await ronde({ ligt: [...gek, ...DRIE] });
  assert.deepEqual([r.status, r.uit], [200, { ok: true, n: 3 }]); assert.deepEqual(klaarGemeld(r), ['a1', 'a2', 'a3']);
  assert.deepEqual(naar(r), ['beheer@example.com', 'een@example.com', 'twee@example.com'], 'de mail aan de winnaar gaat nooit naar de beheerder');
  assert.deepEqual(r.boos, ['quizmail, overgeslagen: iets-nieuws', 'quizmail, overgeslagen: gewonnen', 'quizmail, overgeslagen: films']);
});
test('ontbreekt er een geheim, dan blijft alles liggen tot het er is', async () => {
  for (const weg of ['brevoKey', 'naar', 'van']) {
    const r = await ronde({ ligt: DRIE, cfg: { ...CFG, [weg]: '' } }); assert.deepEqual([r.status, r.uit, r.log], [200, { ok: true, mail: 'uit' }, []], weg);
  }
});
test('in het logboek staat nooit een adres, een naam of een id', async () => {
  const stuk = { error: { message: 'stuk' } }, ligt = [rij('nieuw', 'speler', { id: 'c1' }), ...DRIE], boos = [];
  for (const x of [{ ligt }, { ligt, klaar: stuk }, { ligt: stuk }, { ligt, maildienst: () => 500 }, { ligt, maildienst: () => new Error('fetch failed') }])
    boos.push(...(await ronde(x)).boos);
  assert.deepEqual(boos, ['quizmail, overgeslagen: nieuw', 'quizmail, overgeslagen: nieuw', 'quiz_mail_klaar: stuk', 'quiz_mail_claim: stuk',
    'quizmail, overgeslagen: nieuw', 'Brevo: 500', 'Brevo: 500', 'Brevo: 500',
    'quizmail, overgeslagen: nieuw', 'Brevo: fetch failed', 'Brevo: fetch failed', 'Brevo: fetch failed']);
});
