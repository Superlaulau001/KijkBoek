// Het quizbeheer, vervolg: films kiezen, vragen plakken en vragen bewerken. Tegen een nagebootste server.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  F, L, V, ams, beeld, begin, denk, dispatch, druk, drukZeker, el, houdVast, internet, klokOp, loop, melding, open, registerSheet, rust, schoon, staat, staatNiet,
  tekst, tikOp, topS, typ, vijftien
} from './hulp/quizbeheerscherm.js';

const { zetProef } = await import('../src/features/quizbeheer/vragen-screen.js');
registerSheet('elders', () => {});   // een ander scherm van de app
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

test('nog geen vragen: de opdracht om ze te laten maken kopieer je hier, zonder titels van TMDB', async () => {
  const klembord = [], kan = writeText => Object.defineProperty(navigator, 'clipboard', { value: writeText && { writeText }, configurable: true });
  await zet('2027-01-18', '10:00', { vragen: [] }); await open('qbPlak', { id: w.id }); staat('Plak 15 vragen', 'Geef Claude deze opdracht, en typ de films er zelf bij.');
  kan(async x => { klembord.push(x) }); await druk('qbOpdracht'); assert.match(melding(), /Gekopieerd/); assert.match(klembord[0], /^Maak 15 vragen .*\nGenre: horror\nFilms: \(typ hier/);
  assert.doesNotMatch(klembord[0], /Maanpost|De goudvis zwijgt|Kelder zeven/, 'de films van deze week gaan er niet in'); staatNiet('Maak 15 vragen');
  for (const mag of [async () => { throw new Error('mag niet') }, null]) {   // op de testserver heeft een telefoon geen klembord
    kan(mag); await open('qbPlak', { id: w.id }); await druk('qbOpdracht'); assert.match(melding(), /Kopiëren lukt hier niet/);
    assert.match(el('#qb-gelezen').innerHTML, /<textarea[^>]* readonly[^>]*>Maak 15 vragen/, 'dan staat hij er om zelf te selecteren');
  }
  await zet('2027-01-18', '10:00', { vragen: vijftien().slice(0, 13) }); await open('qbPlak', { id: w.id }); staat('Plak vragen'); staatNiet('Plak 15 vragen');
  kan(async x => { klembord.push(x) }); await druk('qbOpdracht'); assert.match(klembord[1], /^Maak 2 nieuwe vragen .* met de nummers 14 en 15\./);
});

// ---------- vragen ----------
test('een vraag bewerken: tellers, wat er mist, welk antwoord goed is, en vanzelf bewaard', async () => {
  await zet('2027-01-18', '10:00', { vragen: vijftien().slice(0, 3) }); await open('qbVraag', { id: w.id, i: 3 });
  const vul = (veld, value) => typ('input', { dataset: { veld }, value });
  await vul('vraag', 'Hoe heet de hond?'); assert.equal(tekst(el('#qb-staat').innerHTML), 'Deze vraag klopt nog niet. Hij staat alleen op dit toestel.');
  const onder = () => tekst(el('#qb-m-antwoord').innerHTML); assert.equal(onder(), '', 'je bent nog niet aan de antwoorden toe');
  await vul('a1', 'Max'); assert.match(onder(), /Antwoord A is leeg/, 'die sloeg je over');
  for (const [i, a] of ['Rex', 'Max', 'Bobbie', 'x'.repeat(43)].entries()) await vul('a' + i, a); assert.equal(el('#qb-n-a3').textContent, '3 te veel');
  await vul('a3', 'Lassie'); assert.equal(el('#qb-n-a3').textContent, ''); assert.match(onder(), /Welk antwoord is het goede\?/, 'dat raden we niet');
  await loop(2100); await rust(); assert.equal(w.vragen.length, 3, 'en zo gaat hij niet naar de server');
  await tikOp('qbGoed', 3); assert.equal(onder(), ''); await tikOp('qbNiveau', 'moeilijk'); await typ('change', { id: 'qb-film', value: '104' });
  await vul('bron', 'https://voorbeeld.example/hond');
  await loop(2100); await rust(); assert.deepEqual({ ...w.vragen[3], nr: 0 }, {
    nr: 0, vraag: 'Hoe heet de hond?', antwoorden: ['Rex', 'Max', 'Bobbie', 'Lassie'], goed: 3, film_id: 104, bron: 'https://voorbeeld.example/hond',
    niveau: 'moeilijk', geschrapt: false, gezien: false
  });
  assert.equal(el('#qb-staat').innerHTML, 'Bewaard.'); await tikOp('qbNaar', 4); assert.deepEqual([topS().k, topS().i], ['qbVraag', 4]);
  await tikOp('qbNaar', 15); assert.equal(topS().i, 4, 'verder dan 15 gaat het niet');
});

test('Enter gaat van de vraag naar de antwoorden, en een veld groeit mee met wat erin staat', async () => {
  await zet('2027-01-18', '10:00'); await open('qbVraag', { id: w.id, i: 0 }); const waar = [];
  for (const id of ['qb-a0', 'qb-a1', 'qb-a2', 'qb-a3']) Object.assign(el('#' + id), { value: 'tekst', focus: () => waar.push(id), setSelectionRange: (a, b) => waar.push(a + b) });
  const enter = async (id, meer = {}) => { let weg = false; await typ('keydown', { id, blur: () => waar.push('dicht') }, { key: 'Enter', preventDefault() { weg = true }, ...meer }); return weg };
  for (const id of ['qb-vraag', 'qb-a0', 'qb-a2', 'qb-a3', 'qb-bron']) assert.equal(await enter(id), true, id);
  assert.deepEqual(waar, ['qb-a0', 10, 'qb-a1', 10, 'qb-a3', 10, 'dicht', 'dicht']);
  assert.deepEqual([await enter('qb-film'), await enter('qb-a0', { isComposing: true })], [false, false]);
  assert.equal((await typ('input', { dataset: { veld: 'a0', groei: '' }, value: 'lang', scrollHeight: 96 })).style.height, '96px');
  assert.equal((beeld().match(/<textarea[^>]* data-groei/g) || []).length, 5, 'de vraag en vier antwoorden');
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

test('boven de lijst staat nooit dat ze er alle vijftien staan als dat niet zo is', async () => {
  for (const afgezegd_om of ['overslaan', 'zelf']) {
    await zet('2027-01-18', '10:00', { afgezegd_om, vragen: vijftien().slice(0, 9) }); await open('qbVragen', { id: w.id }); staat('Nog 6 vragen'); staatNiet('Alle 15');
  }
  await zet('2027-01-18', '10:00'); await open('qbVragen', { id: w.id }); staat('Alle 15 vragen staan klaar'); await tikOp('qbVraag', w.id + '/2');
  const los = houdVast(s, 'quiz_zet'); await drukZeker('qbVraagWeg'); assert.equal(w.vragen.length, 15, 'de server weet het nog niet');
  staat('Nog 1 vraag Alle 15 vóór woensdag 19.00. Anders gaat de quiz niet door.'); staatNiet('Alle 15 vragen');
  await los(); assert.equal(w.vragen.length, 14); staat('Nog 1 vraag');
});

test('op een ander toestel veranderd: kiezen welke blijft, in beide richtingen', async () => {
  for (const [knop, moet] of [['qbHoud', 'Van hier?'], ['qbNieuwste', 'Van de laptop?']]) {
    schoon(); await zet('2027-01-18', '10:00'); await open('qbVraag', { id: w.id, i: 0 }); w.vragen[0].vraag = 'Van de laptop?';
    await typ('input', { dataset: { veld: 'vraag' }, value: 'Van hier?' }); await loop(2100); await rust();
    assert.equal(w.vragen[0].vraag, 'Van de laptop?', 'er gaat niets stil verloren'); await open('qbVragen', { id: w.id });
    staat('Welke vraag wil je houden?', 'Wat je niet kiest, gaat weg.', 'Van hier? goed 1 Op het andere toestel: Van de laptop? goed 1'); staatNiet('Opnieuw', 'Voorbeeldvraag 2?');
    await drukZeker(knop); await rust(); assert.equal(w.vragen[0].vraag, moet);
    assert.equal(V.vraagOp(w.id, 0).vraag, moet); staatNiet('wil je houden?'); staat('Voorbeeldvraag 2?');
  }
});

test('op een ander toestel veranderd: alleen de vragen die verschillen, met wat er daar staat', async () => {
  await zet('2027-01-18', '10:00', { vragen: vijftien().slice(0, 14) }); await open('qbVraag', { id: w.id, i: 0 });
  const [vier, zeven] = [w.vragen[3], w.vragen[6]]; vier.antwoorden = vier.antwoorden.with(2, '<i>anders</i>'); Object.assign(vier, { bron: '', niveau: 'moeilijk' });
  Object.assign(zeven, { goed: 2, film_id: 103 });
  w.vragen.push({ ...vijftien()[14], vraag: 'Pas op de laptop gemaakt?' });
  await typ('input', { dataset: { veld: 'vraag' }, value: 'Van hier?' }); await loop(2100); await open('qbVragen', { id: w.id });
  staat('Welke vragen wil je houden? 4 vragen zijn op een ander toestel anders.', 'Op het andere toestel: Voorbeeldvraag 1? goed 1',
    'Voorbeeldvraag 4? goed 4 Op het andere toestel: C: &lt;i&gt;anders&lt;/i&gt;, moeilijk, geen bron',
    'Voorbeeldvraag 7? goed 7 Op het andere toestel: Antwoord B is het goede, Kelder zeven', '15 Nog leeg Op het andere toestel: Pas op de laptop gemaakt? goed 15');
  staatNiet('Voorbeeldvraag 2?', 'Voorbeeldvraag 5?'); await drukZeker('qbHoud'); await rust(); assert.equal(w.vragen.length, 14); staat('Nog 1 vraag', 'Voorbeeldvraag 2?');
  await tikOp('qbVraag', w.id + '/0'); w.vragen.pop(); await typ('input', { dataset: { veld: 'bron' }, value: 'het boek' }); await loop(2100); await open('qbVragen', { id: w.id });
  staat('2 vragen zijn op een ander toestel anders.', 'Voorbeeldvraag 14? goed 14 Op het andere toestel is deze leeg'); await drukZeker('qbNieuwste'); staat('Nog 2 vragen');
});

test('in het laatste uur moeten het er vijftien zijn', async () => {
  await zet('2027-01-20', '19:20'); await open('qbVraag', { id: w.id, i: 4 }); await drukZeker('qbVraagWeg');
  assert.equal(w.vragen.length, 15, 'de server houdt de oude'); await open('qbVragen', { id: w.id });
  staat('Nog 1 vraag', 'Ze worden pas bewaard als alle 15 er staan.', 'Plak vragen'); staatNiet('Opnieuw');   // opnieuw proberen helpt dan niet
});

test('begon de quiz niet omdat ze er niet stonden, dan zeggen de vragenschermen wat er eerst moet, en blijft staan wat je klaarzette', async () => {
  const kort = o => ({ afgezegd_om: 'geen-vragen', vragen: vijftien().slice(0, 9), ...o }); await zet('2027-01-20', '19:30', kort()); await open('qbVraag', { id: w.id, i: 9 });
  await typ('input', { dataset: { veld: 'vraag' }, value: 'Bijna op tijd?' }); await loop(600); klokOp('2027-01-20', '20:01'); await L.laad(); await L.laadWeek(w.id);
  for (const [k, meer] of [['qbVraag', { i: 9 }], ['qbVragen'], ['qbPlak']]) {
    await open(k, { id: w.id, ...meer }); staat('Deze quiz gaat niet door', 'Hij kan nog wel op een ander moment. Wat je klaarzette, blijft staan.', 'Kies een nieuw moment'); staatNiet('De quiz is begonnen');
  }
  await open('qbVragen', { id: w.id }); await tikOp('qbTijd', w.id); assert.equal(topS().k, 'qbTijd'); await drukZeker('qbVerzet'); assert.equal(w.start_op, ams('2027-01-21', '20:00'));
  assert.equal(topS().k, 'qbVragen'); staat('Bijna op tijd?', 'Nog 6 vragen');
  await zet('2027-01-20', '20:01'); await open('qbVragen', { id: w.id }); staat('De quiz is begonnen. De vragen staan vast.'); staatNiet('Kies een nieuw moment');
  await zet('2027-01-22', '10:00', kort()); await open('qbVragen', { id: w.id }); staat('Deze quiz gaat niet door', 'De vragen stonden niet op tijd klaar.'); staatNiet('nieuw moment');
});

test('de plek voor het proefspelen: er komt een knop bij, en die geeft de vragen mee', async () => {
  await zet('2027-01-18', '10:00'); let kreeg = null; zetProef(v => { kreeg = v }); await open('qbVragen', { id: w.id }); staat('Speel ze zelf');
  await tikOp('qbSpeel', w.id); zetProef(null);
  assert.equal(kreeg.length, 15); assert.deepEqual([kreeg[0].vraag, kreeg[0].goed, kreeg[0].antwoorden.length], ['Voorbeeldvraag 1?', 1, 4]);
  await open('qbVragen', { id: w.id }); staatNiet('Speel ze zelf');
});
