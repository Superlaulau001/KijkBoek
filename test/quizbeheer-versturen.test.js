// Het quizbeheer: het versturen van de kaartjes zelf. Je sluit de week, het mislukt, of het antwoord van de server komt niet aan. Tegen een nagebootste server.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  L, ams, back, beeld, closeSheet, denk, dispatch, druk, drukOp, drukZeker, el, foto, fotos, houdVast, inGeheugen, kiesFotos, klokOp, loop, melding, open,
  registerSheet, rust, schoon, staat, staatNiet, tekst, tikOp, vijftien, zonderMelding
} from './hulp/quizbeheerscherm.js';
import { FOUT, MIS, ONDERWEG, WACHT, gewonnen, kies, kiesTraag, mislukt, naarWeek, s, verstuur, w, weg } from './hulp/quizkaartjes.js';

const { ververs } = await import('../src/features/quizbeheer/doen.js'), { quizBlok } = await import('../src/features/quizbeheer/alles.js');
const { vergeetKeuze } = await import('../src/features/quizbeheer/prijs-actions.js');
const NIET = [MIS, 'Stuur 2 kaartjes']; beforeEach(schoon);
/** Laurens stuurt ze op een ander toestel. */
async function anderToestel(p) {
  await loop(1000); const pad = p.id + '/van-elders.webp'; await s.client.storage.from('kaartjes').upload(pad, foto(9));
  assert.equal((await s.rpc('quiz_stuur', { prijs: p.id, tekst: '', beelden: [pad] })).error, null);
}

// ---------- wat je ervan ziet ----------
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
  await tikOp('qbWeek', w.id); staat(...NIET, FOUT, 'Kies er nog een');
  closeSheet(); await loop(400); await naarWeek(); staat(...NIET);   // ook als je er nu geen tijd voor hebt
  await kiesFotos(foto(3)); staat(MIS, 'Stuur 3 kaartjes'); staatNiet(FOUT); await tikOp('qbBeeldWeg', 2); s.stuk = null;
  await druk('qbStuurBeelden'); staat('Tik nogmaals om te sturen Sanne krijgt ze meteen'); denk();
  await druk('qbStuurBeelden'); assert.deepEqual(weg(p), [1, 1, 2]); staat('Sanne heeft de kaartjes'); staatNiet('lukte niet');
});

test('mislukt het terwijl je alweer terug bent in de week, dan staat de fout bij de knop', async () => {
  await gewonnen(2); const los = await verstuur('bak'); back(); await loop(400); await tikOp('qbWeek', w.id);
  zonderMelding(); s.stuk = naam => (naam === 'bak' ? 'voor' : null);
  await los(); staat(...NIET, FOUT); assert.equal(melding(), '');
});

test('ook bij andere kaartjes, en als je ze toch stuurt, zegt het overzicht hoe het gaat als die week al voorbij is, en Instellingen ook', async () => {
  registerSheet('settings', () => { el('#panel').innerHTML = quizBlok() });
  for (const o of [{ gestuurd_op: ams('2027-01-21', '12:00') }, { ingevuld_op: null }]) for (const dag of ['2027-01-23', '2027-01-24']) {   // bovenaan, en als regel
    schoon(); const p = await gewonnen(0, o), over = ' Van de quiz over horrorfilms'; klokOp(dag, '12:30'); quizBlok(); await ververs(); await naarWeek();
    await druk('qbAndere'); await kies(1); let los = await verstuur('quiz_stuur'); back(); await loop(400);
    staat('De kaartjes worden verstuurd' + over); s.stuk = () => 'voor'; await los(); s.stuk = null; staat('Kaartjes versturen lukte niet' + over);
    if (dag === '2027-01-24') continue; assert.match(tekst(quizBlok()), /Kaartjes versturen lukte niet\. Quiz beheren/);
    await tikOp('qbWeek', w.id); los = await verstuur('quiz_stuur'); await open('settings'); staat('De kaartjes worden verstuurd.');
    await los(); assert.equal(p.beelden.length, 1); staat('Nog te doen: de films kiezen'); staatNiet('verstuurd');   // het blok loopt mee
  }
});

test('wacht er ook een bericht, dan zie je het allebei: hoe het met het versturen gaat, en dat ze schreef', async () => {
  const ook = 'Sanne schreef je Van de quiz over horrorfilms', kop = 'Sanne schreef je Vandaag Gefeliciteerd';
  await gewonnen(1); s.schrijf(w, WACHT); await ververs(); const los = await verstuur('quiz_stuur'); staat('De kaartjes worden verstuurd ' + kop); back();
  await loop(400); staat('De kaartjes worden verstuurd', ook); s.stuk = () => 'voor'; await los(); s.stuk = null; staat(MIS, ook); await tikOp('qbWeek', w.id);
  staat('Probeer het zo opnieuw. ' + kop); staatNiet('Gesprek met'); await drukOp('qb-niets'); staat(MIS, 'Gesprek met Sanne'); staatNiet('schreef je');
  // lees je op dat moment iets anders, dan blijft het gesprek waar het was
  schoon(); await gewonnen(1); await mislukt(); staat('Gesprek met Sanne'); s.schrijf(w, WACHT);
  const paneel = el('#panel'); paneel.scrollTop = 900; await ververs(); paneel.scrollTop = 0;
  staat(MIS + ' Probeer het zo opnieuw. De keuze', kop); staatNiet('Gesprek met');
});

test('kwamen andere kaartjes aan maar het antwoord niet, dan komt het overzicht daar vanzelf achter', async () => {
  const p = await gewonnen(1); await drukZeker('qbStuurBeelden'); await druk('qbAndere'); await kiesFotos(foto(2)); await mislukt('na'); back(); await loop(400);
  staat('Kaartjes Sanne Versturen lukte niet'); await L.laad(); await open('quizBeheer'); staat('Kaartjes Sanne Kaartjes verstuurd');
  assert.deepEqual(weg(p), [2, 2, 2]);
});

test('andere kaartjes sturen, en ze toch sturen als het invulkaartje nog leeg is: ook dan zie je bij het terugkomen hoe het staat', async () => {
  const p = await gewonnen(1); await drukZeker('qbStuurBeelden'); await druk('qbAndere'); await kiesFotos(foto(2)); let los = await verstuur('quiz_stuur');
  await naarWeek(); staat(...ONDERWEG); staatNiet('Sanne heeft de kaartjes'); s.stuk = () => 'voor'; await los(); staat(MIS, 'Stuur 1 kaartje');
  s.stuk = null; await druk('qbStuurBeelden'); denk(); await druk('qbStuurBeelden'); assert.deepEqual(weg(p), [2, 2, 2]);
  staat('Sanne heeft de kaartjes Verstuurd vandaag om');
  staatNiet('lukte niet', 'Stuur 1 kaartje');

  schoon(); const q = await gewonnen(0, { ingevuld_op: null }); staat('Sanne heeft gewonnen');
  await druk('qbAndere'); await kies(1); los = await verstuur('bak');
  await naarWeek(); staat(...ONDERWEG); await los(); assert.equal(q.beelden.length, 1); staat('Sanne heeft de kaartjes');
});

test('kwam er een bericht bij terwijl de week dicht was, dan staat het gesprek meteen bovenaan als je terugkomt', async () => {
  await gewonnen(1); await mislukt(); back(); await loop(400); s.schrijf(w, WACHT); await L.laadWeek(w.id); const los = houdVast(s, 'quiz_beheer_week');
  tikOp('qbWeek', w.id); await rust(); staat(MIS + ' Probeer het zo opnieuw. Sanne schreef je'); await los();
});

// ---------- nog eens proberen ----------
test('haal je na een storing alle plaatjes weg, dan begin je gewoon opnieuw', async () => {
  await gewonnen(); const eerst = inGeheugen.size; await kies(2); s.stuk = () => 'voor'; await drukZeker('qbStuurBeelden'); staat(MIS);
  await tikOp('qbBeeldWeg', 1); staat(MIS, 'Stuur 1 kaartje'); await tikOp('qbBeeldWeg', 0);
  staat('Koop de kaartjes', 'Kies schermafbeeldingen'); staatNiet('lukte niet', 'De server reageert niet'); assert.equal(inGeheugen.size, eerst);
});

test('vervang je na een storing het plaatje, dan gaat het nieuwe mee, ook als je het oude weghaalt terwijl het nog opengaat', async () => {
  let p = await gewonnen(1); await mislukt(); let klaar = await kiesTraag(2); await tikOp('qbBeeldWeg', 0); staat('Bezig…'); await klaar(); staat('Stuur 1 kaartje');
  staatNiet('Bezig…'); await drukZeker('qbStuurBeelden'); assert.deepEqual([p.beelden.length, ...weg(p)], [1, 1, 1, 2]);
  // stuurde je intussen op een ander toestel, dan vervalt het, en ook dan blijft er geen 'Bezig…' staan
  schoon(); p = await gewonnen(1); await drukZeker('qbStuurBeelden'); await druk('qbAndere'); await kies(1); await mislukt(); klaar = await kiesTraag(2);
  await anderToestel(p); await ververs(); await rust(200); staat('Bezig…'); await klaar(); staat('Sanne heeft de kaartjes', 'Kies schermafbeeldingen');
  staatNiet('Bezig…', FOUT, 'Stuur 1 kaartje');
});

test('wat niet aankwam blijft staan: ook als je dichtdoet terwijl er nog een foto opengaat, en als ze pas daarna haar kaartje invult', async () => {
  const p = await gewonnen(0, { ingevuld_op: null }), eerst = inGeheugen.size; await druk('qbAndere'); await kies(2);
  s.stuk = () => 'voor'; await drukZeker('qbStuurBeelden'); s.stuk = null; let klaar; fotos.wacht = new Promise(r => { klaar = r });
  await kiesFotos(foto(3)); closeSheet(); await loop(400); klaar(); fotos.wacht = null; await rust(200); await naarWeek(); staat(MIS, 'Stuur 3 kaartjes');
  s.vulIn(w); await ververs(); staat(MIS, 'Stuur 3 kaartjes'); await drukZeker('qbStuurBeelden'); assert.deepEqual(weg(p), [1, 1, 3]);
  assert.equal(inGeheugen.size, eerst + 3, 'alleen nog de drie onder Verstuurd');
});

test('probeer je het pas na een dag opnieuw, dan lukt dat ook: de server ruimde de plaatjes intussen op', async () => {
  const p = await gewonnen(2); await mislukt(); back(); await loop(400); klokOp('2027-01-22', '14:00'); for (const pad in s.bak) delete s.bak[pad];
  await ververs(); await tikOp('qbWeek', w.id); staat(...NIET); await drukZeker('qbStuurBeelden'); staat('Sanne heeft de kaartjes');
  assert.deepEqual([...weg(p), p.beelden], [1, 1, 2, Object.keys(s.bak)]);
});

test('kwamen ze wel aan maar het antwoord niet, dan gaan ze geen tweede keer', async () => {
  for (const eerst of [ververs, () => druk('qbStuurBeelden')]) {
    schoon(); const p = await gewonnen(2); s.stuk = naam => (naam === 'quiz_stuur' ? 'na' : null); await drukZeker('qbStuurBeelden');
    staat(MIS); s.stuk = null; s.schrijf(w, 'Dank je wel!'); await eerst();   // zij heeft ze al, dus het laatste bericht is van haar
    assert.deepEqual(weg(p), [1, 1, 2]); staat('Sanne schreef je', 'Dank je wel!'); staatNiet('lukte niet', 'De server reageert niet');
    await drukOp('qb-niets'); staat('Sanne heeft de kaartjes'); await druk('qbAndere'); staat('Kies schermafbeeldingen'); staatNiet('Stuur 2 kaartjes');
  }
});

test('kwamen ze aan maar het antwoord niet, en koos je intussen iets anders, dan blijft dat staan om nog te sturen', async () => {
  const extra = () => kiesTraag(3), meer = () => kiesFotos(foto(3)), minder = () => tikOp('qbBeeldWeg', 0);
  for (const [anders, n] of [[meer, 'Stuur 3 kaartjes'], [minder, 'Stuur 1 kaartje'], [extra, 'Stuur 3 kaartjes']]) {
    schoon(); const p = await gewonnen(2); await mislukt('na'); const klaar = await anders(); await ververs(); await klaar?.();
    assert.equal(p.beelden.length, 2); staat('Sanne heeft de kaartjes', 'Nieuwe kaartjes komen in de plaats van de vorige.', n);
    staatNiet('lukte niet', 'reageert niet');
    await drukZeker('qbStuurBeelden'); assert.equal(p.beelden.length, +n.match(/\d/)); staat('Sanne heeft de kaartjes'); staatNiet(n, 'Kies schermafbeeldingen');
  }
  // was de week al dicht, dan is het zoals met elke keuze die je niet stuurde: die gaat weg
  schoon(); await gewonnen(); const eerst = inGeheugen.size; await kies(2); await mislukt('na'); await meer(); back(); await loop(400); await L.laad();
  assert.equal(inGeheugen.size, eerst); await tikOp('qbWeek', w.id); staat('Sanne heeft de kaartjes'); staatNiet('kaartjes komen in de plaats', 'lukte niet');
});

test('een nieuwe poging stuurt niet nog eens wat al aankwam, ook niet als je de week meteen dichtdoet', async () => {
  const p = await gewonnen(2); await mislukt('na'); s.schrijf(w, 'Dank je wel!'); const los = houdVast(s, 'quiz_beheer_week'); await druk('qbStuurBeelden');
  back(); await loop(400); await los(); assert.deepEqual(weg(p), [1, 1, 2]); staat('Sanne schreef je'); staatNiet('lukte niet');
});

test('kan de app vlak ervoor niet kijken of er nog iets bij kwam, dan gaat er niets weg', async () => {
  const p = await gewonnen(1); s.stuk = naam => (naam === 'quiz_beheer_week' ? 'voor' : null); await drukZeker('qbStuurBeelden');
  assert.deepEqual(weg(p), [0, 0, 1]); staat(MIS, 'De server reageert niet.');
});

// ---------- er verandert iets op een ander toestel ----------
test('stuurde je ze intussen op een ander toestel, of log je uit, dan gaat hier weg wat niet aankwam', async () => {
  for (const wat of ['ander toestel', 'uitloggen']) {
    schoon(); const p = await gewonnen(0), eerst = inGeheugen.size; await kies(1); s.stuk = () => 'voor';
    await drukZeker('qbStuurBeelden'); s.stuk = null; staat(MIS);
    if (wat === 'uitloggen') vergeetKeuze();
    else { await anderToestel(p); await ververs(); staat('Sanne heeft de kaartjes'); staatNiet('Stuur 1 kaartje') }
    assert.equal(inGeheugen.size, eerst, wat);
  }
});

test('twee weken door elkaar: wat je in de andere week koos, gaat gewoon weg als je alles dichtdoet', async () => {
  const p = await gewonnen(), eerst = inGeheugen.size, w2 = s.week('2027-01-11', { films: [101, 102, 103, 104, 105], vragen: vijftien(), genre: 'animatie' });
  s.erbij(w2, ['Bo', 'Kim', 'Tim', 'Ali', 'Lot'].map((naam, i) => [naam.toLowerCase(), naam, .9 - i / 10])); await L.laad(); s.vulIn(w2);
  await kies(1); await mislukt();
  await open('quizBeheer'); await tikOp('qbWeek', w2.id); await kies(2); staat('Dan wil Bo naar de film.', 'Stuur 2 kaartjes'); back(); await loop(400);
  await tikOp('qbWeek', w.id); staat(MIS, 'Stuur 1 kaartje'); await drukZeker('qbStuurBeelden'); assert.equal(p.beelden.length, 1);
  closeSheet(); assert.equal(inGeheugen.size, eerst + 1, 'alleen nog wat er onder Verstuurd staat');
  // en gaan de kaartjes van de ene week naar iemand anders, dan blijft staan wat je voor de andere week koos
  schoon(); await gewonnen(0, { ingevuld_op: null }); const oud = s.week('2027-01-11', { films: [101, 102, 103, 104, 105], vragen: vijftien() });
  s.erbij(oud, ['Bo', 'Kim', 'Tim', 'Ali', 'Lot'].map((naam, i) => [naam.toLowerCase(), naam, .9 - i / 10])); await L.laad(); s.vulIn(oud); await L.laadWeek(oud.id);
  await open('quizBeheer'); await tikOp('qbWeek', oud.id); await kies(2); w.deelnemers[0].reden = 'Twee accounts.'; await s.rpc('quiz_doorgeven', { quiz: w.id });
  await L.laadWeek(w.id); await ververs(); assert.equal(s.huidige(w).wie, 'kim'); staat('Stuur 2 kaartjes'); closeSheet();
});

test('zijn de kaartjes intussen voor een ander, of mag ze opnieuw kiezen, dan gaat er niets mee van wat niet aankwam', async () => {
  const poging = async () => {
    await gewonnen(); const n = inGeheugen.size; await kies(1); s.stuk = () => 'voor'; await drukZeker('qbStuurBeelden'); s.stuk = null; return n;
  };
  let eerst = await poging(); w.deelnemers[0].reden = 'Twee accounts.'; await ververs();
  staatNiet('lukte niet', 'Stuur 1 kaartje'); staat('Geef de kaartjes aan Kim');
  assert.equal(inGeheugen.size, eerst); await drukZeker('qbGeefDoor'); s.vulIn(w); await ververs(); staat('Koop de kaartjes', 'Kies schermafbeeldingen');
  schoon(); eerst = await poging(); staat(MIS); await drukZeker('qbHeropen'); staat('Sanne heeft gewonnen'); staatNiet('lukte niet');
  assert.equal(inGeheugen.size, eerst);
});

test('gaan de kaartjes naar de volgende, dan krijgt die nooit de plaatjes die je voor de vorige koos', async () => {
  const samen = async () => { await kies(1); await druk('qbStuurBeelden'); denk(); s.schrijf(w, 'Ik kan toch niet.'); await druk('qbStuurBeelden') };
  const door = async (kiezen, zelf) => {   // zelf: Laurens geeft ze hier door. Anders deed hij dat op een ander toestel
    schoon(); await gewonnen(0, { ingevuld_op: null }); const eerst = inGeheugen.size; await druk('qbAndere'); const klaar = await kiezen();
    w.deelnemers[0].reden = 'Op verzoek.'; if (!zelf) await s.rpc('quiz_doorgeven', { quiz: w.id }); await ververs(); await klaar?.();
    if (zelf) await drukZeker('qbGeefDoor'); if (kiezen === samen) await drukOp('qb-niets');   // op wat Sanne schreef
    staat('Kim heeft gewonnen'); assert.equal(inGeheugen.size, eerst, 'niet meer in het geheugen');
    staatNiet('Kies schermafbeeldingen', 'Stuur 1 kaartje', 'Bezig…');   // dat deel staat voor Kim weer dicht
    s.vulIn(w); await ververs(); staat('Koop de kaartjes', 'Dan wil Kim naar de film.', 'Kies schermafbeeldingen'); staatNiet('Stuur 1 kaartje');
  };
  for (const kiezen of [() => kies(1), () => kiesTraag(1), samen]) for (const zelf of [false, true]) await door(kiezen, zelf);
});

test('zolang andere kaartjes gaan, blijft dat deel open: daar staat hoe het gaat, en of er een bericht tussen kwam', async () => {
  const dicht = () => /<button class="qbmeer" data-act="qbAndere" aria-disabled="true" aria-expanded="true">/.test(beeld());
  const p = await gewonnen(1); await drukZeker('qbStuurBeelden'); await druk('qbAndere'); await kiesFotos(foto(2)); assert.ok(!dicht());
  const los = await verstuur('bak'); assert.ok(dicht()); await druk('qbAndere'); staat('Andere kaartjes sturen', ...ONDERWEG); s.schrijf(w, WACHT); await los();
  staat('Tik nogmaals om te sturen', `Dit is nog niet verstuurd. Sanne schreef nog: ‘${WACHT}’`); assert.equal(weg(p)[0], 1); assert.ok(!dicht());
  await druk('qbAndere'); staatNiet('Stuur 1 kaartje'); await druk('qbAndere'); await drukZeker('qbStuurBeelden'); assert.equal(weg(p)[0], 2);
});

test('koos je toch kaartjes terwijl ze ook naar de volgende kunnen, dan valt alleen Stuur op', async () => {
  const blauw = () => [...beeld().matchAll(/class="btn pri"[^>]*>([^<]*)/g)].map(m => m[1]);
  await gewonnen(0, { ingevuld_op: null }); klokOp('2027-01-29', '09:00'); await ververs(); await naarWeek(); assert.deepEqual(blauw(), ['Geef de kaartjes aan Kim']);
  await druk('qbAndere'); assert.deepEqual(blauw(), ['Geef de kaartjes aan Kim']); await kies(1); assert.deepEqual(blauw(), ['Stuur 1 kaartje']);
  await druk('qbAndere'); assert.deepEqual(blauw(), ['Geef de kaartjes aan Kim'], 'weer dichtgeklapt');
  await druk('qbAndere'); w.deelnemers[0].reden = 'Twee accounts.'; await ververs(); assert.deepEqual(blauw(), ['Geef de kaartjes aan Kim'], 'Sanne krijgt ze niet meer');
});

test('sluit je de winnaar uit terwijl de kaartjes gaan, dan krijgt die ze niet, en dat lees je', async () => {
  for (const wacht of ['bak', 'quiz_beheer_week', 'quiz_stuur']) for (const terug of [null, back, closeSheet]) {
    schoon(); const p = await gewonnen(1), eerst = inGeheugen.size, los = await verstuur(wacht), wat = `${wacht} ${terug?.name}`; terug?.(); if (terug) await loop(400);
    zonderMelding(); w.deelnemers[0].reden = 'Twee accounts.'; await los(); assert.deepEqual(weg(p), [0, 0, 1], wat);
    assert.match(melding(), /De kaartjes zijn niet verstuurd\./, wat); await naarWeek(); staat('Geef de kaartjes aan Kim'); staatNiet('lukte niet', 'Bezig…', 'Stuur 1 kaartje');
    assert.equal(inGeheugen.size, eerst - 1, wat); await drukZeker('qbGeefDoor'); assert.equal(s.huidige(w).wie, 'kim', wat);
  }
  // schreef ze op dat moment ook nog iets, dan valt er toch niets meer te vragen
  schoon(); const q = await gewonnen(1), los = await verstuur('bak'); w.deelnemers[0].reden = 'Twee accounts.'; s.schrijf(w, WACHT); zonderMelding(); await los();
  assert.equal(q.gestuurd_op, null); assert.match(melding(), /De kaartjes zijn niet verstuurd\./); staat('Sanne schreef je', WACHT); staatNiet('nog niet verstuurd');
  // had ze ze al, dan mogen er nog wel andere voor in de plaats komen: misschien klopte er iets niet
  schoon(); const p = await gewonnen(1); await drukZeker('qbStuurBeelden'); w.deelnemers[0].reden = 'Twee accounts.'; await ververs();
  await druk('qbAndere'); await kiesFotos(foto(2)); await druk('qbStuurBeelden'); denk(); s.schrijf(w, WACHT); await druk('qbStuurBeelden');
  staat(`Dit is nog niet verstuurd. Sanne schreef nog: ‘${WACHT}’`); denk(); await druk('qbStuurBeelden'); assert.deepEqual(weg(p), [2, 2, 2]); staatNiet('lukte niet');
});

test('verandert er iets op een ander toestel terwijl ze gaan: ze gaan gewoon door, behalve als ze voor een ander zijn', async () => {
  const p = await gewonnen(2); let los = await verstuur('bak'); p.ingevuld_op = null; await ververs(); staat(ONDERWEG[0]);
  closeSheet(); await loop(400); await naarWeek(); staat(ONDERWEG[0]); await los(); assert.deepEqual(weg(p), [1, 1, 2]); staat('Sanne heeft de kaartjes');
  for (const wacht of [null, 'bak', 'quiz_stuur']) {   // null: het was al mislukt
    schoon(); const sanne = await gewonnen(1); los = null; if (wacht) los = await verstuur(wacht); else await mislukt();
    w.deelnemers[0].reden = 'Twee accounts.'; await s.rpc('quiz_doorgeven', { quiz: w.id }); s.vulIn(w); await ververs(); const kim = s.huidige(w);
    for (const klaar of [false, true]) {
      if (klaar) { zonderMelding(); await los?.(); assert.equal(/niet verstuurd/.test(melding()), !!los, 'nu staat er een ander scherm: een melding zegt het') }
      staat('Koop de kaartjes', 'Dan wil Kim naar de film.'); staatNiet('Kaartjes versturen lukte niet', 'Dat kan nu niet meer', 'Bezig…', 'Stuur 1 kaartje');
    }
    staat('Kies schermafbeeldingen'); assert.deepEqual([sanne.beelden, kim.beelden, s.mails.filter(m => m[0] === 'kaartjes')], [[], [], []], wacht);
  }
  // schreef Sanne op dat moment ook nog iets, dan lees je dat, maar de vraag of haar kaartjes toch weg mogen is voorbij
  schoon(); const sanne = await gewonnen(1); los = await verstuur('bak'); s.schrijf(w, WACHT); w.deelnemers[0].reden = 'Twee accounts.';
  await s.rpc('quiz_doorgeven', { quiz: w.id }); zonderMelding(); await los(); assert.match(melding(), /De kaartjes zijn niet verstuurd\./);
  assert.deepEqual([sanne.beelden, s.huidige(w).beelden], [[], []]); staat('Sanne schreef je', WACHT); staatNiet('nog niet verstuurd', 'Stuur 1 kaartje', 'Tik nogmaals');
});
