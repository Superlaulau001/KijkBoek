// De herinneringen van de filmquiz (features/quiz/herinner.js) en het agendabestand (agenda.js).
import './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addTexts } from '../src/core/i18n/index.js';
import nl from '../src/features/quiz/nl.json' with { type: 'json' };
import en from '../src/features/quiz/en.json' with { type: 'json' };
const { VERS, dagEerder, herinneringen, maakHerinner } = await import('../src/features/quiz/herinner.js');
const { afspraakVan, agendaTekst, vouw } = await import('../src/features/quiz/agenda.js');
const { TOT, VAN } = await import('../src/core/wekker.js');
addTexts('nl', nl, 'quiz'); addTexts('en', en, 'quiz');

const op = iso => Date.parse(iso), UUR = 3600e3, MIN = 60e3;
/** Een week met de tijden die de server geeft: zondag 13.00 open, woensdag 20.00 de quiz (Nederlandse tijd). maandag = 'jjjj-mm-dd', uur = verschil met UTC */
function week(maandag, uur = 1, extra = {}) {
  const ma = op(maandag + 'T00:00:00Z') - uur * UUR, d = n => ma + n * 24 * UUR;
  return { id: 'week-' + maandag, maandag, genre: 'horror', openOp: d(-1) + 13 * UUR, dichtOp: d(0) - MIN, filmsOp: d(0) + 12 * UUR, startOp: d(2) + 20 * UUR, uitslagOp: d(3) + 12 * UUR, sluitOp: d(4) - MIN, ...extra };
}
const MIJ = { profiel: true, geschorst: false, beheerder: false, weerVanaf: null }, WIL = { opgeven: true, meedoen: true };
const stand = (quiz, volgende, mij = {}) => ({ stand: 'ok', quiz, volgende, mij: { ...MIJ, ...mij } });
const tijden = lijst => lijst.map(x => new Date(x.op).toISOString().slice(0, 16));
const mee = w => ({ ...w, meedoen: true, afgezegd: null, punten: null });

test('een dag eerder is dezelfde kloktijd in Nederland, ook als de klok verzet wordt', () => {
  assert.equal(dagEerder(op('2027-01-10T12:00:00Z')), op('2027-01-09T12:00:00Z'));
  assert.equal(dagEerder(op('2027-03-28T11:00:00Z')), op('2027-03-27T12:00:00Z'), 'zomertijd begint: zondag 13.00 is 11.00 UTC, zaterdag 13.00 is 12.00 UTC');
  assert.equal(dagEerder(op('2027-10-31T12:00:00Z')), op('2027-10-30T11:00:00Z'), 'wintertijd begint');
});

test('opgeven: zaterdag 13.00 en zondag 12.45, voor elke week die de server al kent', () => {
  const l = herinneringen(stand(null, [week('2027-01-11'), week('2027-01-18')]), op('2027-01-07T10:00:00Z'), WIL);
  assert.deepEqual(tijden(l), ['2027-01-09T12:00', '2027-01-10T11:45', '2027-01-16T12:00', '2027-01-17T11:45']);
  assert.equal(l[0].titel, 'Filmquiz: horror'); assert.equal(l[0].naar, 'quiz');
  assert.match(l[0].tekst, /^Morgen om \d+\.00 kun je je opgeven\.$/); assert.match(l[1].tekst, /kwartier.*Vol is vol\./);
});
test('meedoen: dinsdag 20.00, woensdag 19.45 en donderdag 12.00', () => {
  const l = herinneringen(stand(mee(week('2027-01-11')), []), op('2027-01-10T13:00:00Z'), WIL);
  assert.deepEqual(tijden(l), ['2027-01-12T19:00', '2027-01-13T18:45', '2027-01-14T11:00']);
});
test('wat al geweest is, komt er niet meer in', () => {
  const l = herinneringen(stand(mee(week('2027-01-11')), [week('2027-01-18')]), op('2027-01-12T20:00:00Z'), WIL);
  assert.deepEqual(tijden(l), ['2027-01-16T12:00', '2027-01-17T11:45', '2027-01-13T18:45', '2027-01-14T11:00']);
});
test('elke melding heeft een eigen vast nummer, binnen onze reeks', () => {
  const weken = Array.from({ length: 60 }, (_, i) => week(new Date(op('2027-01-11') + i * 7 * 24 * UUR).toISOString().slice(0, 10)));
  const l = weken.flatMap(w => herinneringen(stand(mee(w), [w]), 0, WIL)); assert.equal(l.length, 300);
  assert.equal(new Set(l.map(x => x.id)).size, 300); assert.ok(l.every(x => Number.isInteger(x.id) && x.id >= VAN && x.id <= TOT));
  assert.deepEqual(herinneringen(stand(mee(weken[3]), []), 1000, WIL).map(x => x.id), herinneringen(stand(mee(weken[3]), []), 0, WIL).map(x => x.id));
});
test('wie niets kan, krijgt niets: net gewonnen, geschorst, beheerder, afgezegd, uitgezet', () => {
  const w = week('2027-01-11'), na = week('2027-01-18'), daarna = week('2027-01-25');
  assert.deepEqual(tijden(herinneringen(stand(null, [na, daarna], { weerVanaf: daarna.openOp }), op('2027-01-14T12:00:00Z'), WIL)), ['2027-01-23T12:00', '2027-01-24T11:45'], 'na winnen sla je een week over');
  for (const mij of [{ geschorst: true }, { beheerder: true }]) assert.deepEqual(herinneringen(stand(null, [w], mij), 0, WIL), []);
  assert.deepEqual(herinneringen(stand({ ...mee(w), afgezegd: 'te-weinig' }, []), 0, WIL), []);
  assert.deepEqual(herinneringen(stand(mee(w), [na]), 0, { opgeven: false, meedoen: false }), []);
  assert.equal(herinneringen(stand(mee(w), [na]), 0, { opgeven: true, meedoen: false }).length, 2); assert.equal(herinneringen(stand(mee(w), [na]), 0, { opgeven: false, meedoen: true }).length, 3);
  assert.equal(herinneringen({ stand: 'laden' }, 0, WIL), null, 'nog niets bekend: laat staan wat er staat');
});
test('was je er niet bij, dan komt er geen melding over de uitslag', () => {
  const w = week('2027-01-11'), na = op('2027-01-13T19:30:00Z');
  assert.equal(herinneringen(stand(mee(w), []), na, WIL).length, 0);
  assert.equal(herinneringen(stand({ ...mee(w), punten: { punten: 900, goed: 8 } }, []), na, WIL).length, 1);
});

/** Een telefoon, en een bron waarvan de stand te veranderen is. */
function proef({ mag = 'aan', na = 'aan', kan = true, voorbeeld = false, wie = 'a', scheef = 0, lukt = () => true } = {}) {
  const x = { mag, gepland: [], weg: [], stil: 0, opgehaald: 0, wie, quizAan: true, tijd: op('2027-01-08T10:00:00Z'), inst: { quizOpgeven: true, quizMeedoen: true }, stand: stand(null, [week('2027-01-11')]) };
  const w = { kan: () => kan, stand: async () => (kan ? x.mag : 'kanNiet'), vraag: async () => { if (!kan) return 'kanNiet'; if (x.mag === 'vraag') x.mag = na; return x.mag }, plan: async l => { const goed = x.mag === 'aan' && lukt(); if (goed) x.gepland.push(l); return goed }, stil: () => { x.stil++ } };
  w.haalWeg = async welke => { if (x.mag !== 'aan' || !lukt()) return false; x.weg.push([1, 2, 3, 4, 5].filter(soort => welke(VAN + 200 * 10 + soort))); return true };
  const b = { voorbeeld, nu: () => x.tijd + scheef, stand: () => x.stand, ververs: async () => { x.opgehaald++; x.h.bij(); return x.fout || null } };
  x.h = maakHerinner({ w, b: () => b, aan: () => x.quizAan, wie: () => x.wie, lees: k => x.inst[k], zet: (k, v) => { x.inst[k] = v }, nu: () => x.tijd });
  return x;
}

test('bij het openen: ophalen, klaarzetten, en daarna pas weer na zes uur', async () => {
  const x = proef(); await x.h.kijk(); assert.equal(x.opgehaald, 1); assert.equal(x.gepland.length, 1); assert.equal(x.gepland[0].length, 2);
  x.h.bij(); x.h.bij(); assert.equal(x.gepland.length, 1, 'er veranderde niets');
  x.tijd += 5 * UUR; await x.h.kijk(); assert.equal(x.opgehaald, 1); x.tijd += VERS; await x.h.kijk(); assert.equal(x.opgehaald, 2);
  x.stand = stand(null, [week('2027-01-11', 1, { startOp: op('2027-01-14T19:00:00Z'), openOp: op('2027-01-10T14:00:00Z') })]); x.h.bij(); assert.equal(x.gepland.length, 2, 'verzet: opnieuw klaarzetten');
});
// Keuring 29 december 2026, nummers 112 en 113
test('lukt het ophalen niet, dan probeert hij het de volgende keer weer, en niet pas na zes uur', async () => {
  const x = proef(), stand = x.stand; x.stand = { stand: 'fout' }; x.fout = 'offline'; await x.h.kijk(); assert.deepEqual([x.opgehaald, x.gepland.length], [1, 0]);
  x.tijd += MIN; x.fout = null; x.stand = stand; await x.h.kijk(); assert.deepEqual([x.opgehaald, x.gepland.length], [2, 1]);
  x.tijd += UUR; await x.h.kijk(); assert.equal(x.opgehaald, 2, 'gelukt: dan is het weer zes uur goed');
});
test('een melding uitzetten zonder internet: wat er van die soort klaarstond gaat weg, de rest blijft staan', async () => {
  const x = proef(); x.stand = { stand: 'fout' }; x.fout = 'offline'; await x.h.kijk(); assert.equal(x.weg.length, 0, 'er is niets uitgezet');
  assert.equal(await x.h.zetOpgeven(false), 'uit'); assert.deepEqual([x.weg, x.gepland], [[[1, 2]], []], 'de dag en het kwartier voor het opgeven'); x.h.bij(); assert.equal(x.weg.length, 1, 'er veranderde niets');
  assert.equal(await x.h.zetMeedoen(false), 'uit'); assert.deepEqual([x.weg.length, x.gepland], [1, [[]]], 'alles uit: dan hoeven we de weken niet te kennen');
  // je zette hem uit vlak voordat de app dichtging: bij de volgende keer openen alsnog
  const y = proef(); y.inst.quizMeedoen = false; y.stand = { stand: 'laden' }; y.fout = 'server'; await y.h.kijk(); assert.deepEqual([y.weg, y.gepland], [[[3, 4, 5]], []]);
  let goed = false; const z = proef({ lukt: () => goed }); z.stand = { stand: 'fout' }; await z.h.kijk(); await z.h.zetMeedoen(false); await null; assert.equal(z.weg.length, 0); goed = true; z.h.bij(); assert.deepEqual(z.weg, [[3, 4, 5]], 'mislukt: de volgende keer opnieuw');
});
test('geen toestemming: niets ophalen en niets klaarzetten; zet je ze in iOS weer aan, dan meteen wel', async () => {
  const x = proef({ mag: 'uit' }); await x.h.kijk(); assert.equal(x.opgehaald + x.gepland.length, 0); assert.deepEqual(x.h.staat(), { opgeven: false, meedoen: false, magNiet: true });
  x.mag = 'aan'; await x.h.kijk(); assert.equal(x.opgehaald, 1); assert.equal(x.gepland.length, 1); assert.deepEqual(x.h.staat(), { opgeven: true, meedoen: true, magNiet: false });
});
test('beide uit: niets ophalen, wel weghalen wat er stond; geen quiz meer: ook alles weg; uitgelogd: stil', async () => {
  const x = proef(); x.inst = { quizOpgeven: false, quizMeedoen: false }; await x.h.kijk(); assert.equal(x.opgehaald, 0); assert.deepEqual(x.gepland, [[]]);
  const y = proef(); y.quizAan = false; await y.h.kijk(); assert.equal(y.opgehaald, 0); assert.deepEqual(y.gepland, [[]]);
  const z = proef({ wie: null }); await z.h.kijk(); assert.equal(z.stil, 1); assert.equal(z.opgehaald, 0); z.h.vergeet(); assert.equal(z.stil, 2);
});
test('loopt de klok van de telefoon een uur achter, dan komt de melding toch op tijd', async () => {
  const x = proef({ scheef: UUR }); await x.h.kijk(); assert.deepEqual(tijden(x.gepland[0]), ['2027-01-09T11:00', '2027-01-10T10:45'], 'op de klok van de telefoon');
});
test('mislukt het klaarzetten, dan de volgende keer opnieuw', async () => {
  let goed = false; const x = proef({ lukt: () => goed }); await x.h.kijk(); await null; assert.equal(x.gepland.length, 0); goed = true; x.h.bij(); assert.equal(x.gepland.length, 1);
});
test("'Herinner me' vraagt toestemming; weiger je, dan blijft hij uit", async () => {
  const x = proef({ mag: 'vraag' }); x.inst.quizOpgeven = false; assert.equal(await x.h.zetOpgeven(true), 'aan'); assert.equal(x.inst.quizOpgeven, true); assert.equal(x.gepland.length, 1);
  assert.equal(await x.h.zetOpgeven(false), 'uit'); assert.deepEqual(x.gepland.at(-1), []);
  const y = proef({ mag: 'vraag', na: 'uit' }); y.inst.quizOpgeven = false; assert.equal(await y.h.zetOpgeven(true), 'magNiet'); assert.equal(y.inst.quizOpgeven, false); assert.equal(y.gepland.length, 0);
});
test('meedoen vraagt ook toestemming, behalve als je die meldingen uitzette', async () => {
  const x = proef({ mag: 'vraag' }); x.stand = stand(mee(week('2027-01-11')), []); await x.h.doetMee(); assert.equal(x.gepland[0].length, 3);
  const y = proef({ mag: 'vraag' }); y.inst.quizMeedoen = false; await y.h.doetMee(); assert.equal(y.mag, 'vraag'); assert.equal(y.gepland.length, 0);
});
test('het voorbeeld zet één melding klaar, een halve minuut later, en haalt niets op', async () => {
  const x = proef({ voorbeeld: true }); await x.h.kijk(); x.h.bij(); assert.equal(x.opgehaald + x.gepland.length, 0);
  await x.h.zetOpgeven(true); assert.equal(x.gepland.length, 1); assert.equal(x.gepland[0].length, 1); assert.equal(x.gepland[0][0].op, x.tijd + 30e3);
});
test('de website: niets', async () => {
  const x = proef({ kan: false }); await x.h.kijk(); await x.h.doetMee(); x.h.bij(); assert.equal(x.opgehaald + x.gepland.length, 0); assert.equal(await x.h.zetOpgeven(true), 'magNiet'); assert.equal(x.h.kan(), false);
});

const beeld = b => ({ stand: 'ok', fase: 'open', mee: false, q: null, opnieuw: null, ...b });
test('agenda: doe je mee, dan de quiz; anders de volgende keer opgeven; anders niets', () => {
  const q = week('2027-01-11'), v = week('2027-01-18');
  const a = afspraakVan(beeld({ q, opnieuw: v, mee: true })); assert.deepEqual([a.begin, a.titel, a.knop], [q.startOp, 'Filmquiz: horror', 'agendaQuiz']);
  for (const [b, knop] of [[{ q, opnieuw: v, doel: v, fase: 'wacht' }, 'agendaOpgeven'], [{ q, opnieuw: v, doel: q }, 'agendaVolgende'], [{ q, opnieuw: v, doel: v, mee: true, erbij: true, fase: 'uitslag' }, 'agendaVolgende'], [{ q, opnieuw: v, doel: v, mee: true, erbij: true, fase: 'afgezegd' }, 'agendaVolgende'],
    [{ q, opnieuw: v, doel: v, mee: true, erbij: true, fase: 'voorbij' }, 'agendaOpgeven'], [{ q, opnieuw: v, doel: v, erbij: true, fase: 'wacht' }, 'agendaVolgende']]) {   // je groep is dicht; en je bent uit de quiz gehaald
    const x = afspraakVan(beeld(b)); assert.deepEqual([x.begin, x.titel, x.knop], [v.openOp, 'Opgeven voor de filmquiz', knop], 'de knop zegt wat er in je agenda komt: het opgeven waar de pagina over gaat, of de volgende keer');
  }
  assert.equal(afspraakVan(beeld({ q })), null); assert.equal(afspraakVan({ stand: 'laden' }), null);
});
test('het agendabestand: tijden in UTC, vaste id, twee keer een seintje, regels van hooguit 75 bytes', () => {
  const q = week('2027-01-11'), a = afspraakVan(beeld({ q, mee: true })), tekst = agendaTekst(a, { nu: op('2027-01-10T12:00:00Z'), adres: 'https://voorbeeld.test/quiz' });
  for (const r of ['BEGIN:VCALENDAR', 'VERSION:2.0', 'UID:week-2027-01-11-quiz', 'DTSTAMP:20270110T120000Z', 'DTSTART:20270113T190000Z', 'DTEND:20270113T190500Z', 'SUMMARY:Filmquiz: horror', 'URL:https://voorbeeld.test/quiz', 'TRIGGER:-P1D', 'TRIGGER:-PT15M', 'END:VCALENDAR']) assert.ok(tekst.split('\r\n').includes(r), r);
  assert.ok(tekst.endsWith('\r\n')); assert.ok(!/[^\r]\n/.test(tekst)); assert.ok(tekst.split('\r\n').every(r => Buffer.byteLength(r) <= 75));
  assert.ok(agendaTekst({ ...a, titel: 'a, b; c\\d\ne' }).includes('SUMMARY:a\\, b\\; c\\\\d\\ne'));
});
test('vouwen: langere regels gaan verder na een spatie, en een teken wordt nooit doormidden geknipt', () => {
  const lang = 'DESCRIPTION:' + 'é'.repeat(100), regels = vouw(lang).split('\r\n'); assert.ok(regels.length > 2); assert.ok(regels.every(r => Buffer.byteLength(r) <= 75)); assert.ok(regels.slice(1).every(r => r[0] === ' '));
  assert.equal(regels.map((r, i) => (i ? r.slice(1) : r)).join(''), lang); assert.equal(vouw('kort'), 'kort');
});
