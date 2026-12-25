// Doet tools/quiz-snelle-week.sql nog wat docs/quiz-live.md belooft? Dit script speelt stap 4 daarvan na op de echte database (PGlite met alle migraties):
// een beheerder zet een week klaar, het bestand maakt er twintig minuten van, en twee mensen spelen hem uit. Er gaat niets naar buiten, en er is geen browser bij.
//   node tools/rooktest/quiz-snelleweek.mjs <map met pglite, zie tools/db-lokaal.mjs>      Duurt een paar seconden. Exit 1 als er iets niet klopt.
import { readFileSync } from 'node:fs';
import { ams, voorbeeldVraag } from '../../test/hulp/nepquizbeheer.js';
import { maakBase } from './echtebase.mjs';
import { eigenKlok } from './halfjaar.mjs';

const map = process.argv[2]; if (!map) { console.log('Gebruik: node tools/rooktest/quiz-snelleweek.mjs <map met pglite>'); process.exit(1) }
const base = await maakBase(map), { db } = base, een = async (sql, p) => (await db.query(sql, p)).rows[0], sql = readFileSync(new URL('../quiz-snelle-week.sql', import.meta.url), 'utf8');
const SEC = 1000, MIN = 60 * SEC, TEST = 'https://ozdkidllkamoddzpiedu.supabase.co', ECHT = 'https://ksqfctahbxokhbykkuwu.supabase.co';
const zetKlok = await eigenKlok(db), id = n => '00000000-0000-4000-8000-0000000009' + String(n).padStart(2, '0'), BAAS = id(0), ANNA = id(1), BOB = id(2);
let nu = ams('2027-01-13', '10:00'), fout = 0;
const klokOp = ms => { nu = ms; return zetKlok(ms) }, werk = () => db.query('select intern.quiz_werk()');
const klopt = (wat, is, moet) => { const ok = moet instanceof RegExp ? moet.test(is) : JSON.stringify(is) === JSON.stringify(moet); if (!ok) fout++; console.log(`${ok ? '✓' : '✗'} ${wat}${ok ? '' : `: ${JSON.stringify(is)}, en dat moet ${moet} zijn`}`) };
/** Het bestand draaien. → 'ok' of de melding */
const draai = () => db.exec(sql).then(() => 'ok', e => e.message);
const zetIn = (sleutel, waarde) => db.query('insert into intern.instellingen (sleutel, waarde) values ($1, $2) on conflict (sleutel) do update set waarde = excluded.waarde', [sleutel, waarde]);
const stand = async wie => (await base.roep(wie, 'quiz_stand')).quiz, doe = (wie, functie, a) => base.roep(wie, functie, a).then(() => 'ok', e => e.message);

await klokOp(nu);
await base.mens(BAAS, { naam: 'debaas', weergavenaam: 'De baas' }); await db.query('insert into intern.beheerders (user_id) values ($1)', [BAAS]);
await base.mens(ANNA, { naam: 'anna', weergavenaam: 'Anna', films: 3 }); await base.mens(BOB, { naam: 'bob', weergavenaam: 'Bob', films: 3 });

// ---------- wanneer hij weigert ----------
klopt('weigert zolang niet zeker is welk project dit is', await draai(), /^Dit is niet het testproject/);
await zetIn('project_url', TEST); klopt('weigert als de quiz uit staat', await draai(), /^De quiz staat uit/);
await base.roep(BAAS, 'quiz_zet_aan', { aan: true }); klopt('weigert zonder vragen', await draai(), /^Zet eerst alle 15 vragen klaar/);
const week = (await base.roep(BAAS, 'quiz_beheer')).weken.find(w => Date.parse(w.open_op) > nu), vragen = Array.from({ length: 15 }, (_, i) => voorbeeldVraag(i + 1));
klopt('de films en de vragen staan klaar', await doe(BAAS, 'quiz_zet', { quiz: week.id, films: [101, 102, 103, 104, 105], vragen }), 'ok');
await zetIn('project_url', ECHT); klopt('weigert op het echte project', await draai(), /^Dit is niet het testproject/);
klopt('en liet de week dan met rust', Date.parse((await een('select open_op from intern.quizzen where id = $1', [week.id])).open_op), Date.parse(week.open_op));

// ---------- een week in twintig minuten ----------
await zetIn('project_url', TEST); await zetIn('quiz_films', '1');   // de grens die quiz-live.md voor testaccounts omlaag zet
klopt('start op het testproject', await draai(), 'ok'); klopt('weigert een tweede keer zolang er een loopt', await draai(), /^Er loopt nog een quiz/);
const start = nu, na = min => klokOp(start + min * MIN);
for (const [naam, wie] of [['Anna', ANNA], ['Bob', BOB]]) klopt(`${naam} doet mee`, await doe(wie, 'quiz_meedoen', { quiz: week.id, akkoord: true }), 'ok');
await na(4.5); await werk(); let q = await stand(ANNA); klopt('na 4 minuten is het aanmelden dicht, en twee is genoeg', [q.bezet, q.afgezegd, q.films], [2, null, null]);
await na(5.5); klopt('na 5 minuten zijn de films te zien', (await stand(ANNA)).films, [101, 102, 103, 104, 105]);
await na(7.9); klopt('net voor de start is er nog geen vraag', await doe(ANNA, 'quiz_vraag', { quiz: week.id, nr: 1 }), 'te-vroeg');
for (let nr = 1; nr <= 15; nr++) {
  await klokOp(start + 8 * MIN + (nr - 1) * 15 * SEC + 1500);
  for (const [wie, weetHet] of [[ANNA, true], [BOB, nr % 3 > 0]]) {
    const v = await base.roep(wie, 'quiz_vraag', { quiz: week.id, nr }), plek = v.antwoorden.indexOf(vragen[nr - 1].antwoorden[0]) + 1;
    await klokOp(nu + 400); await base.roep(wie, 'quiz_antwoord', { quiz: week.id, nr, keuze: weetHet ? plek : plek % 4 + 1, weg: false });
  }
}
await na(12.1); await werk(); q = await stand(BOB); klopt('na 12 minuten zie je alleen je eigen punten', [q.punten.goed, q.punten.van, q.uitslag ?? null], [10, 15, null]);
await na(15.1); await werk(); q = await stand(ANNA);
klopt('na 15 minuten is de uitslag er', [q.uitslag.gewonnen, q.uitslag.top.map(p => [p.plek, p.weergavenaam, p.goed])], [true, [[1, 'Anna', 15], [2, 'Bob', 10]]]);
const prijs = (await base.roep(ANNA, 'quiz_stand')).prijs; klopt('Anna mag haar kaartje invullen', [prijs?.stand, prijs?.plek], ['invullen', 1]);
klopt('en ze heeft een bericht van Fillem', (await een('select count(*)::int as n from intern.berichten where gesprek_id = $1', [prijs.gesprek])).n > 0, true);
await na(20.1); await werk(); klopt('na 20 minuten is de groep dicht, het gesprek met de winnaar niet', [(await stand(ANNA)).gesprek ?? null, (await base.roep(ANNA, 'quiz_stand')).prijs?.stand], [null, 'invullen']);

// ---------- en daarna ----------
klopt('nog zo\'n week kan, als daar ook vragen klaarstaan', await draai(), /^Zet eerst alle 15 vragen klaar/);
await db.query(`delete from intern.instellingen where sleutel in ('quiz_minimum', 'quiz_films')`); const grens = await base.roep(BOB, 'quiz_stand');
klopt('na het opruimen geldt weer wat altijd geldt', [grens.minimum, grens.films_nodig], [5, 50]);
await base.sluit(); console.log(fout ? `${fout} fout` : 'alles goed'); process.exit(fout ? 1 : 0);
