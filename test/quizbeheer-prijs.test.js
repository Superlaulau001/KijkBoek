// Het quizbeheer, vervolg: films kiezen, vragen plakken en bewerken, en alles rond de kaartjes van de winnaar. Tegen een nagebootste server.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  F, L, V, ams, beeld, begin, closeSheet, denk, dispatch, druk, drukZeker, el, foto, fotos, houdVast, inGeheugen, internet, kiesFotos, klokOp, loop, open, openWeek,
  rust, schoon, staat, staatNiet, tekst, tikOp, topS, typ, vijftien
} from './hulp/quizbeheerscherm.js';

const { zetProef } = await import('../src/features/quizbeheer/vragen-screen.js'), { maatVan, MAX_PUNTEN } = await import('../src/features/quizbeheer/kaartje.js');
(await import('../src/core/router.js')).registerSheet('elders', () => {});   // een ander scherm van de app
let s, w; const zet = async (...a) => { ({ s, w } = await begin(...a)); await L.laadWeek(w.id) };
beforeEach(schoon);

// ---------- films ----------
test('films: een tik erbij, een tik eraf, en de negende past niet', async () => {
  await zet('2027-01-17', '14:00', { films: [101, 102, 103, 104] }); await open('qbFilms', { id: w.id });
  const onder = () => tekst(el('#qb-filmstand').innerHTML);
  assert.match(onder(), /Nog 1 film, vóór morgen 12\.00/); await tikOp('qbFilm', 105); assert.deepEqual(w.films, [101, 102, 103, 104, 105]);
  assert.match(onder(), /Bewaard\./);
  await tikOp('qbFilm', 101); assert.deepEqual(w.films, [102, 103, 104, 105]);
  for (const id of [201, 202, 203, 204]) await tikOp('qbFilm', id); assert.equal(w.films.length, 8); await tikOp('qbFilm', 205);
  assert.equal(w.films.length, 8); assert.match(onder(), /Acht is het maximum/);
  s.stuk = () => 'voor'; await tikOp('qbFilm', 201); assert.match(onder(), /De server reageert niet/);
  assert.deepEqual(F.filmsVan(w.id).length, 7, 'je keuze blijft staan');
  s.stuk = null; dispatch('qbFilmsNog'); await rust(); assert.equal(w.films.length, 7); assert.match(onder(), /Bewaard\./);
  klokOp('2027-01-18', '13:00'); await tikOp('qbFilm', 202); assert.match(onder(), /De spelers zien dit meteen/);
});

// ---------- plakken ----------
const niveau = n => (n < 5 ? 'makkelijk' : n < 12 ? 'gemiddeld' : 'moeilijk');
const geplakt = (van, tot, { wat = 'Nieuwe vraag', goed = 'goed' } = {}) => Array.from({ length: tot - van + 1 }, (_, i) => van + i)
  .map(n => `Vraag ${n}: ${wat} ${n}?\nA: ${goed} ${n}\nB: b\nC: c\nD: d\nFilm: Maanpost\nBron: het script\nNiveau: ${niveau(n)}`).join('\n\n');
/** Plakken, en wachten tot het gelezen is. */
const plak = async t => { await open('qbPlak', { id: w.id, tekst: '' }); await typ('input', { id: 'qb-tekst', value: t }); await loop(300) };

test('plakken: eerst zien wat het geworden is, dan bewaren, en dan sta je in de lijst', async () => {
  await zet('2027-01-18', '10:00', { vragen: [] }); await plak(geplakt(1, 15));
  staat('15 vragen gelezen', 'Lees ze nog even na.', 'Nieuwe vraag 7?', 'Maanpost, gemiddeld', 'Bewaar 15 vragen');
  assert.equal(w.vragen.length, 0, 'nog niets bewaard'); await druk('qbNeemOver'); assert.equal(w.vragen.length, 15); assert.equal(w.vragen[0].film_id, 101);
  assert.equal(topS().k, 'qbVragen');
  staat('Alle 15 vragen staan klaar', '4 makkelijk, 7 gemiddeld en 4 moeilijk.');
});

test('plakken zegt per vraag precies wat er mis is, en de halve vraag gaat niet verloren', async () => {
  await zet('2027-01-18', '10:00', { vragen: [] });
  await plak(geplakt(1, 15).replace('Vraag 7: Nieuwe vraag 7?\nA: goed 7\nB: b\nC: c', `Vraag 7: Nieuwe vraag 7?\nA: goed 7\nB: b\nC: ${'x'.repeat(46)}`));
  staat('Aan 1 vraag klopt iets niet.', 'Vraag 7: antwoord C is 46 tekens, er passen er 40'); await druk('qbNeemOver'); assert.equal(w.vragen.length, 14);
  staat('Nog 1 vraag', 'Antwoord C is 46 tekens, er passen er 40');
  V.vergeetVragen(); await L.laadWeek(w.id);
  assert.equal(V.vraagOp(w.id, 6).antwoorden[2].length, 46, 'ook na opnieuw openen staat hij er nog, op zijn eigen plek');
  assert.equal(V.vraagOp(w.id, 7).vraag, 'Nieuwe vraag 8?');
});

test('plakken over vragen die er al staan vraagt het twee keer; één vraag vervangt alleen die ene', async () => {
  await zet('2027-01-18', '10:00'); const gelezen = () => tekst(el('#qb-gelezen').innerHTML);
  await plak(geplakt(12, 12, { wat: 'Beter' })); assert.match(gelezen(), /Bewaar 1 vraag/); dispatch('qbNeemOver'); await rust();
  assert.equal(s.keren('quiz_zet'), 0);
  assert.match(gelezen(), /Tik nogmaals: 1 vraag wordt vervangen/); denk(); dispatch('qbNeemOver'); await rust();
  assert.deepEqual([w.vragen[11].vraag, w.vragen[10].vraag, w.vragen.length], ['Beter 12?', 'Voorbeeldvraag 11?', 15]);
});

test('plakken: wat er rare vormen heeft, te veel is of ontbreekt', async () => {
  await zet('2027-01-18', '10:00', { vragen: [] }); await plak('zomaar een boodschappenlijst');
  assert.match(tekst(el('#qb-gelezen').innerHTML), /Hier staan geen vragen in/);
  await plak(`Hier zijn ze!\n\n${geplakt(1, 3)}\n\n${geplakt(5, 17)}\n\nVeel plezier`);
  staat('16 vragen gelezen', 'Vraag 4 ontbreekt', 'Niet gebruikt', 'Hier zijn ze!', 'Veel plezier');
  await plak('<img src=x onerror=alert(1)>\n' + geplakt(1, 3, { wat: '<b>dik</b>' }));
  assert.doesNotMatch(beeld(), /<img src=x|<b>dik/, 'wat er geplakt wordt is tekst, nooit opmaak');
});

// ---------- vragen ----------
test('een vraag bewerken: tellers, wat er mist, welk antwoord goed is, en vanzelf bewaard', async () => {
  await zet('2027-01-18', '10:00', { vragen: vijftien().slice(0, 3) }); await open('qbVraag', { id: w.id, i: 3 });
  const vul = (veld, value) => typ('input', { dataset: { veld }, value });
  await vul('vraag', 'Hoe heet de hond?'); assert.equal(tekst(el('#qb-staat').innerHTML), 'Deze vraag klopt nog niet. Hij staat alleen op dit toestel.');
  assert.match(el('#qb-m-antwoord').innerHTML, /Antwoord A is leeg/);
  for (const [i, a] of ['Rex', 'Max', 'Bobbie', 'x'.repeat(43)].entries()) await vul('a' + i, a); assert.equal(el('#qb-n-a3').textContent, '3 te veel');
  await vul('a3', 'Lassie'); assert.equal(el('#qb-n-a3').textContent, '');
  await tikOp('qbGoed', 3); await tikOp('qbNiveau', 'moeilijk'); await typ('change', { id: 'qb-film', value: '104' });
  await vul('bron', 'https://voorbeeld.example/hond');
  await loop(2100); await rust(); assert.deepEqual({ ...w.vragen[3], nr: 0 }, {
    nr: 0, vraag: 'Hoe heet de hond?', antwoorden: ['Rex', 'Max', 'Bobbie', 'Lassie'], goed: 3, film_id: 104, bron: 'https://voorbeeld.example/hond',
    niveau: 'moeilijk', geschrapt: false
  });
  assert.equal(el('#qb-staat').innerHTML, 'Bewaard.'); await tikOp('qbNaar', 4); assert.deepEqual([topS().k, topS().i], ['qbVraag', 4]);
  await tikOp('qbNaar', 15); assert.equal(topS().i, 4, 'verder dan 15 gaat het niet');
});

test('zonder internet: het staat er eerlijk, en zodra er weer internet is gaat het vanzelf', async () => {
  await zet('2027-01-18', '10:00'); await open('qbVraag', { id: w.id, i: 0 }); s.stuk = () => 'voor'; await internet(false);
  await typ('input', { dataset: { veld: 'vraag' }, value: 'In de trein getypt?' }); await loop(2100);
  assert.equal(tekst(el('#qb-staat').innerHTML), 'Nog niet bewaard, wel op dit toestel. Je hebt geen internet. Probeer het zo opnieuw.');
  await open('qbVragen', { id: w.id }); staat('1 vraag is nog niet bewaard', 'Hij staat wel op dit toestel. Je hebt geen internet.', 'Opnieuw');
  s.stuk = null; await internet(true); await rust(200); assert.equal(w.vragen[0].vraag, 'In de trein getypt?'); staat('Alle 15 vragen staan klaar');
});

test('ook als je intussen ergens anders in de app bent, gaan de vragen en de films alsnog weg', async () => {
  await zet('2027-01-18', '10:00'); await open('qbVraag', { id: w.id, i: 0 }); s.stuk = () => 'voor'; await internet(false);
  await typ('input', { dataset: { veld: 'vraag' }, value: 'In de trein getypt?' }); await loop(2100);
  await open('qbFilms', { id: w.id }); await tikOp('qbFilm', 106); await rust(); assert.deepEqual([w.films.length, F.filmStand(w.id)], [6, 'offline']);
  await open('elders'); s.stuk = null; await internet(true); await rust(300);
  assert.equal(w.vragen[0].vraag, 'In de trein getypt?'); assert.deepEqual(w.films, [101, 102, 103, 104, 105]); assert.equal(F.filmStand(w.id), 'bewaard');
});

test('een vraag weghalen vraagt het twee keer, en de andere houden hun nummer', async () => {
  await zet('2027-01-18', '10:00'); await open('qbVragen', { id: w.id }); await tikOp('qbVraag', w.id + '/2'); staat('Vraag 3'); await drukZeker('qbVraagWeg');
  assert.equal(topS().k, 'qbVragen'); assert.equal(w.vragen.length, 14); staat('Nog 1 vraag', 'Nog leeg');
  assert.equal(V.vraagOp(w.id, 3).vraag, 'Voorbeeldvraag 4?');
});

test('op een ander toestel veranderd: kiezen welke blijft, in beide richtingen', async () => {
  for (const [knop, moet] of [['qbHoud', 'Van hier?'], ['qbNieuwste', 'Van de laptop?']]) {
    schoon(); await zet('2027-01-18', '10:00'); await open('qbVraag', { id: w.id, i: 0 }); w.vragen[0].vraag = 'Van de laptop?';
    await typ('input', { dataset: { veld: 'vraag' }, value: 'Van hier?' }); await loop(2100); await rust();
    assert.equal(w.vragen[0].vraag, 'Van de laptop?', 'er gaat niets stil verloren'); await open('qbVragen', { id: w.id });
    staat('Welke vragen wil je houden?', 'Wat je niet kiest, gaat weg.'); staatNiet('Opnieuw');
    await drukZeker(knop); await rust(); assert.equal(w.vragen[0].vraag, moet);
    assert.equal(V.vraagOp(w.id, 0).vraag, moet); staatNiet('Welke vragen wil je houden?');
  }
});

test('in het laatste uur moeten het er vijftien zijn', async () => {
  await zet('2027-01-20', '19:20'); await open('qbVraag', { id: w.id, i: 4 }); await drukZeker('qbVraagWeg');
  assert.equal(w.vragen.length, 15, 'de server houdt de oude'); await open('qbVragen', { id: w.id });
  staat('Nog 1 vraag', 'Ze worden pas bewaard als alle 15 er staan.'); staatNiet('Opnieuw');   // opnieuw proberen helpt dan niet
});

test('de plek voor het proefspelen: er komt een knop bij, en die geeft de vragen mee', async () => {
  await zet('2027-01-18', '10:00'); let kreeg = null; zetProef(v => { kreeg = v }); await open('qbVragen', { id: w.id }); staat('Speel ze zelf');
  await tikOp('qbSpeel', w.id); zetProef(null);
  assert.equal(kreeg.length, 15); assert.deepEqual([kreeg[0].vraag, kreeg[0].goed, kreeg[0].antwoorden.length], ['Voorbeeldvraag 1?', 1, 4]);
  await open('qbVragen', { id: w.id }); staatNiet('Speel ze zelf');
});

// ---------- de prijs ----------
/** Na de uitslag: Sanne won. */
async function gewonnen(o) {
  await zet('2027-01-21', '12:01', { speel: true }); if (o) { s.vulIn(w, o); await L.laadWeek(w.id) } await openWeek(w); return s.huidige(w);
}
const melding = () => tekst(el('#toast').innerHTML + el('#toast').textContent), zonderMelding = () => Object.assign(el('#toast'), { innerHTML: '', textContent: '' });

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
  schoon(); const p = await gewonnen({}); await kiesFotos(foto(1)); await druk('qbStuurBeelden'); denk(); const los = houdVast(s, 'bak'); await druk('qbStuurBeelden');
  closeSheet(); s.stuk = () => 'voor'; await los(); assert.equal(p.gestuurd_op, null); assert.match(melding(), /De kaartjes zijn niet verstuurd\./);
});

test('zolang er nog een plaatje wordt klaargemaakt, kun je niets versturen of weghalen', async () => {
  const p = await gewonnen({}); let klaar; fotos.wacht = new Promise(r => { klaar = r }); await kiesFotos(foto(1)); await kiesFotos(foto(9)); klaar(); await rust(200);
  assert.equal(topS().beelden.length, 1, 'een keuze tegelijk'); fotos.wacht = new Promise(r => { klaar = r }); await kiesFotos(foto(2), foto(3), foto(4), foto(5));
  staat('Bezig…'); staatNiet('Stuur 1 kaartje'); dispatch('qbStuurBeelden'); denk(); dispatch('qbStuurBeelden'); await rust(200); assert.equal(p.gestuurd_op, null);
  klaar(); fotos.wacht = null; await rust(200); staat('Stuur 4 kaartjes'); assert.match(melding(), /Er passen er 4 in één bericht/);
  await tikOp('qbBeeldWeg', 0); await drukZeker('qbStuurBeelden'); await rust(200); assert.equal(p.beelden.length, 3);
});

test('gekozen plaatjes blijven niet in het geheugen als je ze niet stuurt', async () => {
  await gewonnen({}); const zijn = () => inGeheugen.size, eerst = zijn(); await kiesFotos(foto(1), foto(2)); assert.equal(zijn() - eerst, 2);
  await tikOp('qbBeeldWeg', 1); assert.equal(zijn() - eerst, 1, 'het kruisje');
  await openWeek(w); await kiesFotos(foto(3)); assert.equal(zijn() - eerst, 1, 'een nieuw venster: de vorige keuze is weg');
  closeSheet(); assert.equal(zijn() - eerst, 0, 'alles dicht'); await loop(400);
  await openWeek(w); let klaar; fotos.wacht = new Promise(r => { klaar = r }); await kiesFotos(foto(4)); closeSheet(); klaar(); fotos.wacht = null; await rust(200);
  assert.equal(zijn() - eerst, 0, 'dicht terwijl het plaatje nog openging');
});

test('verstuurde kaartjes: het vak staat er meteen, en komt het plaatje niet binnen, dan kun je het opnieuw proberen', async () => {
  const p = await gewonnen({}); await kiesFotos(foto(1)); await drukZeker('qbStuurBeelden'); const { download } = s.client.storage.from(), wacht = [];
  p.beelden = [p.id + '/ander.png']; s.bak[p.beelden[0]] = { bytes: 1 }; let mis = true;
  s.client.storage.from = () => ({ download: pad => new Promise(r => { wacht.push(() => r(mis ? { data: null, error: { message: 'weg' } } : download(pad))) }) });
  await openWeek(w); staat('Verstuurd Laden…'); wacht.shift()(); await rust(200); staatNiet('Laden…'); staat('Dat lukte niet. Probeer het opnieuw. Opnieuw'); mis = false;
  await druk('qbPlaatjes'); staat('Verstuurd Laden…'); wacht.shift()(); await rust(200); assert.match(beeld(), /<img src="blob:/); staatNiet('Laden…', 'Opnieuw');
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
  assert.equal(p.berichten.at(-1).tekst, 'Welke dag?'); assert.equal(schrijft(), 'Welke dag? Zaterdag?', 'wat je intussen typte blijft staan');
  // Enter verstuurt, en Shift+Enter is een nieuwe regel, zoals in Chat
  const toets = async (key, meer) => {
    let weg = false; await typ('keydown', { dataset: { qbAntwoord: p.id } }, { key, preventDefault() { weg = true }, ...meer }); return weg;
  };
  assert.deepEqual([await toets('Enter', { shiftKey: true }), await toets('Enter', { isComposing: true }), await toets('a')], [false, false, false]);
  assert.equal(p.berichten.at(-1).tekst, 'Welke dag?'); assert.equal(await toets('Enter'), true); assert.equal(p.berichten.at(-1).tekst, 'Welke dag? Zaterdag?');
});

test('het invulkaartje opnieuw openzetten, en de kaartjes doorgeven als de winnaar niets laat horen', async () => {
  let p = await gewonnen({}); await druk('qbHeropen'); staat('Sanne kan dan tot donderdag 28 januari 23.59 alles opnieuw kiezen, en krijgt een mail.');
  denk(); await druk('qbHeropen'); assert.equal(p.ingevuld_op, null); staat('Sanne heeft gewonnen'); staatNiet('Geef ze aan');
  klokOp('2027-01-29', '09:00'); await L.laad(); await openWeek(w); staat('De kaartjes kunnen naar de volgende', 'Sanne reageerde niet op tijd.');
  await druk('qbGeefDoor'); staat('Kim staat op plek 2 en krijgt meteen bericht.'); denk(); await druk('qbGeefDoor');
  p = s.huidige(w); assert.equal(p.wie, 'kim'); staat('Kim krijgt de kaartjes', 'Eerder: Sanne'); await tikOp('qbEerder', w.prijzen[1].id);
  staat('We hebben niets van je gehoord.');
});

test('de winnaar was te laat, maar mag toch nog: meer tijd geven kan ook als de termijn om is', async () => {
  const p = await gewonnen(); klokOp('2027-01-29', '09:00'); await L.laad(); await openWeek(w); staat('Geef ze aan Kim', 'Geef meer tijd');
  await druk('qbHeropen'); staat('Sanne kan het invulkaartje dan nog invullen tot maandag 23.59, en krijgt een mail.'); denk(); await druk('qbHeropen');
  assert.equal(p.tot, ams('2027-02-01', '23:59')); staat('Sanne heeft gewonnen', 'Het invulkaartje staat open tot maandag 23.59.');
  staatNiet('Geef meer tijd', 'Geef ze aan');
});

test('het account van de winnaar is weg: de kaartjes kunnen naar de volgende, behalve als ze al verstuurd zijn', async () => {
  await gewonnen(); s.accountWeg(w, 'sanne'); await L.laad(); await openWeek(w); staat('De kaartjes kunnen naar de volgende', 'De winnaar doet niet meer mee.');
  await drukZeker('qbGeefDoor'); assert.equal(s.huidige(w).wie, 'kim'); schoon();
  const p = await gewonnen({}); p.gestuurd_op = Date.now(); w.verstuurd = true; s.accountWeg(w, 'sanne'); await L.laad(); await openWeek(w);
  staat('De kaartjes zijn verstuurd', 'De winnaar heeft geen account meer.'); staatNiet('Geef ze aan');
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
  staat('Sanne doet niet meer mee.', 'Geef ze aan Kim'); staatNiet('Kies schermafbeeldingen', 'Laat opnieuw invullen', 'Geef meer tijd', 'Toch kaartjes sturen');
  assert.equal((beeld().match(/class="btn pri"/g) || []).length, 1, 'één hoofdknop'); w.deelnemers.forEach(d => { d.reden = 'Weg.' }); await L.laadWeek(w.id);
  await openWeek(w); staat('Er is geen winnaar', 'Er is niemand meer om de kaartjes aan te geven.');
});

test('een kaartje houdt zijn volle maat, zodat de code te scannen blijft', () => {
  assert.deepEqual(maatVan(1290, 2796), { b: 1290, h: 2796 }, 'een schermafbeelding van een iPhone Pro Max'); const groot = maatVan(8064, 6048);
  assert.ok(groot.b * groot.h <= MAX_PUNTEN && groot.b > 4500, 'een foto van 48 megapixel past niet op een canvas en wordt net zo klein als moet');
  assert.deepEqual(maatVan(1, 90_000_000), { b: 1, h: 37947331 });
});
