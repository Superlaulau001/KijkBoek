// Het quizbeheer: kaartjes sturen terwijl er van alles tussendoor komt. De winnaar schrijft net nog iets, je sluit de week, of je berichtje is nog onderweg.
// Tegen een nagebootste server.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  L, back, beeld, begin, closeSheet, denk, dispatch, druk, drukOp, drukZeker, foto, houdVast, inGeheugen, kiesFotos, klokOp, loop, melding, open, rust, schoon,
  fotos, staat, staatNiet, tikOp, topS, typ, zonderMelding
} from './hulp/quizbeheerscherm.js';
import { mem } from './hulp/browser.js';

const { ververs } = await import('../src/features/quizbeheer/doen.js'), { openBerichten } = await import('../src/features/quizbeheer/taken.js');
const { vergeetKeuze } = await import('../src/features/quizbeheer/prijs-actions.js');
let s, w; beforeEach(schoon);
const WACHT = 'Oh wacht, kan het ook een dag later?', KAARTJES = 'Hier zijn je kaartjes. Veel plezier bij de film!';
/** Naar de week, zoals het in de app gaat: vanuit het overzicht. */
const naarWeek = async () => { await open('quizBeheer'); await tikOp('qbWeek', w.id) };
const kies = async n => { if (n) await kiesFotos(...Array.from({ length: n }, (_, i) => foto(i + 1))) };
/** Sanne won en vulde haar kaartje in. De week staat open, en er zijn n schermafbeeldingen gekozen. → haar prijs, zoals de server hem kent */
async function gewonnen(n = 0, o = {}) {
  ({ s, w } = await begin('2027-01-21', '12:01', { speel: true })); await L.laadWeek(w.id); s.vulIn(w, o); await naarWeek(); await kies(n); return s.huidige(w);
}
/** Hoe vaak er kaartjes gingen, hoeveel mails daarover, en hoeveel plaatjes er in de bak staan. */
const weg = p => [p.berichten.filter(b => b.kaart === 'kaartjes').length, s.mails.filter(m => m[0] === 'kaartjes').length, Object.keys(s.bak).length];
/** Een berichtje aan de winnaar. */
async function antwoord(p, zin = 'Dat kan!') {
  await typ('input', { dataset: { qbAntwoord: p.id }, value: zin, nextElementSibling: null }); await tikOp('qbStuur', p.id);
}
/** De app opnieuw geopend: wat in het geheugen stond is weg, wat op het toestel staat niet. */
const herstart = async () => { closeSheet(); await loop(400); L.vergeetBeheer(); await L.laad() };
/** Verstuurd, en het antwoord van de server laat op zich wachten. → laat het komen */
async function verstuur(wacht) { await druk('qbStuurBeelden'); denk(); const los = houdVast(s, wacht); await druk('qbStuurBeelden'); staat('Bezig…'); return los }

// ---------- er komt een bericht binnen ----------
test('schreef de winnaar nog iets, dan lees je dat bij de knop voor je de kaartjes stuurt, en daarna is het klaar', async () => {
  const p = await gewonnen(2); s.schrijf(w, 'Hoi!'); s.schrijf(w, WACHT); await ververs();
  await druk('qbStuurBeelden'); staat('Tik nogmaals om te sturen', `Sanne schreef nog: ‘Hoi!’ ‘${WACHT}’ Sanne krijgt ze meteen in het gesprek, en een mail.`);
  staatNiet('Er is nog niets verstuurd'); denk(); await druk('qbStuurBeelden');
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
  assert.deepEqual(weg(p), [0, 0, 2]); staat('Sanne schreef je', 'Tik nogmaals om te sturen', `Er is nog niets verstuurd. Sanne schreef nog: ‘${WACHT}’`);
  staatNiet('lukte niet', 'krijgt ze meteen');   // dat las hij net al
  await druk('qbStuurBeelden'); assert.equal(weg(p)[0], 0, 'een tik die er meteen achteraan komt telt niet'); denk(); await druk('qbStuurBeelden');
  assert.deepEqual(weg(p), [1, 1, 2], 'de plaatjes stonden er al'); staat('Sanne heeft de kaartjes'); staatNiet('schreef je');
});

test('zeg je dan dat er niets te antwoorden is, dan begint de vraag gewoon van voren af aan', async () => {
  const p = await gewonnen(1); await druk('qbStuurBeelden'); denk(); s.schrijf(w, 'Dank je wel!'); await druk('qbStuurBeelden');
  staat('Er is nog niets verstuurd.');
  await drukOp('qb-niets'); staat('Stuur 1 kaartje'); await druk('qbStuurBeelden'); staat('Tik nogmaals om te sturen Sanne krijgt ze meteen'); denk();
  await druk('qbStuurBeelden'); assert.deepEqual(weg(p), [1, 1, 1]);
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

test('kaartjes zijn een antwoord op wat er al stond, maar niet op een bericht van vlak daarvoor', () => {
  const maak = ([van, min, kaart]) => ({ id: min, vanFillem: van === 'F', moment: min * 60_000, kaart });
  const wie = rij => openBerichten({ berichten: rij.map(maak) }).map(b => b.id);
  assert.deepEqual(wie([['F', 0], ['W', 1], ['W', 2]]), [1, 2]); assert.deepEqual(wie([['W', 1], ['F', 2]]), []); assert.deepEqual(wie([]), []);
  assert.deepEqual(wie([['F', 0], ['W', 40], ['W', 55], ['F', 60, 'kaartjes']]), [55]);
  assert.deepEqual(wie([['W', 40], ['F', 60, 'kaartjes'], ['W', 70]]), [70]);
  assert.deepEqual(wie([['W', 55], ['F', 60, 'kaartjes'], ['W', 62], ['F', 65, 'kaartjes']]), [55, 62], 'twee keer kaartjes');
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

// ---------- je sluit de week ----------
const ONDERWEG = ['De kaartjes worden verstuurd', 'Bezig…'], MIS = 'Kaartjes versturen lukte niet Ze staan nog klaar.', NIET = [MIS, 'Stuur 2 kaartjes'];
test('sluit je de week terwijl de kaartjes gaan, dan zie je dat bij het terugkomen, en kun je ze niet nog eens sturen', async () => {
  for (const wacht of ['bak', 'quiz_beheer_week', 'quiz_stuur']) for (const terug of [back, closeSheet]) {
    schoon(); const p = await gewonnen(2), los = await verstuur(wacht); staat(...ONDERWEG);
    terug(); await loop(400); if (terug === closeSheet) await open('quizBeheer');
    staat('Kaartjes Sanne Bezig met versturen'); staatNiet('Kaartjes kopen'); tikOp('qbWeek', w.id); await rust();
    staat(...ONDERWEG); staatNiet('Kies schermafbeeldingen', 'Kies er nog een', 'Stuur 2 kaartjes', 'Koop de kaartjes');
    assert.equal(beeld().match(/<img src="blob:/g).length, 2, 'je ziet welke'); assert.doesNotMatch(beeld(), /data-qb-beeld-weg/);
    await kiesFotos(foto(3)); await tikOp('qbBeeldWeg', 0); dispatch('qbStuurBeelden'); denk(); dispatch('qbStuurBeelden'); await rust(200); await los();
    assert.deepEqual(weg(p), [1, 1, 2], wacht); staat('Sanne heeft de kaartjes'); staatNiet('Bezig…', 'lukte niet');
    await naarWeek(); staatNiet('Stuur 2 kaartjes');
  }
});

test('mislukte het intussen, dan zie je dat ook, en stuur je dezelfde plaatjes opnieuw', async () => {
  const p = await gewonnen(2), los = await verstuur('quiz_stuur'); back(); await loop(400); staat('Kaartjes Sanne Bezig met versturen');
  s.stuk = naam => (naam === 'quiz_stuur' ? 'voor' : null); await los(); assert.match(melding(), /De kaartjes zijn niet verstuurd\./);
  staat('Kaartjes Sanne Versturen lukte niet'); staatNiet('Bezig met versturen');
  await tikOp('qbWeek', w.id); staat(...NIET, 'De server reageert niet. Probeer het zo opnieuw.', 'Kies er nog een');
  closeSheet(); await loop(400); await naarWeek(); staat(...NIET);   // ook als je er nu geen tijd voor hebt
  await kiesFotos(foto(3)); await tikOp('qbBeeldWeg', 2); s.stuk = null;
  await druk('qbStuurBeelden'); staat('Tik nogmaals om te sturen Sanne krijgt ze meteen'); denk();
  await druk('qbStuurBeelden'); assert.deepEqual(weg(p), [1, 1, 2]); staat('Sanne heeft de kaartjes'); staatNiet('lukte niet');
});

test('mislukt het terwijl je alweer terug bent in de week, dan staat de fout bij de knop', async () => {
  await gewonnen(2); const los = await verstuur('bak'); back(); await loop(400); await tikOp('qbWeek', w.id);
  zonderMelding(); s.stuk = naam => (naam === 'bak' ? 'voor' : null);
  await los(); staat(...NIET, 'De server reageert niet. Probeer het zo opnieuw.'); assert.equal(melding(), '');
});

test('haal je na een storing alle plaatjes weg, dan begin je gewoon opnieuw', async () => {
  await gewonnen(); const eerst = inGeheugen.size; await kies(2); s.stuk = () => 'voor'; await drukZeker('qbStuurBeelden'); staat(MIS);
  await tikOp('qbBeeldWeg', 1); staat(MIS, 'Stuur 1 kaartje'); await tikOp('qbBeeldWeg', 0);
  staat('Koop de kaartjes', 'Kies schermafbeeldingen'); staatNiet('lukte niet', 'De server reageert niet'); assert.equal(inGeheugen.size, eerst);
});

test('wat niet aankwam blijft staan: ook als je dichtdoet terwijl er nog een foto opengaat, en als ze pas daarna haar kaartje invult', async () => {
  const p = await gewonnen(0, { ingevuld_op: null }), eerst = inGeheugen.size; await druk('qbAndere'); await kies(2);
  s.stuk = () => 'voor'; await drukZeker('qbStuurBeelden'); s.stuk = null; let klaar; fotos.wacht = new Promise(r => { klaar = r });
  await kiesFotos(foto(3)); closeSheet(); await loop(400); klaar(); fotos.wacht = null; await rust(200); await naarWeek(); staat(MIS, 'Stuur 3 kaartjes');
  s.vulIn(w); await ververs(); staat(MIS, 'Stuur 3 kaartjes'); await drukZeker('qbStuurBeelden'); assert.deepEqual(weg(p), [1, 1, 3]);
  assert.equal(inGeheugen.size, eerst + 3, 'alleen nog de drie onder Verstuurd');
});

test('stuurde je ze intussen op een ander toestel, of log je uit, dan gaat hier weg wat niet aankwam', async () => {
  for (const wat of ['ander toestel', 'uitloggen']) {
    schoon(); const p = await gewonnen(0), eerst = inGeheugen.size; await kies(1); s.stuk = () => 'voor';
    await drukZeker('qbStuurBeelden'); s.stuk = null; staat(MIS);
    if (wat === 'uitloggen') vergeetKeuze();
    else { Object.assign(p, { gestuurd_op: Date.now(), beelden: ['x/1.webp'] }); await ververs(); staat('Sanne heeft de kaartjes') }
    assert.equal(inGeheugen.size, eerst, wat);
  }
});

test('kwamen ze wel aan maar het antwoord niet, dan gaan ze geen tweede keer', async () => {
  for (const eerst of [ververs, () => druk('qbStuurBeelden')]) {
    schoon(); const p = await gewonnen(2); s.stuk = naam => (naam === 'quiz_stuur' ? 'na' : null); await drukZeker('qbStuurBeelden');
    staat(MIS); s.stuk = null; s.schrijf(w, 'Dank je wel!'); await eerst();   // zij heeft ze al, dus het laatste bericht is van haar
    assert.deepEqual(weg(p), [1, 1, 2]); staat('Sanne schreef je', 'Dank je wel!'); staatNiet('lukte niet', 'De server reageert niet');
    await drukOp('qb-niets'); staat('Sanne heeft de kaartjes'); await druk('qbAndere'); staat('Kies schermafbeeldingen'); staatNiet('Stuur 2 kaartjes');
  }
});

test('andere kaartjes sturen, en ze toch sturen als het invulkaartje nog leeg is: ook dan zie je bij het terugkomen hoe het staat', async () => {
  const p = await gewonnen(1); await drukZeker('qbStuurBeelden'); await druk('qbAndere'); await kiesFotos(foto(2)); let los = await verstuur('quiz_stuur');
  await naarWeek(); staat(...ONDERWEG); staatNiet('Sanne heeft de kaartjes'); s.stuk = () => 'voor'; await los(); staat(MIS, 'Stuur 1 kaartje');
  s.stuk = null; await druk('qbStuurBeelden'); denk(); await druk('qbStuurBeelden'); assert.deepEqual(weg(p), [2, 2, 2]);
  staat('Sanne heeft de kaartjes Verstuurd vandaag om');
  staatNiet('lukte niet', 'Stuur 1 kaartje');

  schoon(); const q = await gewonnen(0, { ingevuld_op: null }); staat('Sanne heeft gewonnen'); await druk('qbAndere'); await kies(1); los = await verstuur('bak');
  await naarWeek(); staat(...ONDERWEG); await los(); assert.equal(q.beelden.length, 1); staat('Sanne heeft de kaartjes');
});

test('zijn de kaartjes intussen voor een ander, of mag ze opnieuw kiezen, dan gaat er niets mee van wat niet aankwam', async () => {
  const mislukt = async () => {
    await gewonnen(); const n = inGeheugen.size; await kies(1); s.stuk = () => 'voor'; await drukZeker('qbStuurBeelden'); s.stuk = null; return n;
  };
  let eerst = await mislukt(); w.deelnemers[0].reden = 'Twee accounts.'; await ververs();
  staatNiet('lukte niet', 'Stuur 1 kaartje'); staat('Geef de kaartjes aan Kim');
  assert.equal(inGeheugen.size, eerst); await drukZeker('qbGeefDoor'); s.vulIn(w); await ververs(); staat('Koop de kaartjes', 'Kies schermafbeeldingen');
  schoon(); eerst = await mislukt(); staat(MIS); await drukZeker('qbHeropen'); staat('Sanne heeft gewonnen'); staatNiet('lukte niet');
  assert.equal(inGeheugen.size, eerst);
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
