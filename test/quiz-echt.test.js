// De echte quiz (features/quiz/echt.js): ophalen, onthouden, de klok meten, op tijd opnieuw kijken, en netjes omgaan met fouten en een ander account.
import { mem } from './hulp/browser.js';
import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const zetAccount = id => (id ? mem.set('kb-account', JSON.stringify({ id })) : mem.delete('kb-account'));
zetAccount('acc-a');
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const E = await import('../src/features/quiz/echt.js'), { REGELS } = await import('../src/features/quiz/klok.js');

const NU = Date.parse('2027-01-10T12:05:00Z'), iso = ms => new Date(ms).toISOString(), VOOR = 7000;   // de server loopt 7 seconden voor
let fout = null, roep = [], n = 0, wacht = null, extra = {};
const serverStand = () => ({ nu: iso(Date.now() + VOOR), aan: true, max: 250, minimum: 5, films_nodig: 50, mij: { profiel: true, gezien: 50 }, volgende: [], prijs: null,
  quiz: { id: 'q0', maandag: '2027-01-11', genre: 'horror', open_op: '2027-01-10T12:00:00Z', dicht_op: '2027-01-10T22:59:00Z', films_op: '2027-01-11T11:00:00Z', start_op: '2027-01-13T19:00:00Z', uitslag_op: '2027-01-14T11:00:00Z', sluit_op: '2027-01-14T22:59:00Z', bezet: 10, ...extra } });
const gewoon = { rpc: async (naam, args) => { roep.push([naam, args]); if (wacht) await wacht; return fout ? { data: null, error: { code: 'P0001', message: fout } } : { data: naam === 'quiz_prijs' ? { id: 'p', stand: 'invullen', beelden: [] } : serverStand(), error: null } } };
E.opWijziging(() => n++);
const stil = async () => { for (let i = 0; i < 6; i++) await new Promise(r => setImmediate(r)) };
const tik = async ms => { mock.timers.tick(ms); await stil() };
beforeEach(() => { mock.timers.enable({ apis: ['Date', 'setTimeout'], now: NU }); mock.method(Math, 'random', () => 0.5); fout = wacht = null; roep = []; n = 0; extra = {}; zetClientVoorTest(gewoon); zetAccount('acc-a'); E.vergeet(); E.zetWaar(() => 'pagina') });
afterEach(() => { E.vergeet(); mock.timers.reset(); mock.restoreAll() });

test('de eerste keer: laden, dan de stand, met de klok van de server', async () => {
  assert.equal(E.stand().stand, 'laden'); E.kijk(); E.kijk(); await stil();
  assert.equal(roep.length, 1); assert.equal(n, 1); assert.deepEqual([E.stand().stand, E.stand().quiz.bezet], ['ok', 10]); assert.equal(E.nu() - Date.now(), VOOR);
});
test('zolang je kijkt elke 20 seconden, en niet meer als je weggaat', async () => {
  E.kijk(); await stil(); await tik(19_000); assert.equal(roep.length, 1); await tik(1500); assert.equal(roep.length, 2);
  E.kijk(); E.kijk(); await tik(20_500); assert.equal(roep.length, 3, 'vaak tekenen schuift het niet op');
  E.zetWaar(() => null); await tik(61_000); assert.equal(roep.length, 3); E.zetWaar(() => 'pagina'); E.kijk(); await stil(); assert.equal(roep.length, 4, 'terug: wat er stond was oud');
});
test('op de tel dat er iets verandert tekent elk toestel opnieuw, maar het haalt pas op na zijn eigen stukje toeval', async () => {
  const einde = Date.parse('2027-01-13T19:03:45Z') - VOOR, trek = x => mock.method(Math, 'random', () => x);
  for (const [lot, na] of [[0.04, 200], [0.5, 2500], [0.96, 4800]]) {
    E.vergeet(); mock.timers.setTime(einde - 10_000); trek(lot); roep = []; E.kijk(); await stil(); assert.equal(roep.length, 1);
    trek(0); await tik(10_000);   // vanaf hier trekt het toeval steeds 0: wie bij elke keer tekenen opnieuw loot, komt te vroeg
    for (let i = 0; i < 5; i++) E.kijk({ zelf: true }); await stil(); assert.equal(roep.length, 1, 'de klok tekent, maar haalt niet op');
    await tik(na - 50); assert.equal(roep.length, 1, lot + ': te vroeg'); await tik(100); assert.equal(roep.length, 2, lot + ': te laat');
  }
  E.vergeet(); mock.timers.setTime(einde - 10_000); trek(0.96); roep = []; E.kijk(); await stil(); await tik(10_000); E.kijk(); await stil(); assert.equal(roep.length, 2, 'open je hem zelf op dat moment, dan meteen');
});
test('alvast ophalen, terwijl er nog niemand kijkt: één keer', async () => {
  E.zetWaar(() => null); E.alvast(); E.alvast(); await stil(); assert.deepEqual([roep.length, E.stand().stand], [1, 'ok']);
  await tik(3600e3); E.alvast(); await stil(); assert.equal(roep.length, 1, 'bijhouden hoeft niet');
  E.zetWaar(() => 'lijst'); E.kijk(); await stil(); assert.equal(roep.length, 2, 'pas als je kijkt'); E.vergeet(); E.zetWaar(() => null); roep = [];
  fout = 'raar'; E.alvast(); await stil(); E.alvast(); await tik(60e3); assert.equal(roep.length, 1, 'lukte het niet, dan pas weer als je kijkt'); E.zetWaar(() => 'lijst'); fout = null; E.kijk(); await tik(3000); assert.equal(E.stand().stand, 'ok');
  zetAccount(null); roep = []; E.alvast(); await stil(); assert.equal(roep.length, 0, 'zonder account vragen we niets');
});
test('een fout: nog eens, steeds iets later; wat er al stond blijft staan', async () => {
  fout = 'raar'; E.kijk(); await stil(); assert.deepEqual(E.stand(), { stand: 'fout', fout: 'onbekend' }); await tik(2100); assert.equal(roep.length, 2); await tik(2100); assert.equal(roep.length, 2); await tik(2000); assert.equal(roep.length, 3);
  fout = null; E.terug(); await stil(); assert.equal(E.stand().stand, 'ok'); fout = 'raar'; await tik(21_000); assert.deepEqual([E.stand().stand, E.stand().fout, E.stand().quiz.bezet], ['ok', 'onbekend', 10]);
});
test('meedoen: de server geeft meteen de nieuwe stand; is hij vol, dan halen we op hoe het nu zit', async () => {
  E.kijk(); await stil(); extra = { meedoen: true, bezet: 11 }; assert.equal((await E.doeMee('q0', true)).ok, true); assert.deepEqual([E.stand().quiz.meedoen, E.stand().quiz.bezet], [true, 11]);
  roep = []; fout = 'vol'; assert.equal((await E.doeMee('q0', true)).fout, 'vol'); await stil(); assert.deepEqual(roep.map(x => x[0]), ['quiz_meedoen', 'quiz_stand']);
  assert.deepEqual(roep[0][1], { quiz: 'q0', akkoord: true, versie: REGELS }, 'de server weet welke spelregels deze app liet zien');
});
test('zegt de server nee, om welke reden ook, dan klopt de pagina daarna meteen weer', async () => {
  const map = 'supabase/migrations/', sql = readdirSync(map).filter(f => f.endsWith('.sql')).sort().map(f => readFileSync(map + f, 'utf8')).join('\n');
  const redenen = [...new Set([...sql.slice(sql.lastIndexOf('function intern.quiz_meedoen(')).split('end $$;')[0].matchAll(/raise exception '([a-z-]+)'/g)].map(m => m[1]))].filter(r => !['geen-akkoord', 'oude-app', 'te-veel-vandaag'].includes(r)); assert.ok(redenen.length > 8, redenen);
  for (const reden of redenen) { fout = null; E.vergeet(); E.kijk(); await stil(); roep = []; fout = reden; assert.equal((await E.doeMee('q0', true)).fout, reden); await stil(); assert.deepEqual(roep.map(x => x[0]), ['quiz_meedoen', 'quiz_stand'], reden) }
});
test('meedoen op de tel dat de groep opengaat: loopt onze klok iets voor, dan proberen we het nog eens; daarna niet meer', async () => {
  const { store } = await import('../src/core/store/index.js'); let syncs = 0; mock.method(store, 'syncNu', async () => { syncs++ });
  extra = { open_op: iso(NU + VOOR - 200) }; E.kijk(); await stil(); roep = []; fout = 'dicht';
  const p = E.doeMee('q0', true); await stil(); assert.equal(roep.length, 1); fout = null; extra = { ...extra, meedoen: true }; await tik(500); assert.equal((await p).ok, true); assert.equal(roep.length, 2);
  assert.equal(syncs, 0, 'de server kende al genoeg films: dan telt elke tel');
  fout = 'dicht'; roep = []; await tik(6000); roep = []; assert.equal((await E.doeMee('q0', true)).fout, 'dicht'); assert.equal(roep.filter(x => x[0] === 'quiz_meedoen').length, 1);
});
// Keuring 29 december 2026, nummer 115: dat mag, want nog eens afmelden is voor de server geen fout
test('afmelden: hapert de server, dan nog twee keer; zonder internet of bij een echt nee niet', async () => {
  extra = { meedoen: true }; E.kijk(); await stil(); const keren = () => roep.filter(x => x[0] === 'quiz_afmelden').length; roep = []; fout = 'database is moe';
  let p = E.meldAf('q0'); await stil(); assert.equal(keren(), 1); await tik(500); assert.equal(keren(), 2); fout = null; extra = { meedoen: false }; await tik(500); assert.equal((await p).ok, true); assert.deepEqual([keren(), E.stand().quiz.meedoen], [3, false]);
  roep = []; fout = 'database is moe'; p = E.meldAf('q0'); for (let i = 0; i < 6; i++) await tik(500); assert.ok((await p).fout); assert.equal(keren(), 3, 'daarna hoor je het');
  roep = []; fout = 'uitgesloten'; assert.equal((await E.meldAf('q0')).fout, 'uitgesloten'); assert.equal(keren(), 1);
});
/** Een server die meteen kijkt hoe het ervoor staat, maar het antwoord op 'hoe staat het ervoor' pas geeft als los() mag. */
function laatAntwoord() {
  let los; const mag = new Promise(r => { los = r });
  zetClientVoorTest({ rpc: async naam => { roep.push([naam]); const toen = serverStand(), mis = fout; if (naam === 'quiz_stand' && roep.filter(x => x[0] === naam).length === 1) await mag; return mis && naam !== 'quiz_stand' ? { data: null, error: { code: 'P0001', message: mis } } : { data: toen, error: null } } });
  roep = []; return async () => { los(); await stil() };
}
test('er verandert iets terwijl er al een verzoek loopt: dat antwoord kan van ervoor zijn, dus daarna vragen we het nog één keer', async () => {
  E.kijk(); await stil(); const los = laatAntwoord(); E.terug(); await stil(); extra = { bezet: 11 }; for (let i = 0; i < 3; i++) E.kijk({ opnieuw: true }); await stil(); assert.equal(roep.length, 1, 'er loopt er al een');
  await los(); assert.deepEqual([roep.length, E.stand().quiz.bezet], [2, 11]); await tik(15_000); assert.equal(roep.length, 2, 'en daarna weer zo vaak als altijd'); await tik(6000); assert.equal(roep.length, 3);
});
test('je doet mee terwijl er nog een ouder antwoord onderweg is: dat zet niets terug. Is hij vol, dan vragen we daarna hoe het nu zit', async () => {
  extra = { meedoen: false }; E.kijk(); await stil(); let los = laatAntwoord(); E.terug(); await stil(); extra = { meedoen: true, bezet: 11 }; assert.equal((await E.doeMee('q0', true)).ok, true); assert.equal(E.stand().quiz.meedoen, true);
  await los(); assert.deepEqual([E.stand().quiz.meedoen, E.stand().quiz.bezet, roep.length], [true, 11, 2]); await tik(21_000); assert.equal(roep.length, 3, 'en de volgende keer komt gewoon');
  extra = { bezet: 249 }; los = laatAntwoord(); E.terug(); await stil(); extra = { bezet: 250 }; fout = 'vol'; assert.equal((await E.doeMee('q0', true)).fout, 'vol'); await los(); assert.deepEqual([E.stand().quiz.bezet, roep.map(x => x[0])], [250, ['quiz_stand', 'quiz_meedoen', 'quiz_stand']]);
});
test('de quiz wordt net na je aanmelding verzet: je ziet de nieuwe tijd meteen, in welke volgorde de antwoorden ook binnenkomen', async () => {
  for (const [volgorde, doe, mee] of [[['quiz_meedoen', 'quiz_stand'], E.doeMee, true], [['quiz_stand', 'quiz_meedoen'], E.doeMee, true], [['quiz_afmelden', 'quiz_stand'], E.meldAf, false], [['quiz_stand', 'quiz_afmelden'], E.meldAf, false]]) {
    // de server doet alles meteen, maar wij bepalen wanneer een antwoord binnenkomt
    const rij = [], los = async naam => { rij.splice(rij.findIndex(x => x[0] === naam), 1)[0][1](); await stil() }, later = '2027-01-13T19:30:00Z', keer = () => roep.filter(x => x[0] === 'quiz_stand').length; E.vergeet(); extra = { meedoen: !mee }; roep = [];
    zetClientVoorTest({ rpc: async naam => { roep.push([naam]); if (naam !== 'quiz_stand') extra = { ...extra, meedoen: mee }; const data = serverStand(); await new Promise(ok => { rij.push([naam, ok]) }); return { data, error: null } } });
    E.kijk(); await stil(); await los('quiz_stand'); const p = doe('q0', true); await stil(); await tik(1000); extra = { ...extra, start_op: later }; E.kijk({ opnieuw: true }); await stil(); await tik(200);
    for (const naam of volgorde) await los(naam); assert.equal((await p).ok, true); assert.equal(E.stand().quiz.meedoen, mee); assert.equal(keer(), 3, 'dat van net kan van ervoor zijn, dus nog één keer');
    await los('quiz_stand'); assert.deepEqual([E.stand().quiz.startOp, E.stand().quiz.meedoen], [Date.parse(later), mee], volgorde.join()); await tik(15_000); assert.equal(keer(), 3, 'en daarna weer zo vaak als altijd');
  }
});
test('een ander account: niets van het vorige, ook niet wat nog onderweg was', async () => {
  let los; wacht = new Promise(r => { los = r }); E.kijk(); zetAccount('acc-b'); assert.equal(E.stand().stand, 'laden'); los(); await stil(); assert.equal(E.stand().stand, 'laden');
  wacht = null; E.kijk(); await stil(); assert.equal(E.stand().stand, 'ok'); zetAccount(null); assert.equal(E.stand().stand, 'laden'); roep = []; E.kijk(); await stil(); assert.equal(roep.length, 0, 'zonder account vragen we niets');
});

/** Een server die er heen en terug even over doet (o.heen en o.terug, ms), met een quiz die op o.start begint (klok van de server). */
function traag(o) {
  const slaap = ms => new Promise(r => { setTimeout(r, ms) }), vraag = nr => ({ nr, vraag: 'v', antwoorden: ['a', 'b', 'c', 'd'], over_ms: Math.floor(o.start + (nr - 1) * 15_000 + 10_000 - Date.now() - VOOR), antwoord: null });
  zetClientVoorTest({ rpc: async (naam, a) => {
    roep.push([naam, a]); await slaap(o.heen ?? 20); const stand = serverStand(); stand.quiz.start_op = iso(o.start);
    const data = naam === 'quiz_stand' ? stand : naam === 'quiz_vraag' ? vraag(a.nr) : { keuze: a.keuze, weg: a.weg }; await slaap(o.terug ?? 20); return o.fout ? { data: null, error: { code: 'XX000', message: 'stuk' } } : { data, error: null };
  } });
}
/** De tijd laten lopen tot dit klaar is. */
const klaar = async p => { let uit = null; p.then(r => { uit = r }); await stil(); for (let i = 0; i < 500 && !uit; i++) await tik(10); return uit };
const scheef = () => E.nu() - Date.now() - VOOR;   // zoveel ms loopt onze klok voor op die van de server
test('binnengekomen met een trage meting: de eerste vraag zet de klok goed, en een trage vraag bederft hem daarna niet', async () => {
  const o = { terug: 2980, start: NU + VOOR - 13_000 }; traag(o); await klaar(E.ververs().then(() => true)); assert.equal(scheef(), -1480, 'op de terugweg bijna drie seconden: de helft daarvan loopt hij achter');
  const b = E.spelBron(E.stand().quiz); o.terug = 20; assert.equal((await klaar(b.vraag(2))).ok, true); assert.equal(scheef(), 0);
  o.terug = 3000; assert.equal((await klaar(b.vraag(2))).ok, true); assert.equal(scheef(), 0);
});
test('de quiz is verzet terwijl het spel openstaat: de klok meet met de tijden van nu, en niet met een antwoord dat toen nog onderweg was', async () => {
  const o = { start: NU + VOOR - 1000 }; traag(o); await klaar(E.ververs().then(() => true)); const b = E.spelBron(E.stand().quiz); assert.equal(scheef(), 0);
  o.terug = 1000; const p = b.vraag(1); await stil(); await tik(20); o.start += 700_000; o.terug = 20; await klaar(E.ververs().then(() => true)); assert.equal((await klaar(p)).ok, true); assert.equal(scheef(), 0, 'dat hoorde nog bij de oude tijd');
  await tik(700_000); assert.equal((await klaar(b.vraag(1))).ok, true); assert.equal(scheef(), 0);
});
test('uitgelogd, of iemand anders ingelogd: uit een spel dat nog openstaat of net gesloten is gaat er niets meer weg', async () => {
  const o = { start: NU + VOOR - 1000 }; traag(o); await klaar(E.ververs().then(() => true)); const quiz = E.stand().quiz, b = E.spelBron(quiz); roep = [];
  for (const wie of [null, 'acc-b']) { zetAccount(wie); for (const vraag of [() => b.vraag(1), () => b.antwoord(1, { keuze: 2 }), () => b.uitkomst(1)]) assert.deepEqual(await klaar(vraag()), { fout: 'ander-account' }) } assert.deepEqual(roep, []);
  // je antwoord komt niet aan, je sluit het spel, en even later log je uit: tot dan probeert hij het door
  const { maakSpel } = await import('../src/features/quiz/spel.js'), keer = () => roep.filter(x => x[0] === 'quiz_antwoord').length, door = async ms => { for (let i = 0; i < ms; i += 50) await tik(50) };
  zetAccount('acc-a'); const spel = maakSpel({ quiz, bron: b }); spel.begin(); await door(500); o.fout = true; assert.equal(spel.kies(1), true); spel.stop(); await door(3000); const n = keer(); assert.ok(n >= 4, 'dicht, en hij probeert het door: ' + n);
  zetAccount(null); o.fout = false; await door(5000); assert.equal(keer(), n);
});

test('de prijs bij een gesprek', async () => {
  assert.equal(E.prijs('g').stand, 'laden'); await E.laadPrijs('g'); assert.deepEqual([E.prijs('g').stand, E.prijs('g').prijs.stand], ['ok', 'invullen']); assert.equal((await E.vulIn('ander', {})).fout, 'niet-gevonden');
});
test('kaartje verstuurd: de quizpagina vraagt er meteen niet meer om. Was het al ingevuld of te laat, dan halen we op hoe het zit', async () => {
  const p = (stand, id = 'g') => ({ id: 'p', gesprek: id, stand, plek: 1, tot: '2027-01-21T22:59:00Z' }); let nu = 'invullen', mis = null;
  zetClientVoorTest({ rpc: async naam => { roep.push([naam]); if (naam === 'quiz_kaartje') { nu = 'ingevuld'; return mis ? { data: null, error: { code: 'P0001', message: mis } } : { data: { id: 'p', stand: nu, beelden: [] }, error: null } }
    return { data: naam === 'quiz_prijs' ? { id: 'p', stand: nu, beelden: [] } : { ...serverStand(), prijs: p(nu) }, error: null } } });
  E.kijk(); await stil(); await E.laadPrijs('g'); assert.equal(E.stand().prijs.stand, 'invullen'); roep = [];
  assert.equal((await E.vulIn('g', {})).ok, true); assert.deepEqual([E.stand().prijs.stand, E.stand().prijs.plek, roep], ['ingevuld', 1, [['quiz_kaartje']]], 'zonder nog iets op te halen');
  nu = 'invullen'; E.terug(); await stil(); assert.deepEqual(roep, [['quiz_kaartje'], ['quiz_stand']]); await E.laadPrijs('g'); mis = 'al-ingevuld'; roep = []; assert.equal((await E.vulIn('g', {})).fout, 'al-ingevuld'); await stil(); assert.deepEqual(roep.map(x => x[0]).sort(), ['quiz_kaartje', 'quiz_prijs', 'quiz_stand']); assert.equal(E.stand().prijs.stand, 'ingevuld');
});
test('een antwoord op \'hoe staat het ervoor\' van vóór het versturen komt pas erna binnen: het kaartje blijft verstuurd', async () => {
  const prijs = stand => ({ data: { id: 'p', stand, beelden: [] } }); let stand = 'invullen', geef = null;
  zetClientVoorTest({ rpc: async naam => { roep.push([naam]); if (naam === 'quiz_kaartje') { stand = 'ingevuld'; return prijs(stand) } const toen = stand; if (geef === true) await new Promise(r => { geef = r }); return prijs(toen) } });
  await E.laadPrijs('g'); geef = true; const laat = E.laadPrijs('g'); await stil(); assert.equal((await E.vulIn('g', {})).ok, true); assert.equal(E.prijs('g').prijs.stand, 'ingevuld'); roep = [];
  const los = geef; geef = null; los(); assert.equal((await laat).prijs.stand, 'ingevuld'); assert.equal(E.prijs('g').prijs.stand, 'ingevuld'); assert.deepEqual(roep, [['quiz_prijs']], 'dan vragen we het nog eens');
});
test('ook de stand van de quiz kan nog van vóór het versturen zijn: de quizpagina vraagt je dan niet weer om het kaartje', async () => {
  let stand = 'invullen'; const rij = [], los = async naam => { rij.splice(rij.findIndex(x => x[0] === naam), 1)[0][1](); await stil() }, keer = () => roep.filter(x => x[0] === 'quiz_stand').length;
  zetClientVoorTest({ rpc: async naam => {   // de server doet alles meteen, maar wij bepalen wanneer een antwoord binnenkomt
    roep.push([naam]); if (naam === 'quiz_kaartje') stand = 'ingevuld'; const p = { id: 'p', stand, beelden: [] }, data = naam === 'quiz_stand' ? { ...serverStand(), prijs: { ...p, gesprek: 'g', plek: 1, tot: '2027-01-21T22:59:00Z' } } : p;
    await new Promise(ok => { rij.push([naam, ok]) }); return { data, error: null };
  } });
  E.kijk(); await stil(); await los('quiz_stand'); const l = E.laadPrijs('g'); await stil(); await los('quiz_prijs'); await l; E.kijk({ opnieuw: true }); await stil(); extra = { bezet: 99 };
  const v = E.vulIn('g', {}); await stil(); await los('quiz_kaartje'); assert.equal((await v).ok, true); assert.equal(E.stand().prijs.stand, 'ingevuld');
  await los('quiz_stand'); assert.deepEqual([E.stand().prijs.stand, keer()], ['ingevuld', 3], 'dat van net nemen we niet over, en we vragen het meteen nog eens');
  await los('quiz_stand'); assert.deepEqual([E.stand().prijs.stand, E.stand().quiz.bezet, keer()], ['ingevuld', 99, 3], 'zo mis je ook niets anders');
});
