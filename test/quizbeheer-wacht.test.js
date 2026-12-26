// Het quizbeheer: wat er vanzelf naar de server gaat, en wat wacht tot Laurens er zelf iets aan doet. Staat er daar een hele lijst, dan wordt die nooit
// vanzelf kleiner: met minder dan vijftien vragen gaat de quiz niet door. En zolang er iets wacht, zeggen de schermen waarom. Tegen een nagebootste server.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  L, V, ams, begin, closeSheet, denk, dispatch, druk, drukZeker, herstart, houdVast, internet, klokOp, loop, open, openWeek, rust, schoon, setSetting, staat,
  staatNiet, tekst, vijftien
} from './hulp/quizbeheerscherm.js';

const { quizBlok } = await import('../src/features/quizbeheer/alles.js'), { nieuweTijden } = await import('../src/features/quizbeheer/tijd.js');
const { verzet } = await import('../src/core/gedeeld/quizbeheer.js');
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

test('staat er op het andere toestel weer wat er stond, dan valt er niets te kiezen en gaat je wijziging mee', async () => {
  await zet('2027-01-19', '20:00'); storing(); await verander(4, 'vraag', 'Van de telefoon?'); weerGoed(); const was = w.vragen[3];
  w.vragen[3] = { ...was, vraag: 'Van de laptop?' }; await terug(); await openWeek(w); staat('Welke vragen wil je houden?');
  w.vragen[3] = was; await openWeek(w); await rust(200); staatNiet('welke je wilt houden'); staat('Alles staat klaar');
  assert.equal(w.vragen[3].vraag, 'Van de telefoon?');
});

test('Toch laten doorgaan met een verbetering die niet klopt: elk scherm zegt welke, en dat de spelers de oude krijgen', async () => {
  await zet('2027-01-20', '19:05', { vragen: [] }); await plak(true); assert.equal(w.afgezegd_om, 'geen-vragen'); await verander(10, 'a0', LANG);
  await overal(VRAGEN, 'Vraag 10 klopt nog niet. De spelers krijgen de oude.');
  staat('Laat de quiz toch doorgaan Alle 15 vragen staan er nu. Doorgaan kan tot vandaag 20.00. Vraag 10');
  await verander(10, 'a0', 'kort'); await openWeek(w); staat('Toch laten doorgaan'); staatNiet('klopt nog niet', 'de oude');
});
