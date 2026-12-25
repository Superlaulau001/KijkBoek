// De schermen van het quizbeheer met elke knop, tegen een nagebootste server: wie ze ziet, wat een knop op de server doet, wat er staat als dat misgaat,
// twee keer snel tikken, en van account wisselen terwijl er iets onderweg is. De vragen, films en prijs: quizbeheer-prijs.test.js.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  L, V, ams, back, beeld, begin, denk, dispatch, druk, drukZeker, el, flags, houdVast, inlog, internet, klokOp, open, openWeek, rust, schoon, setSetting, sluit,
  staat, staatNiet, tekst, tikOp, topS, typ, vergeetWie, vijftien
} from './hulp/quizbeheerscherm.js';

const { quizBlok } = await import('../src/features/quizbeheer/overzicht-screen.js'), { FOUTEN, foutTekst } = await import('../src/features/quizbeheer/woorden.js');
const { VAN_SERVER } = await import('../src/core/gedeeld/quizbeheer.js');
let s, w; const zet = async (...a) => { ({ s, w } = await begin(...a)) };
beforeEach(schoon);

// ---------- wie ziet het ----------
test('het blok in Instellingen: alleen voor een beheerder, en met de vlag uit gaat er geen verzoek naar de server', async () => {
  await zet('2027-01-18', '10:00'); L.vergeetBeheer(); s.log.length = 0;
  flags.quizBeheer = false; assert.equal(quizBlok(), ''); await rust(); assert.deepEqual(s.log, []);
  flags.quizBeheer = true; assert.equal(quizBlok(), '', 'nog niet bekend'); await rust(); quizBlok(); await rust();
  assert.match(quizBlok(), /data-act="qbOpen"/); assert.match(tekst(quizBlok()), /Filmquiz Nog te doen: de films kiezen, vóór maandag 25 januari 12\.00/);
  s.beheerder = false; vergeetWie(); quizBlok(); await rust(); assert.equal(quizBlok(), '');
  s.beheerder = true; vergeetWie(); inlog('acc-b'); quizBlok(); await rust(); quizBlok(); s.beheerder = false; await rust(); await open('quizBeheer');
  assert.doesNotMatch(beeld(), /undefined|null/, 'ook als je het onderweg niet meer bent');
});

test('elk scherm op elk moment van de week, in twee talen, zonder gaten in de tekst', async () => {
  const momenten = [['2027-01-15', '10:00'], ['2027-01-17', '14:00'], ['2027-01-18', '13:00'], ['2027-01-20', '19:30'], ['2027-01-20', '20:01'],
    ['2027-01-20', '21:00'], ['2027-01-21', '12:01'], ['2027-02-25', '10:00'], ['2027-03-05', '10:00']];
  const soorten = [{}, { films: [], vragen: [] }, { speel: true }, { speel: true, vragen: vijftien().slice(0, 3) }, { kaartjes: false, speel: true },
    ...['overslaan', 'zelf', 'te-weinig', 'geen-vragen'].map(afgezegd_om => ({ afgezegd_om }))];
  /** Alles wat je open kunt klappen staat open, en elke knop vraagt 'Tik nogmaals'. */
  const alles = Object.fromEntries(['vragenOpen', 'openen', ...['Af', 'Door', 'Open', 'Stuur', 'Weg', 'Tijd', 'Plak'].map(x => 'zeker' + x)].map(k => [k, true]));
  const schermen = [['quizBeheer'], ['quizBeheer', { overslaan: true, oud: true }], ['quizWeek'], ['quizWeek', alles], ['qbFilms'], ['qbVragen'],
    ['qbVraag', { i: 0 }], ['qbVraag', { i: 14, ...alles }], ['qbPlak'], ['qbSpelers'], ['qbSpeler', { naam: 'sanne' }], ['qbSpeler', { naam: 'sanne', uit: true }],
    ['qbNakijk', { nr: 1 }], ['qbTijd', { dag: '2027-01-21', tijd: '20:00' }], ['qbTijd', { dag: '2027-01-21', tijd: '20:00', ...alles }]];
  for (const taal of ['nl', 'en']) for (const soort of soorten) for (const [dag, tijd] of momenten) {
    setSetting('taal', taal); L.vergeetBeheer(); V.vergeetVragen(); await zet(dag, tijd, structuredClone(soort));
    const naam = `${taal} ${dag} ${tijd} ${JSON.stringify(soort).slice(0, 60)}`;
    for (const heel of [false, true]) {
      if (heel) await L.laadWeek(w.id);
      for (const [k, d] of schermen) {
        await open(k, { id: w.id, ...d }); assert.ok(tekst().trim(), `${k} is leeg, ${naam}`);
        assert.doesNotMatch(tekst(), /null|quizbeheer\.|Invalid/, `${k} ${naam}`);
      }
    }
  }
});

test('elke fout heeft een eigen tekst in twee talen, en die staat bij de knop', async () => {
  const nl = FOUTEN.map(foutTekst); setSetting('taal', 'en'); const en = FOUTEN.map(foutTekst); setSetting('taal', 'nl');
  [...nl, ...en].forEach(z => assert.doesNotMatch(z, /quizbeheer\./)); nl.forEach((z, i) => assert.notEqual(z, en[i]));
  assert.equal(foutTekst('iets-nieuws'), 'Dat lukte niet. Probeer het opnieuw.');
  for (const sleutel of VAN_SERVER) {
    await zet('2027-01-18', '10:00'); await openWeek(w); const rpc = s.client.rpc;
    s.client.rpc = (naam, a) => (naam === 'quiz_zeg_af' ? Promise.resolve({ data: null, error: { code: 'P0001', message: sleutel } }) : rpc(naam, a));
    await drukZeker('qbAf'); staat(foutTekst(sleutel));
  }
  await zet('2027-01-18', '10:00'); await openWeek(w); s.stuk = naam => (naam === 'quiz_zeg_af' ? 'voor' : null); await drukZeker('qbAf');
  staat('De server reageert niet.');
  await internet(false); await drukZeker('qbAf'); staat('Je hebt geen internet.'); await internet(true);
});

// ---------- de week ----------
test('afzeggen vraagt het twee keer, en daarna kan hij toch weer doorgaan', async () => {
  await zet('2027-01-18', '10:00'); await openWeek(w); await druk('qbAf');
  staat('Tik nogmaals om af te zeggen', 'Wie meedoet, ziet in de app dat de quiz niet doorgaat.');
  denk(200); await druk('qbAf'); assert.equal(s.keren('quiz_zeg_af'), 0, 'een snelle dubbeltik is geen ja'); denk(); await druk('qbAf');
  assert.equal(w.afgezegd_om, 'zelf'); staat('Deze quiz gaat niet door', 'Je hebt hem afgezegd.'); await druk('qbDoor'); assert.equal(w.afgezegd_om, null);
  staat('Alles staat klaar');
});

test('een week overslaan voordat hij opengaat, en met de schakelaars in het overzicht', async () => {
  await zet('2027-01-15', '10:00'); await openWeek(w); await druk('qbAf'); staat('Tik nogmaals om over te slaan', 'Niemand merkt er iets van'); denk();
  await druk('qbAf'); assert.equal(w.afgezegd_om, 'overslaan');
  await open('quizBeheer'); await druk('qbOverslaan'); await typ('change', { checked: true, dataset: { qbDoor: w.id } }); assert.equal(w.afgezegd_om, null);
  s.stuk = () => 'voor'; const mis = await typ('change', { checked: false, dataset: { qbDoor: w.id } });
  assert.equal(mis.checked, true, 'het lukte niet: de schakelaar staat weer zoals het is'); assert.equal(w.afgezegd_om, null);
  staat('De server reageert niet.');
});

test('de quiz aan en uit', async () => {
  await zet('2027-01-18', '10:00'); await open('quizBeheer'); staat('Quiz aan'); const knop = checked => typ('change', { id: 'qb-aan', checked });
  await knop(false); assert.equal(s.aan, false); staat('Zet hem aan, dan staan er meteen vijf weken klaar.');
  await knop(true); assert.equal(s.aan, true); assert.ok(L.weken().length >= 5);
});

test('twee keer snel tikken doet één ding, en een ander account ziet het antwoord niet', async () => {
  await zet('2027-01-18', '10:00', { afgezegd_om: 'zelf' }); await openWeek(w); const heen = []; let los; const tot = new Promise(r => { los = r });
  s.wacht = naam => { heen.push(naam); return tot }; dispatch('qbDoor'); dispatch('qbDoor'); await rust(); staat('Bezig…'); dispatch('qbDoor'); los();
  await rust(200); assert.deepEqual(heen, ['quiz_zeg_af'], 'één verzoek, ook al tikte je drie keer'); staat('Alles staat klaar'); s.wacht = null;
  const verder = houdVast(s, 'quiz_zeg_af'); await drukZeker('qbAf'); inlog('acc-b'); await verder();
  assert.equal(L.stand().beheer, null); await open('quizWeek', { id: w.id }); staatNiet('Horror', 'Je hebt hem afgezegd.');
});

test('de vraag hoort bij wat er stond: na een ander venster, of na iets wat je deed, begint hij opnieuw', async () => {
  await zet('2027-01-18', '10:00'); await openWeek(w); await druk('qbAf'); staat('Tik nogmaals om af te zeggen'); await tikOp('qbTijd', w.id); back();
  assert.equal(topS().k, 'quizWeek'); staatNiet('Tik nogmaals'); staat('Quiz afzeggen'); denk(); await druk('qbAf'); assert.equal(w.afgezegd_om, null);
});

test('een klein venster over de week: veeg je het weg, dan sta je weer in de week', async () => {
  await zet('2027-01-20', '21:00', { speel: true }); await open('quizBeheer'); await tikOp('qbWeek', w.id); const week = topS();
  for (const [knop, waarde, zin] of [['qbSpeler', w.id + '/sanne', 'Punten'], ['qbNakijk', w.id + '/3', 'Vraag schrappen'], ['qbTijd', w.id, 'Quiz verzetten']]) {
    await tikOp(knop, waarde); staat(zin); sluit(); assert.equal(topS(), week, knop); staat('Voorlopige stand'); staatNiet(zin);
  }
});

test('kies je twee keer snel een genre, dan telt de laatste', async () => {
  await zet('2027-01-15', '10:00'); await openWeek(w); const kies = value => typ('change', { id: 'qb-genre', value }), los = houdVast(s, 'quiz_zet');
  await kies('western'); await kies('drama'); await los(); assert.equal(w.genre, 'drama'); assert.match(beeld(), /<option value="drama" selected>/);
  // loopt er iets anders, dan verandert er niets, en staat het veld weer goed
  const verder = houdVast(s, 'quiz_zet'); await typ('change', { id: 'qb-kaartjes', checked: false }); await kies('oorlog'); await verder();
  assert.deepEqual([w.genre, w.kaartjes], ['drama', false]); assert.match(beeld(), /<option value="drama" selected>/);
});

test('het genre: zolang de groep dicht is, en een fout blijft staan als het intussen vaststaat', async () => {
  await zet('2027-01-15', '10:00'); await openWeek(w); assert.match(beeld(), /<option value="horror" selected>Horror/);
  await typ('change', { id: 'qb-genre', value: 'western' }); assert.equal(w.genre, 'western'); staat('Western');
  klokOp('2027-01-17', '13:00'); await typ('change', { id: 'qb-genre', value: 'drama' }); assert.equal(w.genre, 'western'); staat('Dat kan nu niet meer.');
  assert.doesNotMatch(beeld(), /qb-genre/);
});

test('een week zonder kaartjes: te kiezen tot de groep opengaat, en na de uitslag wint er niemand iets', async () => {
  await zet('2027-01-15', '10:00', { speel: true }); await openWeek(w); const knop = checked => typ('change', { id: 'qb-kaartjes', checked });
  staat('Kaartjes tot zondag 13.00'); await knop(false); assert.equal(w.kaartjes, false); staat('Kaartjes deze week valt er niets te winnen');
  s.stuk = () => 'voor'; await knop(true); assert.equal(w.kaartjes, false); staat('De server reageert niet.', 'deze week valt er niets te winnen'); s.stuk = null;
  await open('quizBeheer'); staat('Kaartjes Geen'); klokOp('2027-01-17', '13:00'); await openWeek(w); staat('Kaartjes Geen');
  assert.doesNotMatch(beeld(), /qb-kaartjes/); await knop(true); staat('Dat kan nu niet meer.'); assert.equal(w.kaartjes, false);
  klokOp('2027-01-21', '12:01'); await L.laad(); await openWeek(w); staat('De quiz is gespeeld', 'Er viel deze week niets te winnen.', 'Sanne');
  staatNiet('Geef ze aan', 'Gesprek', 'Er is niemand meer'); assert.deepEqual([w.prijzen.length, s.mails.length], [0, 0]);
  await open('quizBeheer'); staat('Kaartjes Geen'); klokOp('2027-01-26', '10:00'); await L.laad(); await open('quizBeheer', { oud: true });
  staat('woensdag 20 januari, zonder kaartjes', 'Gespeeld');
  // staat de schakelaar aan, dan is het een gewone week: daar zeggen we na het opengaan niets over
  schoon(); await zet('2027-01-17', '14:00'); await openWeek(w); staatNiet('Kaartjes');
});

test('een andere week zit in de weg: dan kan een overgeslagen week niet terug, en staat er waarom', async () => {
  await zet('2027-01-15', '10:00', { afgezegd_om: 'overslaan' });   // de week ervoor is naar maandagavond verzet
  s.week('2027-01-11', { besloten: true, start_op: ams('2027-01-18', '20:00'), uitslag_op: ams('2027-01-19', '12:00'), sluit_op: ams('2027-01-19', '23:59') });
  await L.laad(); await openWeek(w); staat('Je slaat deze week over', 'Hij kan nu niet doorgaan: de week van 11 januari zit in de weg.');
  staatNiet('Toch laten doorgaan');
});

test('verzetten: eerst waarom iets niet kan, dan wat er verandert, en dan pas doen', async () => {
  await zet('2027-01-18', '10:00'); await openWeek(w); await tikOp('qbTijd', w.id); assert.deepEqual([topS().dag, topS().tijd], ['2027-01-20', '20:00']);
  staat('Hij staat nu op woensdag om 20.00.');
  const kies = async (dag, uur) => {
    await typ('input', { id: 'qb-dag', value: dag }); await typ('input', { id: 'qb-uur', value: uur }); return tekst(el('#qb-tijduit').innerHTML);
  };
  assert.match(await kies('2027-01-17', '20:00'), /Dat moment is al geweest/); await druk('qbVerzet'); assert.equal(s.keren('quiz_verzet'), 0);
  assert.match(await kies('2027-01-24', '20:00'), /Dan zit de week van 25 januari in de weg/); assert.match(await kies('', ''), /Kies een dag en een tijd/);
  assert.match(await kies('2027-01-21', '20:30'), /De uitslag komt dan vrijdag om 12\.00, en de groep gaat om 23\.59 dicht\. De spelers krijgen geen bericht/);
  await druk('qbVerzet'); denk(); await kies('2027-01-21', '21:00'); await druk('qbVerzet');
  assert.equal(s.keren('quiz_verzet'), 0, 'een andere tijd vraagt het opnieuw'); denk(); await druk('qbVerzet');
  assert.equal(w.start_op, ams('2027-01-21', '21:00')); assert.equal(w.uitslag_op, ams('2027-01-22', '12:00')); assert.equal(topS().k, 'quizWeek');
});

test('ging je tijdens het verzetten zelf al terug, dan sluit er daarna niets meer', async () => {
  await zet('2027-01-18', '10:00'); await open('quizBeheer'); await tikOp('qbWeek', w.id); const week = topS(); await tikOp('qbTijd', w.id);
  await typ('input', { id: 'qb-dag', value: '2027-01-21' }); const los = houdVast(s, 'quiz_verzet'); await drukZeker('qbVerzet'); back(); assert.equal(topS(), week);
  await los(); assert.equal(w.start_op, ams('2027-01-21', '20:00')); assert.equal(topS(), week, 'de week staat er nog'); staat('De quiz donderdag om 20.00');
});

test('vragen die je na de start afmaakte, gaan bij het verzetten meteen mee', async () => {
  await zet('2027-01-20', '19:10', { vragen: vijftien().slice(0, 9) }); klokOp('2027-01-20', '20:10'); await openWeek(w);
  const alle = vijftien().map(({ film_id, ...v }) => ({ ...v, filmId: film_id, film: '' })); await V.neemOver(w.id, { vragen: alle, echt: false }, []); await rust(200);
  assert.equal(w.vragen.length, 9, 'nu kan het nog niet'); await tikOp('qbTijd', w.id); await typ('input', { id: 'qb-dag', value: '2027-01-21' });
  await drukZeker('qbVerzet'); await rust(200); assert.deepEqual([w.vragen.length, w.afgezegd_om], [15, null]); staat('Alles staat klaar');
});

test('een gemiste week op een nieuw moment: verzetten en doorgaan in één keer, en iedereen begint opnieuw', async () => {
  await zet('2027-01-20', '20:30', { afgezegd_om: 'geen-vragen' }); await openWeek(w); staat('Kies een nieuw moment'); await tikOp('qbTijd', w.id);
  assert.equal(topS().dag, '2027-01-21');
  await drukZeker('qbVerzet'); assert.deepEqual([w.afgezegd_om, w.start_op], [null, ams('2027-01-21', '20:00')]);
  assert.ok(w.vragen.every(v => !v.geschrapt), 'niemand zag ze'); staatNiet('nieuwe vragen');
  await zet('2027-01-20', '20:30', { speel: true }); await openWeek(w); await tikOp('qbTijd', w.id);
  staat('Iedereen begint opnieuw: alle antwoorden gaan weg. Zet daarna nieuwe vragen klaar');
  await drukZeker('qbVerzet'); assert.equal(w.deelnemers[0].antwoorden.length, 0);
  staat('Zet 15 nieuwe vragen klaar', 'Vóór morgen 20.00. De spelers zagen de oude al', 'Vragen vóór morgen 20.00 0 van 15'); await open('qbVragen', { id: w.id });
  staat('Nog 15 nieuwe vragen'); await open('quizBeheer'); staat('Zet 15 nieuwe vragen klaar'); quizBlok(); await rust();
  assert.match(tekst(quizBlok()), /Nog te doen: nieuwe vragen klaarzetten, vóór morgen 20\.00/);
});

test('verzetten als er niemand gespeeld heeft: dan gaat er niets weg en blijven de vragen', async () => {
  await zet('2027-01-20', '20:30', { afgezegd_om: 'geen-vragen' }); await openWeek(w); await tikOp('qbTijd', w.id);
  staatNiet('Iedereen begint opnieuw'); staat('De spelers krijgen geen bericht. In de app staat meteen de nieuwe tijd.');
});

// ---------- na de quiz ----------
test('de voorlopige stand: hoe het ging, ook als er niets goed was of iemand niet meetelt', async () => {
  await zet('2027-01-20', '21:00', { speel: true }); const [sanne, bo, kim, tim, ali, lot] = w.deelnemers;
  const goed = (d, n, ms) => d.antwoorden.forEach((a, i) => Object.assign(a, { raak: i < n, ms }));
  goed(sanne, 12, 4000); goed(bo, 1, 2500); goed(kim, 0, 3000); bo.antwoorden[7].weg = true; [3, 4].forEach(i => { kim.antwoorden[i].weg = true });
  tim.antwoorden = []; ali.geschorst = true; lot.reden = 'Speelde vals.'; await openWeek(w);
  staat('1 Sanne 12 goed in 48,0 seconden', '2 Bo 1 goed in 2,5 seconden, 1 keer uit de app', '3 Kim Niets goed, 2 keer uit de app 0');
  staat('Ali Geschorst, doet niet mee', 'Lot Uitgesloten', 'Tim Speelde niet mee');
  setSetting('taal', 'en'); await openWeek(w); staat('12 right in 48.0 seconds', 'None right, left the app 2 times', '1 right in 2.5 seconds, left the app once');
});

test('nakijken: iemand uitsluiten met een reden, en weer terug', async () => {
  await zet('2027-01-20', '21:00', { speel: true }); await openWeek(w); staat('Kijk de quiz na', 'Voorlopige stand', 'Sanne');
  await tikOp('qbSpeler', w.id + '/sanne'); staat('Punten', 'Uit de app');
  await druk('qbUitsluiten'); await druk('qbUitsluiten'); staat('Schrijf eerst waarom.'); assert.equal(w.deelnemers[0].reden, null);
  await typ('input', { id: 'qb-reden', value: '  Twee accounts. ' }); await druk('qbUitsluiten'); assert.equal(w.deelnemers[0].reden, 'Twee accounts.');
  staat('Uitgesloten, met deze reden: Twee accounts.'); staatNiet('Dan zijn de kaartjes');
  await druk('qbTerugzetten'); assert.equal(w.deelnemers[0].reden, null); staat('Uitsluiten');
});

test('na de uitslag kan iemand zonder plek niet meer terug: dat staat er in gewone woorden', async () => {
  await zet('2027-01-20', '21:00', { speel: true }); w.deelnemers[5].reden = 'Speelde vals.'; klokOp('2027-01-21', '12:01'); await openWeek(w);
  await tikOp('qbSpeler', w.id + '/lot');
  await druk('qbTerugzetten'); staat('Terug kan niet meer: de uitslag staat vast.'); assert.equal(w.deelnemers[5].reden, 'Speelde vals.');
});

test('een foute vraag schrappen, en toch laten meetellen; na de uitslag niet meer', async () => {
  await zet('2027-01-20', '21:00', { speel: true }); await openWeek(w); await tikOp('qbNakijk', w.id + '/3');
  staat('Vraag 3', 'Voorbeeldvraag 3?', 'Vraag schrappen');
  await druk('qbSchrap'); assert.equal(w.vragen[2].geschrapt, true); staat('Deze vraag telt voor niemand mee.'); await druk('qbSchrap');
  assert.equal(w.vragen[2].geschrapt, false);
  klokOp('2027-01-21', '12:01'); await L.laadWeek(w.id); await open('qbNakijk', { id: w.id, nr: 3 }); assert.doesNotMatch(beeld(), /qbSchrap/);
});

test('een week ophalen lukt niet: wat we al weten staat er, met de reden en opnieuw', async () => {
  await zet('2027-01-17', '10:00', { films: [101, 102, 103] }); s.stuk = () => 'voor'; await tikOp('qbWeek', w.id);
  staat('De server reageert niet.', 'Opnieuw', 'Kies nog 2 films', '3 van 8'); s.stuk = null; await druk('qbLaad');
  staatNiet('De server reageert niet.'); staat('Kies nog 2 films');
});

test('een vraag waar niemand antwoord op gaf: geen lege balk met 0 van 0', async () => {
  await zet('2027-01-20', '21:00', { speel: true }); w.deelnemers.forEach(d => { d.antwoorden = d.antwoorden.filter(a => a.nr < 15) }); await openWeek(w);
  staat('Voorbeeldvraag 14?', 'Niemand gaf antwoord'); staatNiet('0 van 0', 'NaN'); await tikOp('qbNakijk', w.id + '/15');
  staat('Vraag 15', 'Niemand gaf antwoord.', 'Vraag schrappen'); staatNiet('0 van 0');
  w.deelnemers.forEach((d, i) => d.antwoorden.forEach(a => { a.raak = !i })); await L.laadWeek(w.id); await open('qbNakijk', { id: w.id, nr: 1 }); staat('had hem goed.');
});
