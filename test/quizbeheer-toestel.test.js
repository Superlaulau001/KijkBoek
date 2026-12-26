// Het quizbeheer: vragen en films die nog niet op de server staan. Ze blijven op dit toestel, gaan vanzelf mee zodra het kan, en zolang zeggen de schermen dat
// eerlijk. Tegen een nagebootste server.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  F, L, V, back, begin, dispatch, el, herstart, houdVast, internet, klokOp, loop, melding, open, openWeek, rust, schoon, setSetting, staat, staatNiet, tekst,
  tikOp, topS, typ, vijftien, zonderMelding
} from './hulp/quizbeheerscherm.js';
import { mem } from './hulp/browser.js';

const { quizBlok } = await import('../src/features/quizbeheer/alles.js'), { zetProef } = await import('../src/features/quizbeheer/vragen-screen.js');
let s, w; const zet = async (...a) => { ({ s, w } = await begin(...a)); await L.laadWeek(w.id) };
beforeEach(schoon);
const storing = () => { s.stuk = () => 'voor' }, weerGoed = () => { s.stuk = null };
/** Even weg en terug: dan kijkt de app of er nog iets wacht. */
const terug = async () => { await internet(false); await internet(true); await rust(400) };
/** Vijftien vragen neerzetten, zoals na het plakken. o(nr) = wat er aan die vraag anders is. */
const zetNeer = (o = () => ({}), quiz = w.id) => V.neemOver(quiz, { echt: true, vragen: vijftien().map(({ film_id: filmId, ...v }, i) => (
  { nr: i + 1, film: '', filmId, ...v, ...o(i + 1) }
)) }, []);
/** Antwoord A van deze vragen: te lang, of iets wat wel past. Daarna wachten tot het bewaard is. */
const LANG = 'Een maand, want hij hoort pas in april te komen';
const zetA = (nrs, tekstje, quiz = w.id) => { for (const nr of nrs) V.zetVeld(quiz, nr - 1, 'a0', tekstje); return loop(2600) };
/** Wat er in Instellingen over de quiz staat. */
const instellingen = async () => { quizBlok(); await rust(); return tekst(quizBlok()) };

// ---------- vragen ----------
test('na een herstart gaan ze vanzelf mee, zonder dat er iets van het beheer open is', async () => {
  await zet('2027-01-19', '20:00', { vragen: [] }); storing(); await zetNeer(); await herstart(); weerGoed(); s.log.length = 0;
  await import('../src/features/quizbeheer/index.js'); await loop(2900); assert.deepEqual(s.log, [], 'eerst mag de app zelf open');
  await loop(100); await loop(0); for (let i = 0; i < 50 && !w.vragen.length; i++) { await new Promise(r => setImmediate(r)); await rust() }   // de rest laden
  assert.deepEqual([w.vragen.length, w.vragen.at(-1).vraag, topS(), mem.has('kb-quizvragen')], [15, 'Voorbeeldvraag 15?', undefined, false]);
});

test('zolang ze alleen hier staan zeggen de schermen dat, en na een minuut gaat het vanzelf nog eens', async () => {
  await zet('2027-01-19', '20:00', { vragen: [] }); await open('quizBeheer'); storing(); await zetNeer();
  const eerlijk = [
    '15 vragen zijn nog niet bewaard Ze staan alleen op dit toestel. Alle 15 vóór morgen 19.00. Anders gaat de quiz niet door. Naar de vragen',
    'Vragen 15 alleen op dit toestel, vóór morgen 19.00 0 van 15'
  ];
  staat(...eerlijk); await openWeek(w); staat(...eerlijk); assert.match(await instellingen(), /15 vragen zijn nog niet bewaard\. Quiz beheren/);
  setSetting('taal', 'en'); await open('quizBeheer'); setSetting('taal', 'nl');
  staat('15 questions are not saved yet They are only on this device. All 15 before', '15 only on this device');
  await openWeek(w); weerGoed(); await loop(59_000); assert.equal(w.vragen.length, 0); await loop(1000); await rust(200); assert.equal(w.vragen.length, 15);
  staat('Alles staat klaar', 'Vragen 15 van 15 Klaar.'); assert.doesNotMatch(await instellingen(), /bewaard/);
  s.log.length = 0; await loop(10 * 60_000); assert.equal(s.keren('quiz_zet'), 0, 'dan is het klaar');
});

test('na een herstart gaat er niets over wat intussen op een ander toestel is gemaakt', async () => {
  await zet('2027-01-19', '20:00'); storing(); V.zetVeld(w.id, 3, 'vraag', 'Van de telefoon?'); await loop(3000); await herstart(); weerGoed();
  w.vragen[3] = { ...w.vragen[3], vraag: 'Van de laptop?' }; dispatch('qbOpen'); await rust(400); await loop(10 * 60_000);
  assert.deepEqual([w.vragen[3].vraag, V.vraagOp(w.id, 3).vraag], ['Van de laptop?', 'Van de telefoon?']);
  staat('Welke vragen wil je houden? Op een ander toestel zijn de vragen ook veranderd. Kies in de lijst welke je wilt houden.');
  staat('Vragen 1 alleen op dit toestel 15 van 15'); await tikOp('qbVragen', w.id); staat('Van de telefoon?', 'Op het andere toestel: Van de laptop?');
});

test('loopt de klok van de telefoon dagen voor, dan raakt er na een herstart niets kwijt', async () => {
  await zet('2027-01-24', '20:00', { vragen: [], loopt: 5 * 864e5 }); storing(); await zetNeer(); await herstart(); weerGoed();
  await terug(); assert.equal(w.vragen.length, 15);
});

test('ging je tijdens het bewaren al terug, dan hoor je dat het niet lukte', async () => {
  await zet('2027-01-19', '20:00', { vragen: [] }); await open('quizWeek', { id: w.id }); await tikOp('qbPlak', w.id);
  const geplakt = vijftien().map((v, i) => `Vraag ${i + 1}: ${v.vraag}\nA: goed\nB: b\nC: c\nD: d`).join('\n');
  await typ('input', { id: 'qb-tekst', value: geplakt }); await loop(300); const los = houdVast(s, 'quiz_beheer_week');
  dispatch('qbNeemOver'); await rust(); back(); await loop(400); zonderMelding(); storing(); await los();
  assert.match(melding(), /15 vragen zijn nog niet bewaard\. Ze staan alleen op dit toestel\./);
  assert.equal(topS().k, 'quizWeek'); staat('15 vragen zijn nog niet bewaard');
});

test('is de quiz al afgezegd omdat ze er niet stonden, dan staat erbij dat ze hier nog wachten', async () => {
  await zet('2027-01-20', '18:50', { vragen: [] }); s.stuk = naam => (naam === 'quiz_zet' ? 'voor' : null); await zetNeer();
  klokOp('2027-01-20', '19:01'); await L.laad(); await open('quizBeheer');
  staat('15 vragen zijn nog niet bewaard Ze staan alleen op dit toestel. De quiz is afgezegd omdat ze er niet stonden.'); await openWeek(w);
  staat('Deze quiz gaat niet door De vragen stonden niet op tijd klaar. 15 vragen zijn nog niet bewaard. Ze staan alleen op dit toestel. Staan alle 15');
  weerGoed(); await loop(60_000); await rust(200); staat('Toch laten doorgaan'); staatNiet('nog niet bewaard');
});

test('voor een week die er niet meer is, en voor een halve vraag, blijft de app niets vragen', async () => {
  const stil = async () => { await herstart(); weerGoed(); await terug(); s.log.length = 0; await loop(10 * 60_000); assert.deepEqual(s.log, []) };
  await zet('2027-01-19', '20:00', { vragen: [] }); storing(); await zetNeer(); s.weken = s.weken.filter(x => x !== w); await stil();
  assert.ok(mem.has('kb-quizvragen'), 'wel bewaard'); schoon();
  await zet('2027-01-19', '20:00', { vragen: [] }); V.zetVeld(w.id, 0, 'vraag', 'Wie is de'); await loop(3000); await stil();
});

// ---------- een vraag die niet (meer) klopt ----------
test('klopt een verbetering niet, dan zegt elk scherm welke vraag, en dat de spelers de oude krijgen', async () => {
  let speelt = null; zetProef(l => { speelt = l }); await zet('2027-01-19', '20:00'); await zetA([10], LANG); await open('qbVragen', { id: w.id });
  staat('Vraag 10 klopt nog niet De spelers krijgen de oude. Speel ze zelf'); staatNiet('Alle 15 vragen staan klaar'); await tikOp('qbSpeel', w.id);
  assert.deepEqual([speelt.length, speelt[9].antwoorden[0], w.vragen[9].antwoorden[0]], [15, 'goed 10', 'goed 10'], 'je speelt wat zij krijgen');
  const boven = 'Vraag 10 klopt nog niet De spelers krijgen de oude. Naar de vragen'; await openWeek(w);
  staat(boven, 'Vragen vraag 10 klopt nog niet 15 van 15'); staatNiet('Alles staat klaar', '15 van 15 Klaar.');
  await open('quizBeheer'); staat(boven); assert.match(await instellingen(), /Vraag 10 klopt nog niet\. Quiz beheren/);
  await zetA([3, 12], LANG); staat('Vraag 3, 10 en 12 kloppen nog niet De spelers krijgen de oude.');
  setSetting('taal', 'en'); await openWeek(w); setSetting('taal', 'nl'); staat('Questions 3, 10, and 12 are not right yet Players still get the old version.');
  await zetA([3, 10, 12], 'kort'); await open('qbVragen', { id: w.id }); staat('Alle 15 vragen staan klaar');
  await openWeek(w); staat('Alles staat klaar', 'Vragen 15 van 15 Klaar.');
});

test('klopt er een nieuwe vraag niet, dan staat erbij welke', async () => {
  await zet('2027-01-19', '20:00', { vragen: [] }); await zetNeer(nr => (nr === 7 ? { antwoorden: [LANG, 'b', 'c', 'd'] } : {})); assert.equal(w.vragen.length, 14);
  for (const k of ['qbVragen', 'quizWeek', 'quizBeheer']) { await open(k, { id: w.id }); staat('Nog 1 vraag Vraag 7 klopt nog niet. Alle 15 vóór morgen 19.00.') }
  assert.match(await instellingen(), /Nog te doen: de vragen klaarzetten, vóór morgen 19\.00/);
});

test('ook bij de andere weken staat alleen Klaar als het klaar is', async () => {
  await zet('2027-01-19', '20:00'); const later = s.weken[1]; later.films = [101, 102, 103, 104, 105]; await L.laad(); await L.laadWeek(later.id);
  const rij = async zin => { await open('quizBeheer'); staat('Komedie woensdag 27 januari ' + zin) };
  await zetNeer(undefined, later.id); await rij('Klaar Quiz aan'); await zetA([2], LANG, later.id); await rij('Vraag 2 klopt nog niet');
  storing(); await zetA([2], 'kort', later.id); await rij('Nog niet bewaard'); weerGoed(); await terug(); await rij('Klaar Quiz aan');
  storing(); F.wissel(later.id, 106, () => {}); await rust(200); await rij('Nog niet bewaard');
});

// ---------- films ----------
const films = () => F.filmsVan(w.id), stand = () => tekst(el('#qb-filmstand').innerHTML), wacht = () => mem.has('kb-quizfilms');
test('films kiezen op een scherm dat achterloopt: wat je op een ander toestel koos, blijft', async () => {
  await zet('2027-01-17', '18:00', { films: [101, 102], vragen: [] }); await open('qbFilms', { id: w.id });
  const kies = async (daar, id) => { w.films = daar; await tikOp('qbFilm', id); await rust(200); assert.deepEqual(films(), w.films); return w.films };
  assert.deepEqual(await kies([102, 103, 104, 105, 106], 107), [102, 103, 104, 105, 106, 107]);
  assert.deepEqual(await kies([102, 103, 107, 108], 103), [102, 107, 108], 'wat je hier weghaalt, gaat daar ook weg');
});

test('worden het er samen meer dan acht, dan gaat er niets weg: wat er niet bij past wacht hier, en staat erbij', async () => {
  await zet('2027-01-17', '18:00', { films: [], vragen: [] }); await open('qbFilms', { id: w.id }); w.films = [201, 202, 203, 204, 205, 206, 207];
  zonderMelding(); tikOp('qbFilm', 101); tikOp('qbFilm', 102); await rust(400);
  assert.deepEqual([w.films, films(), wacht()], [[201, 202, 203, 204, 205, 206, 207, 101], [...w.films, 102], true]);
  const zin = 'Haal 1 film weg. Acht is het maximum, en op een ander toestel koos je ook films.';
  assert.equal(stand().trim(), zin + ' De goudvis zwijgt staat er nog niet bij.'); assert.equal(melding().trim(), zin, 'ook als je de regel niet ziet');
  await tikOp('qbFilm', 201); await rust(200); assert.deepEqual([w.films, wacht()], [[202, 203, 204, 205, 206, 207, 101, 102], false]);
  assert.equal(stand().trim(), 'Bewaard.');
});

test('films kiezen zonder internet: na een herstart zijn ze er nog, en gaan ze vanzelf mee', async () => {
  await zet('2027-01-17', '18:00', { films: [101], vragen: [] }); await open('qbFilms', { id: w.id }); storing(); await internet(false);
  for (const id of [101, 102, 103, 104, 105, 106]) await tikOp('qbFilm', id); await rust(200);
  assert.match(stand(), /Je hebt geen internet/); assert.deepEqual(films(), [102, 103, 104, 105, 106]);
  await open('quizBeheer'); staat('Films 6 wijzigingen alleen op dit toestel, vóór morgen 12.00 1 van minstens 5'); await herstart(); weerGoed();
  w.films = [101, 107]; await internet(true); await rust(400); assert.deepEqual([w.films, wacht()], [[107, 102, 103, 104, 105, 106], false]);
});

test('kwam je film er wel, maar het antwoord niet, dan zegt het scherm dat zodra de week weer binnenkomt', async () => {
  await zet('2027-01-19', '20:00'); await open('qbFilms', { id: w.id }); s.stuk = naam => (naam === 'quiz_zet' ? 'na' : null); await tikOp('qbFilm', 107); await rust(200);
  assert.match(stand(), /De server reageert niet/); s.stuk = naam => (naam === 'quiz_zet' ? 'voor' : null); await tikOp('qbFilm', 101); await rust(200); assert.equal(F.filmsHier(w.id).n, 2);
  await L.laadWeek(w.id); assert.deepEqual([F.filmsHier(w.id).n, F.filmsHier(w.id).eraf, films().includes(107)], [1, true, true], 'die ene staat er, de andere moet nog weg');
  w.films = w.films.filter(id => id !== 101); await L.laadWeek(w.id); assert.deepEqual([F.filmsHier(w.id), F.filmStand(w.id), wacht()], [null, 'bewaard', false]);
});

test('komt de week binnen terwijl je tik nog onderweg is, dan gaat ook je volgende tik gewoon mee', async () => {
  await zet('2027-01-19', '20:00'); await open('qbFilms', { id: w.id }); const los = houdVast(s, 'quiz_zet'); await tikOp('qbFilm', 107);
  w.films = [...w.films, 107]; await L.laadWeek(w.id); await tikOp('qbFilm', 102); assert.equal(films().includes(102), false); await los(); await rust(200);
  assert.deepEqual([w.films, films(), wacht()], [[101, 103, 104, 105, 106, 107], [101, 103, 104, 105, 106, 107], false]);
  // haal je er een weg en zet je hem meteen terug, dan staat hij in een week van net ervoor nog gewoon in de lijst. Toch moet hij er weer heen
  const later = houdVast(s, 'quiz_zet'); await tikOp('qbFilm', 103); await tikOp('qbFilm', 103); await L.laadWeek(w.id); await later(); await rust(200);
  assert.deepEqual([w.films.includes(103), films().includes(103), wacht()], [true, true, false]);
});

test('films voor een quiz die intussen begonnen is, blijven niet wachten', async () => {
  await zet('2027-01-20', '19:59', { films: [101, 102, 103, 104, 105] }); storing(); F.wissel(w.id, 106, () => {}); await rust(200); assert.ok(wacht());
  await herstart(); weerGoed(); klokOp('2027-01-20', '20:01'); await terug(); assert.deepEqual([w.films.length, wacht()], [5, false]);
});
