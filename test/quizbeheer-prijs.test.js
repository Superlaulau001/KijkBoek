// Het quizbeheer, vervolg: alles rond de kaartjes van de winnaar. Tegen een nagebootste server.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  L, ams, back, beeld, begin, closeSheet, denk, dispatch, druk, drukOp, drukZeker, el, foto, fotos, houdVast, inGeheugen, kiesFotos, klokOp, loop, melding,
  open, openWeek, rust, schoon, staat, staatNiet, tekst, tikOp, topS, typ, vijftien, zonderMelding
} from './hulp/quizbeheerscherm.js';

const { maatVan, MAX_PUNTEN } = await import('../src/features/quizbeheer/kaartje.js'), { ververs } = await import('../src/features/quizbeheer/doen.js');
const { stapel } = await import('../src/core/sheets.js'), { handle } = await import('../src/core/actions.js');
let s, w; const zet = async (...a) => { ({ s, w } = await begin(...a)); await L.laadWeek(w.id) };
beforeEach(schoon);

// ---------- de prijs ----------
/** Na de uitslag: Sanne won. */
async function gewonnen(o) {
  await zet('2027-01-21', '12:01', { speel: true }); if (o) { s.vulIn(w, o); await L.laadWeek(w.id) } await openWeek(w); return s.huidige(w);
}

test('wat de winnaar koos, om over te nemen: één regel, of alles tegelijk', async () => {
  const klembord = []; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async x => { klembord.push(x) } }, configurable: true });
  await gewonnen({ film2_id: 102 }); staat('Koop de kaartjes', 'Vóór zaterdag 30 januari. Dan wil Sanne naar de film.');
  staat('Als dat niet lukt De goudvis zwijgt', 'Tuschinski Amsterdam', '’s Avonds');
  await tikOp('qbKopie', 'bioscoop'); await druk('qbKopieAlles'); assert.equal(klembord[0], 'Tuschinski Amsterdam');
  assert.equal(klembord[1], 'Film: Maanpost\nAls dat niet lukt: De goudvis zwijgt\nBioscoop: Tuschinski Amsterdam\nDag: Zaterdag 30 januari\nWanneer: ’s Avonds');
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('mag niet') } }, configurable: true });
  await tikOp('qbKopie', 'dag'); assert.match(melding(), /Kopiëren lukt hier niet/);
});

test('kaartjes sturen: twee keer tikken, en na een storing gaat geen plaatje dubbel', async () => {
  const p = await gewonnen({}); await kiesFotos(foto(1), foto(2)); staat('Stuur 2 kaartjes'); let keer = 0;
  s.stuk = naam => (naam === 'bak' && ++keer === 2 ? 'na' : null);
  await druk('qbStuurBeelden'); staat('Tik nogmaals om te sturen', 'Sanne krijgt ze meteen in het gesprek, en een mail.'); denk(); await druk('qbStuurBeelden');
  assert.equal(p.gestuurd_op, null); staatNiet('krijgt ze meteen in het gesprek');
  assert.match(tekst(), /Tik nogmaals om te sturen De server reageert niet\. Probeer het zo opnieuw\. Kies er nog een/, 'de fout staat bij de knop');
  s.stuk = null; await druk('qbStuurBeelden'); assert.equal(Object.keys(s.bak).length, 2, 'het tweede stond er al');
  assert.equal(s.log.filter(x => x.startsWith('bak/')).length, 3, 'het eerste hoefde niet nog een keer');
  assert.deepEqual(p.beelden, Object.keys(s.bak)); assert.deepEqual(s.mails.filter(m => m[0] === 'kaartjes'), [['kaartjes', 'sanne']]);
  staat('Sanne heeft de kaartjes', 'Verstuurd'); assert.equal(topS().beelden.length, 0);
  // een foto weet waar hij gemaakt is. Daarom gaat er een nieuwe tekening heen, en nooit het bestand zelf
  for (const { body } of Object.values(s.bak)) assert.equal(await body.text(), 'opnieuw getekend');
});

test('het venster dicht terwijl de kaartjes gaan: ze komen toch aan, en een melding zegt hoe het afliep', async () => {
  for (const wacht of ['bak', 'quiz_stuur']) {
    schoon(); const p = await gewonnen({}); await kiesFotos(foto(1), foto(2)); await druk('qbStuurBeelden'); denk(); zonderMelding();
    const los = houdVast(s, wacht); await druk('qbStuurBeelden'); staat('Bezig…'); closeSheet(); await los();
    assert.deepEqual([p.beelden.length, s.mails.filter(m => m[0] === 'kaartjes').length], [2, 1], wacht); assert.match(melding(), /De kaartjes zijn verstuurd/);
  }
  schoon(); const p = await gewonnen({}); await kiesFotos(foto(1)); await druk('qbStuurBeelden'); denk(); const los = houdVast(s, 'bak');
  await druk('qbStuurBeelden');
  closeSheet(); s.stuk = () => 'voor'; await los(); assert.equal(p.gestuurd_op, null); assert.match(melding(), /De kaartjes zijn niet verstuurd\./);
});

test('zolang er nog een plaatje wordt klaargemaakt, kun je niets versturen of weghalen', async () => {
  const p = await gewonnen({}); let klaar; fotos.wacht = new Promise(r => { klaar = r }); await kiesFotos(foto(1)); await kiesFotos(foto(9)); klaar();
  await rust(200);
  assert.equal(topS().beelden.length, 1, 'een keuze tegelijk'); fotos.wacht = new Promise(r => { klaar = r });
  await kiesFotos(foto(2), foto(3), foto(4), foto(5));
  staat('Bezig…'); staatNiet('Stuur 1 kaartje'); dispatch('qbStuurBeelden'); denk(); dispatch('qbStuurBeelden'); await rust(200);
  assert.equal(p.gestuurd_op, null);
  klaar(); fotos.wacht = null; await rust(200); staat('Stuur 4 kaartjes'); assert.match(melding(), /Er passen er 4 in één bericht/);
  await tikOp('qbBeeldWeg', 0); await drukZeker('qbStuurBeelden'); await rust(200); assert.equal(p.beelden.length, 3);
});

test('gekozen plaatjes blijven niet in het geheugen als je ze niet stuurt', async () => {
  await gewonnen({}); const zijn = () => inGeheugen.size, eerst = zijn(); await kiesFotos(foto(1), foto(2)); assert.equal(zijn() - eerst, 2);
  await tikOp('qbBeeldWeg', 1); assert.equal(zijn() - eerst, 1, 'het kruisje');
  await openWeek(w); await kiesFotos(foto(3)); assert.equal(zijn() - eerst, 1, 'een nieuw venster: de vorige keuze is weg');
  closeSheet(); assert.equal(zijn() - eerst, 0, 'alles dicht'); await loop(400);
  await openWeek(w); let klaar; fotos.wacht = new Promise(r => { klaar = r }); await kiesFotos(foto(4)); closeSheet(); klaar(); fotos.wacht = null;
  await rust(200);
  assert.equal(zijn() - eerst, 0, 'dicht terwijl het plaatje nog openging');
});

test('verstuurde kaartjes: het vak staat er meteen, en komt het plaatje niet binnen, dan kun je het opnieuw proberen', async () => {
  const p = await gewonnen({}); await kiesFotos(foto(1)); await drukZeker('qbStuurBeelden'); const { download } = s.client.storage.from(), wacht = [];
  p.beelden = [p.id + '/ander.png']; s.bak[p.beelden[0]] = { bytes: 1 }; let mis = true;
  s.client.storage.from = () => ({ download: pad => new Promise(r => { wacht.push(() => r(mis ? { data: null, error: { message: 'weg' } } : download(pad))) }) });
  await openWeek(w); staat('Verstuurd Laden…'); wacht.shift()(); await rust(200); staatNiet('Laden…'); staat('Dat lukte niet. Probeer het opnieuw. Opnieuw');
  mis = false;
  await druk('qbPlaatjes'); staat('Verstuurd Laden…'); wacht.shift()(); await rust(200); assert.match(beeld(), /<img src="blob:/);
  staatNiet('Laden…', 'Opnieuw');
});

test('praten met de winnaar: wat je typte blijft staan als het niet aankomt', async () => {
  const p = await gewonnen({}); s.schrijf(w, 'Kan het ook een dag later?'); await L.laad(); await openWeek(w);
  staat('Sanne schreef je', 'Kan het ook een dag later?');
  const typBericht = value => typ('input', { dataset: { qbAntwoord: p.id }, value, nextElementSibling: null }); await typBericht('   ');
  await tikOp('qbStuur', p.id); assert.equal(s.keren('quiz_stuur'), 0, 'niets te sturen');
  const schrijft = () => L.stand().tekst[p.id];
  await typBericht('Dat kan!'); s.stuk = () => 'voor'; await tikOp('qbStuur', p.id); staat('De server reageert niet.');
  assert.match(beeld(), />Dat kan!<\/textarea>/);
  await openWeek(w); assert.match(beeld(), />Dat kan!<\/textarea>/, 'ook na een ander scherm');
  s.stuk = null; await tikOp('qbStuur', p.id); assert.equal(p.berichten.at(-1).tekst, 'Dat kan!'); assert.equal(schrijft(), '');
  staat('Koop de kaartjes');
  await typBericht('Welke dag?'); const onderweg = tikOp('qbStuur', p.id); typBericht('Welke dag? Zaterdag?'); await onderweg;
  assert.equal(p.berichten.at(-1).tekst, 'Welke dag?'); assert.equal(schrijft(), 'Zaterdag?', 'wat je er intussen achter typte blijft staan');
  // Enter verstuurt, en Shift+Enter is een nieuwe regel, zoals in Chat
  const toets = async (key, meer) => {
    let weg = false; await typ('keydown', { dataset: { qbAntwoord: p.id } }, { key, preventDefault() { weg = true }, ...meer }); return weg;
  };
  assert.deepEqual([await toets('Enter', { shiftKey: true }), await toets('Enter', { isComposing: true }), await toets('a')], [false, false, false]);
  assert.equal(p.berichten.at(-1).tekst, 'Welke dag?'); assert.equal(await toets('Enter'), true);
  assert.equal(p.berichten.at(-1).tekst, 'Zaterdag?');
});

/** Staan deze stukken in deze volgorde op het scherm? */
function volgorde(...stukken) {
  let van = 0; for (const z of stukken) { const i = tekst().indexOf(z, van); assert.ok(i >= 0, `'${z}' staat er niet, of niet op zijn plek: ${tekst().slice(0, 900)}`); van = i }
}
/** De grote blauwe knoppen die er staan. */
const hoofdknoppen = () => [...beeld().matchAll(/class="btn pri"[^>]*>([^<]*)/g)].map(m => m[1]);

test('schreef de winnaar, dan staat zijn bericht direct onder de kop, en valt er geen andere knop op', async () => {
  const p = await gewonnen({}); s.schrijf(w, 'Kan het ook een dag later?'); await L.laad(); await openWeek(w);
  volgorde('Sanne schreef je', 'Kan het ook een dag later?', 'Niets te antwoorden', 'Laat opnieuw invullen', 'De keuze', 'Kaartjes sturen');
  assert.deepEqual(hoofdknoppen(), []); assert.equal(beeld().match(/class="ginvoer"/g).length, 1, 'het gesprek staat er één keer');
  staatNiet('Gesprek met Sanne');
  await typ('input', { dataset: { qbAntwoord: p.id }, value: 'Dat kan!', nextElementSibling: null }); await tikOp('qbStuur', p.id);
  volgorde('Koop de kaartjes', 'Gesprek met Sanne', 'Dat kan!', 'De keuze', 'Kies schermafbeeldingen');   // je antwoord springt niet weg
  staatNiet('Niets te antwoorden'); await openWeek(w);
  volgorde('Koop de kaartjes', 'De keuze', 'Kies schermafbeeldingen', 'Gesprek met Sanne', 'Laat opnieuw invullen');
});

test('komt er een bericht binnen terwijl je leest, dan springt het gesprek niet weg; sta je bovenaan, dan komt het daar', async () => {
  const lezend = ['De keuze', 'Kaartjes sturen', 'Gesprek met Sanne', 'Nog iets!', 'Niets te antwoorden'], bovenaan = ['Nog iets!', 'Niets te antwoorden', 'De keuze'];
  for (const [scrollTop, ...rij] of [[900, ...lezend], [0, ...bovenaan]]) {
    schoon(); await gewonnen({}); volgorde('Koop de kaartjes', 'De keuze', 'Gesprek met Sanne'); const paneel = el('#panel'); s.schrijf(w, 'Nog iets!');
    paneel.scrollTop = scrollTop; await ververs(); volgorde('Sanne schreef je', ...rij); assert.deepEqual(hoofdknoppen(), []);
    await drukOp('qb-niets'); volgorde('Koop de kaartjes', ...rij.filter(x => !x.startsWith('Niets'))); paneel.scrollTop = 0;
  }
});

test('ook iemand die de kaartjes al kwijt is kan schrijven: dan staat er zijn naam, en is zijn gesprek open', async () => {
  await gewonnen(); klokOp('2027-01-29', '09:00'); await L.laad(); await openWeek(w); s.schrijf(w, 'Sorry, ik was op vakantie!'); await L.laadWeek(w.id);
  await openWeek(w);
  volgorde('Sanne schreef je', 'Sorry, ik was op vakantie!', 'Geef meer tijd', 'Geef de kaartjes aan Kim'); assert.deepEqual(hoofdknoppen(), [], 'eerst lezen');
  await druk('qbGeefDoor'); staat('Sanne schreef nog: ‘Sorry, ik was op vakantie!’ Kim staat op plek 2 en krijgt meteen bericht.');
  await drukZeker('qbGeefDoor'); s.schrijf(w, 'Kan het nog?', w.prijzen[1]); await L.laad(); await openWeek(w);
  volgorde('Sanne schreef je', 'Kan het nog?', 'Niets te antwoorden', 'Gesprek met Kim'); staatNiet('Kim schreef je', 'Eerder: Sanne', 'Geef meer tijd');
  await open('quizBeheer'); staat('Sanne schreef je Van de quiz over horrorfilms.'); await openWeek(w); await drukOp('qb-niets');
  volgorde('Kim krijgt de kaartjes', 'Gesprek met Sanne', 'Gesprek met Kim'); await openWeek(w);
  volgorde('Kim krijgt de kaartjes', 'Gesprek met Kim', 'Eerder: Sanne');
});

test('gaat de winnaar van vorige week voor, dan staat het bericht van deze week er als regel onder', async () => {
  await gewonnen({}); const eerder = s.week('2027-01-11', { genre: 'western', besloten: true, vragen: vijftien() });
  s.erbij(eerder, [['pim', 'Pim', .9], ['noor', 'Noor', .8]]); s.bij(eerder); s.vulIn(eerder, { dag: '2027-01-22' }); await L.laad(); await open('quizBeheer');
  volgorde('Koop de kaartjes', 'Van de quiz over westerns', 'Deze week', 'Kaartjes Sanne Kaartjes kopen');
  assert.equal(tekst().match(/Koop de kaartjes/g).length, 1, 'die van deze week staan bij de week');
  s.schrijf(w, 'Kan het ook een dag later?'); await L.laad(); await open('quizBeheer');
  volgorde('Koop de kaartjes', 'Van de quiz over westerns. Vóór morgen. Dan wil Pim naar de film.', 'Sanne schreef je', 'Van de quiz over horrorfilms', 'Deze week');
});

test('gaan de kaartjes van vorige week voor, dan staat er ook dat je de quiz van gisteren kunt nakijken', async () => {
  await zet('2027-01-20', '21:00', { speel: true }); await open('quizBeheer'); const kop = /Kijk de quiz na/g;
  assert.equal(tekst().match(kop).length, 1); assert.match(beeld(), new RegExp(`data-qb-week="${w.id}">Nakijken<`), 'bovenaan, met een knop');
  const eerder = s.week('2027-01-11', { genre: 'western', besloten: true, vragen: vijftien() });
  s.erbij(eerder, [['pim', 'Pim', .9], ['noor', 'Noor', .8]]); s.bij(eerder); s.vulIn(eerder, { dag: '2027-01-21' }); await L.laad(); await open('quizBeheer');
  volgorde('Koop de kaartjes', 'Van de quiz over westerns. Vóór morgen. Dan wil Pim naar de film.', 'Kijk de quiz na', 'Van de quiz over horrorfilms', 'Deze week');
  assert.equal(tekst().match(kop).length, 1);
});

test('op een bedankje hoeft niets terug: dat onthoudt dit toestel, tot er weer iets nieuws staat', async () => {
  const p = await gewonnen({ gestuurd_op: ams('2027-01-21', '12:01') }); s.schrijf(w, 'Dank je wel!'); await L.laad(); await openWeek(w);
  staat('Sanne schreef je');
  s.log.length = 0; await drukOp('qb-niets'); staat('Sanne heeft de kaartjes', 'Dank je wel!'); staatNiet('Niets te antwoorden');
  assert.deepEqual(s.log, [], 'daar weet de server niets van');
  L.vergeetBeheer(); await L.laad(); await open('quizBeheer'); staatNiet('schreef je'); s.schrijf(w, 'Hoe laat begint de film?'); await L.laad();
  await open('quizBeheer');
  staat('Sanne schreef je'); assert.equal(p.berichten.length, 3);
});

test('een film die de winnaar stuurt, staat er met zijn titel', async () => {
  await gewonnen({}); s.schrijf(w, 'Mag het ook deze zijn?', undefined, 103); s.schrijf(w, null, undefined, 104); await L.laad(); await openWeek(w);
  volgorde('Kelder zeven', 'Mag het ook deze zijn?', 'Nachtbus 88'); assert.match(beeld(), /data-open="103" aria-label="Kelder zeven, naar de film"/);
  assert.equal(beeld().match(/class="gbub"/g).length, 2, 'bij alleen een film hoort geen leeg wolkje');
});

test('een lang gesprek begint met de laatste berichten, en de rest is één tik ver', async () => {
  const p = await gewonnen({}); for (let i = 1; i <= 5; i++) s.schrijf(w, `Bericht ${i}.`); await openWeek(w); staat('Gefeliciteerd', 'Bericht 5.');
  staatNiet('Toon eerdere berichten');
  s.schrijf(w, 'Bericht 6.'); await openWeek(w); volgorde('Toon eerdere berichten', 'Bericht 3.', 'Bericht 6.'); staatNiet('Bericht 2.', 'Gefeliciteerd');
  await tikOp('qbHelemaal', p.id); volgorde('Gefeliciteerd', 'Bericht 1.', 'Bericht 6.'); staatNiet('Toon eerdere berichten');
});

test('het invulkaartje opnieuw openzetten, en de kaartjes doorgeven als de winnaar niets laat horen', async () => {
  let p = await gewonnen({}); await druk('qbHeropen'); staat('Sanne kan dan tot donderdag 28 januari 23.59 alles opnieuw kiezen, en krijgt een mail.');
  denk(); await druk('qbHeropen'); assert.equal(p.ingevuld_op, null); staat('Sanne heeft gewonnen'); staatNiet('Geef de kaartjes aan');
  klokOp('2027-01-29', '09:00'); await L.laad(); await openWeek(w); staat('De kaartjes kunnen naar de volgende', 'Sanne reageerde niet op tijd.');
  await druk('qbGeefDoor'); staat('Kim staat op plek 2 en krijgt meteen bericht.'); denk(); await druk('qbGeefDoor');
  p = s.huidige(w); assert.equal(p.wie, 'kim'); staat('Kim krijgt de kaartjes', 'Eerder: Sanne'); await tikOp('qbEerder', w.prijzen[1].id);
  staat('Het invulkaartje is niet op tijd ingevuld.');
});

test('gaf je de kaartjes al door, en heeft die tweede winnaar geen account meer, dan kan de eerste ze niet meer krijgen: dan staat er ook geen knop voor', async () => {
  await gewonnen(); klokOp('2027-01-29', '09:00'); await L.laad(); await openWeek(w); staat('Geef de kaartjes aan Kim', 'Geef meer tijd', 'Toch kaartjes sturen'); await drukZeker('qbGeefDoor');
  s.accountWeg(w, 'kim'); await L.laad(); await openWeek(w);
  staat('Geef de kaartjes aan', 'Gesprek met Sanne'); staatNiet('Geef meer tijd', 'Laat opnieuw invullen', 'Toch kaartjes sturen');
  await drukZeker('qbGeefDoor'); assert.ok(!['sanne', 'kim'].includes(s.huidige(w).wie), 'doorgeven kan nog gewoon');
});

test('de winnaar was te laat, maar mag toch nog: meer tijd geven kan ook als de termijn om is', async () => {
  const p = await gewonnen(); klokOp('2027-01-29', '09:00'); await L.laad(); await openWeek(w); staat('Geef de kaartjes aan Kim', 'Geef meer tijd');
  await druk('qbHeropen'); staat('Sanne kan het invulkaartje dan nog invullen tot maandag 23.59, en krijgt een mail.'); denk(); await druk('qbHeropen');
  assert.equal(p.tot, ams('2027-02-01', '23:59')); staat('Sanne heeft gewonnen', 'Het invulkaartje staat open tot maandag 23.59.');
  staatNiet('Geef meer tijd', 'Geef de kaartjes aan');
});

test('het account van de winnaar is weg: de kaartjes kunnen naar de volgende, behalve als ze al verstuurd zijn', async () => {
  await gewonnen(); s.accountWeg(w, 'sanne'); await L.laad(); await openWeek(w); staat('De kaartjes kunnen naar de volgende', 'De winnaar doet niet meer mee.');
  await drukZeker('qbGeefDoor'); assert.equal(s.huidige(w).wie, 'kim'); schoon();
  const p = await gewonnen({}); p.gestuurd_op = Date.now(); w.verstuurd = true; s.accountWeg(w, 'sanne'); await L.laad(); await openWeek(w);
  staat('De kaartjes zijn verstuurd', 'De winnaar heeft geen account meer.'); staatNiet('Geef de kaartjes aan');
  await open('quizBeheer'); staat('Kaartjes verstuurd');
});

test('de winnaar uitgesloten: dan alleen doorgeven, en geen kaartjes meer sturen', async () => {
  const p = await gewonnen({}), kijk = async naam => { await open('qbSpeler', { id: w.id, naam }); await druk('qbUitsluiten') };
  const gevolg = 'Daarna kunnen de kaartjes naar de volgende.';
  await kijk('sanne'); staat('Sanne krijgt dit te lezen.', gevolg); await kijk('kim'); staatNiet(gevolg);
  // verstuurde kaartjes gaan niet meer naar een ander
  p.gestuurd_op = Date.now(); await L.laadWeek(w.id); await kijk('sanne'); staatNiet(gevolg); p.gestuurd_op = null;
  await typ('input', { id: 'qb-reden', value: 'Twee accounts.' }); await druk('qbUitsluiten'); staat('Dan zijn de kaartjes weer voor Sanne.');
  assert.match(p.berichten.at(-1).tekst, /De reden: Twee accounts\./, 'zij leest het ook in het gesprek'); await openWeek(w);
  staat('Sanne doet niet meer mee.', 'Geef de kaartjes aan Kim');
  staatNiet('Kies schermafbeeldingen', 'Laat opnieuw invullen', 'Geef meer tijd', 'Toch kaartjes sturen');
  assert.equal((beeld().match(/class="btn pri"/g) || []).length, 1, 'één hoofdknop'); w.deelnemers.forEach(d => { d.reden = 'Weg.' }); await L.laadWeek(w.id);
  await openWeek(w); staat('Er is geen winnaar', 'Er is niemand meer om de kaartjes aan te geven.');
  await open('quizBeheer'); staat('Kaartjes Geen winnaar'); staatNiet('Kaartjes Sanne');
});

test('sluit je iemand uit met het toetsenbord, dan sta je daarna bij wie er nu op die plek staat', async () => {
  const paneel = el('#panel'), echt = paneel.querySelectorAll, knoppen = new Map(), kreeg = [];
  // de rijen zoals ze er op dat moment staan. Wie de focus krijgt, komt in kreeg. Hij staat 9 px onder de rand van het venster, en moet dan in beeld schuiven
  const rij = v => ({ dataset: { qbSpeler: v }, getAttribute: () => null, focus() { kreeg.push(v.split('/')[1]) }, getBoundingClientRect: () => ({ top: -9, bottom: 47, height: 56 }) });
  const rijen = () => [...beeld().matchAll(/data-qb-speler="([^"]+)"/g)].map(([, v]) => knoppen.get(v) || knoppen.set(v, rij(v)).get(v));
  const rol = paneel.scrollTo, hoog = paneel.getBoundingClientRect; let geschoven = 0;
  paneel.querySelectorAll = zoek => (zoek === '[data-qb-speler]' ? rijen() : []); paneel.getBoundingClientRect = () => ({ top: 0, bottom: 700, height: 700 }); paneel.scrollTo = () => { geschoven++ };
  const naUitsluiten = async (nr, { vinger = false, intussen = () => {} } = {}) => {
    schoon(); knoppen.clear(); const { s, w } = await begin('2027-01-20', '21:15', { speel: true }); await openWeek(w); await tikOp('qbSpelers', w.id);
    handle(rijen().at(nr)); await rust(); if (!vinger) stapel().at(-2).focus = () => kreeg.push('de oude rij');   // met je vinger is er geen focus
    await druk('qbUitsluiten'); await typ('input', { id: 'qb-reden', value: 'Twee accounts.' }); intussen(s, w); await druk('qbUitsluiten');
    kreeg.length = 0; geschoven = 0; back(); await rust(); assert.equal(geschoven, vinger ? 0 : 1, 'in beeld geschoven'); return kreeg.join();
  };
  assert.equal(await naUitsluiten(0), 'kim', 'Sanne stond bovenaan'); assert.equal(await naUitsluiten(2), 'tim', 'Bo was de derde');
  assert.equal(await naUitsluiten(-1, { intussen: (s, w) => s.accountWeg(w, 'bo') }), 'lot', 'de lijst werd korter: dan de laatste');
  assert.equal(await naUitsluiten(2, { vinger: true }), ''); Object.assign(paneel, { querySelectorAll: echt, scrollTo: rol, getBoundingClientRect: hoog });
});

test('een kaartje houdt zijn volle maat, zodat de code te scannen blijft', () => {
  assert.deepEqual(maatVan(1290, 2796), { b: 1290, h: 2796 }, 'een schermafbeelding van een iPhone Pro Max'); const groot = maatVan(8064, 6048);
  assert.ok(groot.b * groot.h <= MAX_PUNTEN && groot.b > 4500, 'een foto van 48 megapixel past niet op een canvas en wordt net zo klein als moet');
  assert.deepEqual(maatVan(1, 90_000_000), { b: 1, h: 37947331 });
});
