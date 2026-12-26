// Het quizbeheer: wat er vanzelf naar de server gaat, en wat wacht tot Laurens er zelf iets aan doet. Staat er daar een hele lijst, dan wordt die nooit
// vanzelf kleiner: met minder dan vijftien vragen gaat de quiz niet door. En zolang er iets wacht, zeggen de schermen waarom. Tegen een nagebootste server.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  F, L, V, ams, begin, closeSheet, denk, dispatch, druk, drukZeker, el, herstart, houdVast, internet, klokOp, loop, melding, open, openWeek, rust, schoon,
  setSetting, staat, staatNiet, tekst, tikOp, typ, vijftien, zonderMelding
} from './hulp/quizbeheerscherm.js';
import { mem } from './hulp/browser.js';

const { quizBlok } = await import('../src/features/quizbeheer/alles.js'), { nieuweTijden } = await import('../src/features/quizbeheer/tijd.js');
const { verzet } = await import('../src/core/gedeeld/quizbeheer.js'), { wek } = await import('../src/features/quizbeheer/doen.js');
let s, w; const zet = async (...a) => { ({ s, w } = await begin(...a)); await L.laadWeek(w.id) };
beforeEach(schoon);
const storing = () => { s.stuk = () => 'voor' }, weerGoed = () => { s.stuk = null };
/** Even weg en terug: dan kijkt de app of er nog iets wacht. */
const terug = async () => { await internet(false); await internet(true); await rust(400) };
/** Later op de dag, of een andere dag. */
const straks = async (dag, tijd) => { const was = Date.now(); klokOp(dag, tijd); denk(Date.now() - was); await rust() };
/** De quiz op een ander toestel naar donderdag verzet. */
const opDeLaptopVerzet = () => verzet(w.id, nieuweTijden(ams('2027-01-21', '20:00')));
const LANG = 'Een maand, want hij hoort pas in april te komen';
/** Vijftien nieuwe vragen plakken. In vraag tien staat een antwoord dat te lang is. Met goed klopt die ook. */
const plak = (goed = false) => V.neemOver(w.id, { echt: true, vragen: vijftien().map(({ film_id: filmId, ...v }, i) => (
  { ...v, nr: i + 1, film: '', filmId, vraag: `Beter ${i + 1}?`, antwoorden: [i === 9 && !goed ? LANG : 'goed', 'b', 'c', 'd'] }
)) }, []);
const verander = async (nr, veld, x) => { V.zetVeld(w.id, nr - 1, veld, x); await loop(2600); await rust(200) };
/** Hoeveel vragen er op de server staan, en hoeveel daarvan nieuw zijn. */
const daar = () => [w.vragen.length, w.vragen.filter(v => v.vraag.startsWith('Beter')).length];
const instellingen = async () => { quizBlok(); await rust(); return tekst(quizBlok()) };
/** Dit staat op elk van deze schermen. */
async function overal(schermen, ...zinnen) { for (const k of schermen) { await open(k, { id: w.id }); await rust(200); staat(...zinnen) } }
const VRAGEN = ['qbVragen', 'quizWeek', 'quizBeheer'], WEEK = ['quizWeek', 'quizBeheer'];

// ---------- vragen ----------
test('staan er vijftien op de server, dan maakt een lijst met een foute vraag er vanzelf nooit veertien van', async () => {
  await zet('2027-01-20', '17:30'); storing(); await plak(); await herstart(); weerGoed(); await straks('2027-01-20', '18:50');
  await terug(); assert.deepEqual(daar(), [15, 0]); await loop(5 * 60_000); assert.deepEqual(daar(), [15, 0]);
  await overal(VRAGEN, 'Nog 1 vraag Vraag 10 klopt nog niet. Ze worden pas bewaard als alle 15 er staan. De spelers krijgen de oude.');
  setSetting('taal', 'en'); await open('quizBeheer'); setSetting('taal', 'nl');
  staat('1 question to go Question 10 is not right yet. They are only saved once all 15 are there. Players still get the old version.');
  await straks('2027-01-20', '19:01'); await L.laad(); assert.equal(w.afgezegd_om, null, 'de quiz gaat door');
  await verander(10, 'a0', 'goed'); assert.deepEqual(daar(), [15, 15], 'nu gaan ze samen');
  await open('quizBeheer'); staatNiet('nog niet bewaard', 'Nog 1 vraag');
});

test('ook met internet blijven de vijftien staan tot de nieuwe allemaal kloppen, maar zelf een vraag weghalen mag', async () => {
  await zet('2027-01-19', '20:00'); await plak(); await rust(200); assert.deepEqual(daar(), [15, 0]);
  await V.haalWeg(w.id, 2); assert.deepEqual(daar(), [15, 0], 'de lijst wachtte al');
  await open('qbVragen', { id: w.id }); staat('Nog 2 vragen Vraag 10 klopt nog niet.');
  await plak(true); assert.deepEqual(daar(), [15, 15]); await V.haalWeg(w.id, 2); assert.deepEqual(daar(), [14, 14]);
  storing(); await V.haalWeg(w.id, 3); await open('qbVragen', { id: w.id });
  staat('Je wijziging is nog niet bewaard Hij staat wel op dit toestel. De server reageert niet.');
});

test('kies je na een wijziging op de laptop voor de vragen van hier, dan blijven er daar vijftien staan tot ze hier allemaal kloppen', async () => {
  await zet('2027-01-19', '20:00'); storing(); await plak(); weerGoed(); w.vragen[3] = { ...w.vragen[3], vraag: 'Van de laptop?' };
  await open('qbVragen', { id: w.id }); await druk('qbBewaar'); await rust(200); staat('Welke vragen wil je houden?'); await drukZeker('qbHoud'); await rust(200);
  assert.deepEqual(daar(), [15, 0]); staat('Nog 1 vraag Vraag 10 klopt nog niet.'); await verander(10, 'a0', 'goed'); assert.deepEqual(daar(), [15, 15]);
});

test('na een herstart staat er waarom iets niet weggaat, en niet dat het bewaard wordt', async () => {
  const kijk = async () => { await herstart(); weerGoed(); await terug(); const zin = await instellingen(); assert.doesNotMatch(zin, /Bewaren|Laden/); return zin };
  // in het laatste uur neemt de server geen veertien aan
  await zet('2027-01-20', '18:50', { vragen: [] }); storing(); await plak(); await straks('2027-01-20', '19:05'); await kijk();
  await overal(VRAGEN, 'Vraag 10 klopt nog niet.'); assert.deepEqual(daar(), [0, 0]); schoon();
  // op de laptop veranderde er ook iets
  await zet('2027-01-19', '20:00'); storing(); await verander(4, 'vraag', 'Van de telefoon?'); w.vragen[3] = { ...w.vragen[3], vraag: 'Van de laptop?' };
  assert.match(await kijk(), /Welke vragen wil je houden\?/); await overal(WEEK, 'Welke vragen wil je houden?'); schoon();
  // en zolang we de server nog niets konden vragen, staan ze gewoon nog hier
  await zet('2027-01-19', '20:00', { vragen: [] }); storing(); await plak(true); await herstart(); weerGoed(); const los = houdVast(s, 'quiz_beheer_week');
  dispatch('qbOpen'); await rust(200); staat('15 vragen zijn nog niet bewaard Ze staan alleen op dit toestel.'); await los(); assert.deepEqual(daar(), [15, 15]);
});

test('zei de server eerst nee omdat je even geen beheerder was, dan gaan ze na een herstart toch', async () => {
  await zet('2027-01-19', '20:00', { vragen: [] }); s.beheerder = false; await plak(true); assert.equal(V.werkStand(w.id).fout, 'geen-toegang');
  await herstart(); s.beheerder = true; await terug(); assert.deepEqual(daar(), [15, 15]);
});

test('de quiz op de laptop verzet terwijl de app op de telefoon open bleef: wat wachtte gaat er alsnog heen', async () => {
  await zet('2027-01-20', '18:50', { vragen: [] }); storing(); await plak(true); closeSheet(); await straks('2027-01-20', '20:10');
  weerGoed(); await terug(); assert.deepEqual(daar(), [0, 0]); await opDeLaptopVerzet();
  s.log.length = 0; await loop(5 * 60_000); assert.deepEqual(s.log, [], 'dat vraagt de app niet elke minuut');
  await straks('2027-01-20', '21:00'); await terug(); assert.deepEqual(daar(), [15, 15]);
});

test('verzet je de quiz op dit toestel, dan gaan de vragen en de films die daarop wachtten meteen mee', async () => {
  await zet('2027-01-20', '18:50', { vragen: [] }); storing(); await plak(true); F.wissel(w.id, 201, () => {}); await rust(200); await straks('2027-01-20', '20:10');
  weerGoed(); await terug(); assert.deepEqual([w.afgezegd_om, ...daar(), wacht()], ['geen-vragen', 0, 0, true]); await openWeek(w); await tikOp('qbTijd', w.id);
  await typ('input', { id: 'qb-dag', value: '2027-01-21' }); await typ('input', { id: 'qb-uur', value: '20:00' }); await drukZeker('qbVerzet'); await rust(400);
  assert.deepEqual([w.afgezegd_om, ...daar(), w.films.at(-1), wacht()], [null, 15, 15, 201, false]); await openWeek(w); staat('Alles staat klaar');
});

test('is er iets bewaard, dan staat er niet meer dat de server niet reageert', async () => {
  const zin = 'De server reageert niet.'; await zet('2027-01-19', '20:00'); storing(); await L.laad(); await overal(WEEK, zin);
  s.log.length = 0; await verander(3, 'vraag', 'Beter 3?'); assert.equal(s.keren('quiz_beheer'), 0, 'zolang het bewaren niet lukt, vraagt hij dat niet elke keer');
  weerGoed(); await verander(4, 'vraag', 'Beter 4?'); assert.deepEqual(daar(), [15, 2]); for (const k of WEEK) { await open(k, { id: w.id }); staatNiet(zin) }
  // en anders kijkt het beheer elke minuut, tot het lukt: bij het overzicht, en bij één week
  for (const [k, naam] of [['quizBeheer', 'quiz_beheer'], ['quizWeek', 'quiz_beheer_week']]) {
    s.stuk = x => (x === naam ? 'voor' : null); await L.laad(); await L.laadWeek(w.id); await open(k, { id: w.id }); staat(zin); wek(); await loop(61_000); staat(zin);
    weerGoed(); await loop(61_000); staatNiet(zin); s.log.length = 0; await loop(5 * 60_000); assert.deepEqual(s.log, [], 'daarna niet meer');
  }
});

test('staat er op het andere toestel weer wat er stond, dan valt er niets te kiezen en gaat je wijziging mee', async () => {
  for (const merkt of [terug, () => L.laadWeek(w.id)]) {   // de app merkt het bij het versturen, of doordat de week weer binnenkomt
    schoon(); closeSheet(); await zet('2027-01-19', '20:00'); storing(); await verander(4, 'vraag', 'Van de telefoon?'); weerGoed(); const was = w.vragen[3];
    w.vragen[3] = { ...was, vraag: 'Van de laptop?' }; await merkt(); await openWeek(w); staat('Welke vragen wil je houden?');
    w.vragen[3] = was; await openWeek(w); await rust(200); staatNiet('welke je wilt houden'); staat('Alles staat klaar');
    assert.equal(w.vragen[3].vraag, 'Van de telefoon?');
  }
});

test('Toch laten doorgaan met een verbetering die niet klopt: elk scherm zegt welke, en dat de spelers de oude krijgen', async () => {
  await zet('2027-01-20', '19:05', { vragen: [] }); await plak(true); assert.equal(w.afgezegd_om, 'geen-vragen'); await verander(10, 'a0', LANG);
  await overal(VRAGEN, 'Vraag 10 klopt nog niet. De spelers krijgen de oude.');
  staat('Laat de quiz toch doorgaan Alle 15 vragen staan er nu. Doorgaan kan tot vandaag 20.00. Vraag 10');
  await verander(10, 'a0', 'kort'); await openWeek(w); staat('Toch laten doorgaan'); staatNiet('klopt nog niet', 'de oude');
});

// ---------- films ----------
const films = () => F.filmsVan(w.id), stand = () => tekst(el('#qb-filmstand').innerHTML).trim(), wacht = () => mem.has('kb-quizfilms');
const openFilms = () => open('qbFilms', { id: w.id }), tik = async (...ids) => { for (const id of ids) await tikOp('qbFilm', id); await rust(200) };
test('vijf films op de server worden er nooit vanzelf minder, maar je mag er zelf een weghalen', async () => {
  await zet('2027-01-19', '20:00', { films: [101, 102, 103, 104, 105] }); await openFilms(); storing(); await tik(101, 102, 103);
  await herstart(); weerGoed(); await terug(); assert.deepEqual([w.films.length, films(), wacht()], [5, [104, 105], true]);
  await overal(WEEK, 'Kies nog 3 films Je keuze wordt pas bewaard als het er vijf zijn. De spelers krijgen de oude.');
  await openFilms(); assert.equal(stand(), 'Kies nog 3 films. Je keuze wordt pas bewaard als het er vijf zijn.');
  await tik(106, 201); assert.equal(stand(), 'Kies nog 1 film. Je keuze wordt pas bewaard als het er vijf zijn.');
  await tik(104); assert.equal(w.films.length, 5, 'ook niet als je er nog een weghaalt'); await tik(202, 203);
  assert.deepEqual([w.films, wacht()], [[105, 106, 201, 202, 203], false]);
  await tik(203); assert.deepEqual([w.films, wacht()], [[105, 106, 201, 202], false]);
});

test('films die er niet meer bij pasten blijven wachten, en dat staat overal met hun titel tot er plek is', async () => {
  await zet('2027-01-17', '18:00', { films: [101], vragen: [] }); await openFilms(); storing(); await tik(102, 103, 104, 105, 106);
  await herstart(); weerGoed(); w.films = [101, 201, 202, 203, 204, 205]; zonderMelding(); await terug();
  assert.deepEqual([w.films, wacht(), melding().trim()], [[101, 201, 202, 203, 204, 205, 102, 103], true, '']);
  const zin = 'Acht is het maximum, en op een ander toestel koos je ook films. Nachtbus 88, De laatste koelkast en Mist staan er nog niet bij.';
  await overal(WEEK, `Haal 3 films weg ${zin} Films kiezen`, 'Films 3 alleen op dit toestel 8 gekozen'); assert.match(await instellingen(), /Haal 3 films weg\./);
  await openFilms(); assert.equal(stand(), 'Haal 3 films weg. ' + zin);
  await tik(301); assert.equal(stand(), 'Haal 3 films weg. ' + zin, 'er kan er niet nog een bij, en er staat waarom');
  storing(); await tik(201); assert.match(stand(), /^Haal 2 films weg\. Acht is het maximum/, 'dat gaat voor op dat het bewaren niet lukte');
  await tik(202, 102); assert.match(stand(), /De server reageert niet/); weerGoed(); await terug();
  assert.deepEqual([w.films, wacht()], [[101, 203, 204, 205, 103, 104, 105, 106], false]);
});

test('horen ze bij een andere week, dan staat dat er in het overzicht bij', async () => {
  await zet('2027-01-19', '20:00'); const later = s.weken[1]; storing(); for (const id of [101, 102, 103]) F.wissel(later.id, id, () => {}); await rust(200);
  await herstart(); weerGoed(); later.films = [201, 202, 203, 204, 205, 206]; dispatch('qbOpen'); await rust(400); assert.equal(later.films.length, 8);
  staat('Haal 1 film weg Voor de quiz over komedies. Acht is het maximum, en op een ander toestel koos je ook films. Kelder zeven staat er nog niet bij.');
  staat('Komedie woensdag 27 januari Nog niet bewaard'); setSetting('taal', 'en'); await open('quizBeheer'); setSetting('taal', 'nl');
  staat('Remove 1 film For the quiz about comedies. Eight is the maximum, and you picked films on another device too. Kelder zeven is not in yet.');
});

test('een film die je weghaalt en die daar nog staat, wacht net zo goed: ook tijdens een poging en na een herstart', async () => {
  const eerlijk = ['Je keuze van films is nog niet bewaard Die staat alleen op dit toestel. De spelers krijgen de oude. Films kiezen',
    'Films 1 wijziging alleen op dit toestel 6 gekozen Vragen'];
  await zet('2027-01-19', '20:00'); await openFilms(); storing(); await tik(101); await overal(WEEK, ...eerlijk); staatNiet('Alles staat klaar');
  const los = houdVast(s, 'quiz_beheer_week'); internet(false); internet(true); await rust(400); await open('quizBeheer'); staat(...eerlijk); await los();
  await herstart(); s.stuk = naam => (naam === 'quiz_zet' ? 'voor' : null); dispatch('qbOpen'); await rust(400); staat(...eerlijk);
  weerGoed(); await terug(); assert.deepEqual([w.films.length, wacht()], [5, false]);
  await open('quizBeheer'); staat('Films 5 gekozen Klaar.'); staatNiet('nog niet bewaard');
});

test('begint de quiz, dan wacht er niets meer. Is hij afgezegd en kan hij nog naar een ander moment, dan wel', async () => {
  const kies = async (...ids) => { storing(); for (const id of ids) F.wissel(w.id, id, () => {}); await rust(200); weerGoed(); assert.ok(wacht()) };
  await zet('2027-01-20', '19:59', { films: [101, 102, 103, 104, 105, 106, 107] }); await kies(201); w.films = [...w.films, 202];   // samen zijn dat er negen
  await straks('2027-01-20', '20:01'); await terug(); assert.deepEqual([w.films.length, wacht()], [8, false]); schoon();
  await zet('2027-01-20', '18:50', { vragen: [] }); await kies(201); await straks('2027-01-20', '20:10'); await terug();
  assert.deepEqual([w.afgezegd_om, wacht()], ['geen-vragen', true]); await opDeLaptopVerzet(); await terug();
  assert.deepEqual([w.films.at(-1), wacht()], [201, false]);
});

test('typ je nog aan een vraag terwijl de quiz begint, dan staat er niet dat hij bewaard wordt', async () => {
  const vul = value => typ('input', { id: 'qb-vraag', value, dataset: { veld: 'vraag' } }), stand = () => tekst(el('#qb-staat').innerHTML);
  await zet('2027-01-20', '19:59'); await open('qbVraag', { id: w.id, i: 3 }); await vul('Kan dit nog?'); assert.equal(stand(), 'Bewaren…'); await loop(2600);
  assert.deepEqual([stand(), w.vragen[3].vraag], ['Bewaard.', 'Kan dit nog?']); await straks('2027-01-20', '20:00'); await vul('En dit ook nog?');
  const LAAT = 'Nog niet bewaard, wel op dit toestel. Dat kan nu niet meer.'; assert.equal(stand(), LAAT); await loop(2600); assert.deepEqual([stand(), w.vragen[3].vraag], [LAAT, 'Kan dit nog?']);
});
