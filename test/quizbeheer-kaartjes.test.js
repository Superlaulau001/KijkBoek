// Het quizbeheer: kaartjes sturen terwijl de winnaar schrijft, of terwijl je berichtje nog onderweg is. Tegen een nagebootste server.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  L, back, beeld, closeSheet, denk, druk, drukOp, drukZeker, foto, houdVast, inGeheugen, kiesFotos, klokOp, loop, melding, open, rust, schoon, staat,
  staatNiet, tikOp, topS
} from './hulp/quizbeheerscherm.js';
import { FOUT, KAARTJES, WACHT, antwoord, gewonnen, herstart, kies, mislukt, naarWeek, s, verstuur, w, weg } from './hulp/quizkaartjes.js';
import { mem } from './hulp/browser.js';

const { ververs } = await import('../src/features/quizbeheer/doen.js'), { openBerichten } = await import('../src/features/quizbeheer/taken.js');
beforeEach(schoon);

// ---------- er komt een bericht binnen ----------
test('schreef de winnaar nog iets, dan lees je dat bij de knop voor je de kaartjes stuurt, en daarna is het klaar', async () => {
  const p = await gewonnen(2); s.schrijf(w, 'Hoi!'); s.schrijf(w, WACHT); await ververs();
  await druk('qbStuurBeelden'); staat('Tik nogmaals om te sturen', `Sanne schreef nog: ‘Hoi!’ ‘${WACHT}’ Sanne krijgt ze meteen in het gesprek, en een mail.`);
  staatNiet('Dit is nog niet verstuurd'); denk(); await druk('qbStuurBeelden');
  assert.deepEqual(weg(p), [1, 1, 2]); staat('Sanne heeft de kaartjes'); staatNiet('schreef je', 'Niets te antwoorden');
  await open('quizBeheer'); staatNiet('schreef je'); await herstart(); await open('quizBeheer'); staatNiet('schreef je');
});

test('zonder nieuw bericht verandert er niets aan de vraag, ook niet als je haar al antwoordde', async () => {
  await gewonnen(1); await druk('qbStuurBeelden'); staatNiet('schreef nog'); s.schrijf(w, 'Dank je wel!'); await L.laad(); await naarWeek();
  await drukOp('qb-niets'); await kies(1); await druk('qbStuurBeelden'); staat('Tik nogmaals om te sturen Sanne krijgt ze meteen'); denk();
  await druk('qbStuurBeelden'); assert.ok(s.huidige(w).gestuurd_op);
});

test('schrijft de winnaar pas als je al tikte, dan gaat er nog niets weg: je leest het eerst', async () => {
  const p = await gewonnen(2); await druk('qbStuurBeelden'); denk(); s.schrijf(w, WACHT); await druk('qbStuurBeelden');
  assert.deepEqual(weg(p), [0, 0, 2]); staat('Sanne schreef je', 'Tik nogmaals om te sturen', `Dit is nog niet verstuurd. Sanne schreef nog: ‘${WACHT}’`);
  staatNiet('lukte niet', 'krijgt ze meteen');   // dat las hij net al
  await druk('qbStuurBeelden'); assert.equal(weg(p)[0], 0, 'een tik die er meteen achteraan komt telt niet'); denk(); await druk('qbStuurBeelden');
  assert.deepEqual(weg(p), [1, 1, 2], 'de plaatjes stonden er al'); staat('Sanne heeft de kaartjes'); staatNiet('schreef je');
});

test('zeg je dan dat er niets te antwoorden is, dan begint de vraag gewoon van voren af aan', async () => {
  const p = await gewonnen(), eerst = inGeheugen.size; await kies(1);
  await druk('qbStuurBeelden'); denk(); s.schrijf(w, 'Dank je wel!'); await druk('qbStuurBeelden'); staat('Dit is nog niet verstuurd.');
  await drukOp('qb-niets'); staat('Stuur 1 kaartje'); await druk('qbStuurBeelden'); staat('Tik nogmaals om te sturen Sanne krijgt ze meteen'); denk();
  s.schrijf(w, WACHT); await druk('qbStuurBeelden'); staat('Dit is nog niet verstuurd.');
  closeSheet(); assert.equal(inGeheugen.size, eerst, 'niet gestuurd, dus weg');
  await loop(400); await naarWeek(); await kies(1); await drukZeker('qbStuurBeelden'); assert.deepEqual(weg(p), [1, 1, 2]);
});

test('komt het bericht binnen op het moment dat de kaartjes al weggaan, dan blijft het staan tot je er iets mee doet', async () => {
  for (const klaar of [() => drukOp('qb-niets'), antwoord]) {
    schoon(); const p = await gewonnen(1); let net = true;
    s.stuk = naam => { if (naam === 'quiz_stuur' && net) { net = false; s.schrijf(w, WACHT) } return null }; await drukZeker('qbStuurBeelden');
    assert.deepEqual(p.berichten.slice(-2).map(b => b.tekst), [WACHT, KAARTJES]); staat('Sanne schreef je', 'Niets te antwoorden');
    await open('quizBeheer'); staat('Sanne schreef je'); await herstart(); await open('quizBeheer'); staat('Sanne schreef je');   // de server zegt: niets te doen
    await naarWeek(); await klaar(p); staat('Sanne heeft de kaartjes'); staatNiet('schreef je', 'Niets te antwoorden');
    await herstart(); await open('quizBeheer'); staatNiet('schreef je');
  }
});

test('sloot je de week al, dan gaan de kaartjes gewoon weg, en blijft een bericht van net daarvoor wachten', async () => {
  const p = await gewonnen(1), los = await verstuur('bak'); back(); await loop(400); s.schrijf(w, WACHT); await los();
  assert.deepEqual(weg(p), [1, 1, 1]); assert.match(melding(), /De kaartjes zijn verstuurd/); staat('Sanne schreef je'); await tikOp('qbWeek', w.id);
  staat('Sanne schreef je', WACHT, KAARTJES); await drukOp('qb-niets'); staat('Sanne heeft de kaartjes');
});

test('een bericht dat je nog niet zag blijft wachten, hoe lang het sturen ook duurde, waar je ook was, en ook als het antwoord niet aankwam', async () => {
  for (const ga of [back, closeSheet, () => tikOp('qbSpelers', w.id)]) for (const hoe of [null, 'na']) {
    schoon(); const p = await gewonnen(1), los = await verstuur('bak'); await ga(); await loop(400); klokOp('2027-01-21', '12:05'); s.schrijf(w, WACHT);
    klokOp('2027-01-21', '12:20'); s.stuk = naam => (naam === 'quiz_stuur' ? hoe : null); await los(); s.stuk = null; assert.deepEqual(weg(p), [1, 1, 1]);
    await L.laad(); await open('quizBeheer'); staat('Sanne schreef je'); await herstart(); await open('quizBeheer'); staat('Sanne schreef je');
    await tikOp('qbWeek', w.id); staat('Sanne schreef je', WACHT, KAARTJES); await drukOp('qb-niets'); staat('Sanne heeft de kaartjes');
    await herstart(); await open('quizBeheer'); staatNiet('schreef je');
  }
});

test('wat je bij de knop las is klaar zodra ze er zijn, ook als het antwoord van de server niet aankwam', async () => {
  const p = await gewonnen(1), later = async () => { await herstart(); await open('quizBeheer'); staatNiet('schreef je') };
  s.schrijf(w, WACHT); await ververs(); await mislukt('na'); staat('Sanne schreef je'); await ververs();
  assert.deepEqual(weg(p), [1, 1, 1]); staat('Sanne heeft de kaartjes'); staatNiet('schreef je', 'Niets te antwoorden'); await later();
  for (let i = 0; i < 60; i++) L.nietsTerug({ id: 'b' + i }); await later();   // weken verder, met steeds een nieuwe winnaar
});

test('antwoord je op een ander toestel, dan wacht het bericht hier ook niet meer', async () => {
  const p = await gewonnen(1), los = await verstuur('bak'); back(); await loop(400); s.schrijf(w, WACHT); await los(); staat('Sanne schreef je');
  await s.rpc('quiz_stuur', { prijs: p.id, tekst: 'Dat kan!', beelden: null }); await L.laad(); await open('quizBeheer'); staatNiet('schreef je');
});

test('komt er een bericht bij terwijl de vraag er al staat, dan begint die opnieuw', async () => {
  const p = await gewonnen(1); await druk('qbStuurBeelden'); staat('Tik nogmaals om te sturen'); s.schrijf(w, WACHT); await ververs();
  staat('Stuur 1 kaartje'); staatNiet('Tik nogmaals'); denk(); await druk('qbStuurBeelden');
  assert.equal(p.gestuurd_op, null); staat(`Sanne schreef nog: ‘${WACHT}’`);
});

test("'Niets te antwoorden' geldt voor het bericht dat er stond, en niet voor een dat er net bij kwam", async () => {
  await gewonnen(); s.schrijf(w, 'Dank je wel!'); await L.laad(); await naarWeek(); s.schrijf(w, WACHT);
  await L.laadWeek(w.id); staatNiet(WACHT);   // al binnen, maar nog niet getekend: zo gaat het als je op dat moment iets typt
  await drukOp('qb-niets'); staat('Sanne schreef je', WACHT, 'Niets te antwoorden'); await open('quizBeheer'); staat('Sanne schreef je');
  await naarWeek(); await drukOp('qb-niets'); staat('Koop de kaartjes'); staatNiet('schreef je');
});

test('stuurde ze een film, dan staat bij de knop welke', async () => {
  await gewonnen(1); s.schrijf(w, null, undefined, 103); s.schrijf(w, 'Of deze?', undefined, 104); await ververs(); await druk('qbStuurBeelden');
  staat('Sanne schreef nog: ‘Kelder zeven’ ‘Nachtbus 88: Of deze?’');
});

test('kaartjes zijn een antwoord op wat er al stond, maar niet op een bericht van vlak daarvoor, of op wat je hier niet las', () => {
  const maak = ([van, min, kaart, stil]) => ({ id: min, vanFillem: van === 'F', moment: min * 60_000, kaart, stil });
  const wie = rij => openBerichten({ berichten: rij.map(maak) }).map(b => b.id);
  assert.deepEqual(wie([['F', 0], ['W', 1], ['W', 2]]), [1, 2]); assert.deepEqual(wie([['W', 1], ['F', 2]]), []); assert.deepEqual(wie([]), []);
  assert.deepEqual(wie([['F', 0], ['W', 40], ['W', 55], ['F', 60, 'kaartjes']]), [55]);
  assert.deepEqual(wie([['W', 40], ['F', 60, 'kaartjes'], ['W', 70]]), [70]);
  assert.deepEqual(wie([['W', 55], ['F', 60, 'kaartjes'], ['W', 62], ['F', 65, 'kaartjes']]), [55, 62], 'twee keer kaartjes');
  assert.deepEqual(wie([['W', 55], ['F', 60, 'kaartjes'], ['W', 115], ['F', 120, 'kaartjes']]), [115], 'bij de tweede keer was het eerste al gelezen');
  // gingen ze vanaf dit toestel (stil), dan staat ook vast wat je toen gelezen had
  const hier = ['F', 60, 'kaartjes', true]; assert.deepEqual(wie([['W', 1], ['W', 2, null, true], ['W', 30], hier]), [30]);
  assert.deepEqual(wie([['W', 58, null, true], hier]), []);
  assert.deepEqual(wie([['W', 30], hier, ['F', 80, 'kaartjes']]), [], 'daarna nog eens vanaf een ander toestel');
});

test('op een ander toestel zie je een ongelezen bericht ook, en eentje dat al lang gelezen was niet', async () => {
  for (const [wacht, wel] of [['12:03', true], ['12:20', false]]) {
    schoon(); await gewonnen(1); s.schrijf(w, WACHT); klokOp('2027-01-21', wacht); await ververs();
    await drukZeker('qbStuurBeelden'); staat('Sanne heeft de kaartjes');
    mem.delete('kb-quizstil'); await herstart(); await open('quizBeheer'); (wel ? staat : staatNiet)('Sanne schreef je');
  }
});

test('een week waarvan de kaartjes weg zijn, halen we één keer op, en na een maand niet meer', async () => {
  await gewonnen(1); await drukZeker('qbStuurBeelden'); const keer = () => s.keren('quiz_beheer_week'); s.log.length = 0;
  await L.laad(); await L.laad(); assert.equal(keer(), 0, 'die is er al'); L.vergeetBeheer(); await L.laad(); await L.laad(); assert.equal(keer(), 1);
  klokOp('2027-02-27', '12:00'); L.vergeetBeheer(); s.log.length = 0; await L.laad(); assert.equal(keer(), 0);
});

// ---------- je berichtje is nog onderweg ----------
const stuurKnop = () => /<button class="([^"]*)" data-act="qbStuurBeelden"([^>]*)>([^<]*)/.exec(beeld())?.slice(1), UIT = ' aria-disabled="true"';

test('kaartjes kiezen terwijl je berichtje nog onderweg is werkt gewoon, en een knop die nu niets doet ziet er ook zo uit', async () => {
  const p = await gewonnen(1); assert.deepEqual(stuurKnop(), ['btn pri', '', 'Stuur 1 kaartje']);
  const los = houdVast(s, 'quiz_stuur'); antwoord(p, 'Ze komen eraan.'); await rust(200);
  assert.deepEqual(stuurKnop(), ['btn pri', UIT, 'Stuur 1 kaartje']); assert.match(beeld(), /data-act="qbHeropen" aria-disabled="true"/);
  await druk('qbStuurBeelden'); staatNiet('Tik nogmaals'); await kiesFotos(foto(2), foto(3)); staat('Stuur 3 kaartjes');
  await tikOp('qbBeeldWeg', 0); staat('Stuur 2 kaartjes');
  await los(); assert.equal(p.berichten.at(-1).tekst, 'Ze komen eraan.'); assert.deepEqual(stuurKnop(), ['btn pri', '', 'Stuur 2 kaartjes']);
  assert.doesNotMatch(beeld(), /data-act="qbHeropen" aria-disabled/); await drukZeker('qbStuurBeelden'); assert.deepEqual(weg(p), [1, 1, 2]);
});

test('zolang de kaartjes onderweg zijn, kun je het kaartje niet openzetten', async () => {
  const p = await gewonnen(1), los = await verstuur('bak'); assert.match(beeld(), /data-act="qbHeropen" aria-disabled="true"/); assert.equal(stuurKnop()[1], '');
  await druk('qbHeropen'); staatNiet('Tik nogmaals'); assert.ok(!topS().zekerOpen);
  await los(); assert.ok(p.ingevuld_op && p.gestuurd_op); staat('Sanne heeft de kaartjes');
});

test('kwam je berichtje niet aan, dan blijft dat er staan als je daarna kaartjes kiest', async () => {
  const p = await gewonnen(), zeg = async () => { s.stuk = () => 'voor'; await antwoord(p, 'Ze komen eraan.'); s.stuk = null; staat(FOUT) };
  await zeg(); await kies(1); staat(FOUT, 'Stuur 1 kaartje'); await tikOp('qbBeeldWeg', 0); staat(FOUT);
  await kies(1); await mislukt(); await zeg(); await tikOp('qbBeeldWeg', 0); staat(FOUT, 'Koop de kaartjes');   // ook bij plaatjes die niet aankwamen
  assert.match(beeld(), />Ze komen eraan\.<\/textarea>/);
});
