// Het quizbeheer: praten met een winnaar terwijl die ook schrijft, of terwijl het internet hapert. Een bericht gaat er nooit twee keer heen, en wat de
// winnaar schreef en jij nog niet zag, blijft wachten. Ook als je de kaartjes net op dat moment doorgeeft. Tegen een nagebootste server.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  L, back, beeld, denk, druk, drukOp, drukZeker, houdVast, klokOp, loop, melding, open, rust, schoon, staat, staatNiet, tikOp, topS, typ, zonderMelding
} from './hulp/quizbeheerscherm.js';
import { FOUT, WACHT, antwoord, gewonnen, herstart, kies, naarWeek, s, w } from './hulp/quizkaartjes.js';

const { ververs } = await import('../src/features/quizbeheer/doen.js');
beforeEach(schoon); afterEach(() => { document.activeElement = null });
const zinnen = p => p.berichten.map(b => b.tekst).slice(1), veld = () => /<textarea id="qb-antw[^>]*>([^<]*)/.exec(beeld())?.[1];
const typt = (p, value) => typ('input', { dataset: { qbAntwoord: p.id }, value, nextElementSibling: null });
/** De cursor staat in het antwoordveld, en daar staat dit in. */
const inVeld = (p, value) => { document.activeElement = { matches: () => true, dataset: { qbAntwoord: p.id }, value } };
/** Het antwoord van de server op je bericht komt niet aan. */
const kwijt = async (p, zin) => { s.stuk = naam => (naam === 'quiz_stuur' ? 'na' : null); await antwoord(p, zin); s.stuk = null; staat(FOUT) };

test('kwam je bericht aan maar het antwoord niet, dan gaat het geen tweede keer, ook niet als de winnaar er al op reageerde', async () => {
  const p = await gewonnen(); await kwijt(p, 'Welke dag?'); assert.equal(veld(), 'Welke dag?'); s.schrijf(w, 'Zaterdag!'); s.log.length = 0;
  await tikOp('qbStuur', p.id); assert.deepEqual(zinnen(p), ['Welke dag?', 'Zaterdag!']); assert.equal(s.keren('quiz_stuur'), 0);
  staat('Sanne schreef je', 'Zaterdag!'); staatNiet(FOUT); assert.equal(veld(), ''); await antwoord(p, 'Welke dag?'); assert.equal(zinnen(p).length, 3, 'later mag het nog eens');
});

test('ziet de app vanzelf dat je bericht er is, dan gaat het uit het veld, ook als je er nog in staat, en is de fout weg', async () => {
  const p = await gewonnen(); await kwijt(p, 'Welke dag?'); inVeld(p, 'Welke dag?'); s.schrijf(w, 'Zaterdag!'); await ververs();
  assert.equal(veld(), ''); staatNiet(FOUT); staat('Zaterdag!'); document.activeElement = null;
  // en ook als de week intussen dicht was
  schoon(); const q = await gewonnen(); await kwijt(q, 'Welke dag?'); back(); await loop(400); await L.laadWeek(w.id); await naarWeek(); assert.equal(veld(), ''); staatNiet(FOUT);
});

test('kwam het echt niet aan, dan blijft het staan en gaat het de volgende keer wel', async () => {
  const p = await gewonnen(); s.stuk = () => 'voor'; await antwoord(p, 'Welke dag?'); s.stuk = null; await ververs(); staat(FOUT); assert.equal(veld(), 'Welke dag?');
  s.stuk = naam => (naam === 'quiz_beheer_week' ? 'voor' : null); await tikOp('qbStuur', p.id); assert.deepEqual(zinnen(p), [], 'eerst kijken of het er al is');
  s.stuk = null; await tikOp('qbStuur', p.id); assert.deepEqual(zinnen(p), ['Welke dag?']); staatNiet(FOUT); assert.equal(veld(), '');
});

test('een ander bericht met dezelfde woorden is niet dat van jou: van een eerdere keer, of van de winnaar zelf', async () => {
  const p = await gewonnen(); await antwoord(p, 'Top!'); s.schrijf(w, 'Top!'); await ververs(); const mis = async () => { await ververs(); staat(FOUT); assert.equal(veld(), 'Top!') };
  s.stuk = () => 'voor'; await antwoord(p, 'Top!'); s.stuk = null; await mis(); s.schrijf(w, 'Top!'); await mis();
  await tikOp('qbStuur', p.id); assert.equal(p.berichten.filter(b => b.van_fillem && b.tekst === 'Top!').length, 2); assert.equal(veld(), '');
  await antwoord(p, 'Top!'); assert.equal(p.berichten.filter(b => b.van_fillem && b.tekst === 'Top!').length, 2, 'twee keer hetzelfde achter elkaar stuurt de server niet');
  assert.equal(veld(), ''); staatNiet(FOUT);
});

test('typ je al verder terwijl je bericht nog onderweg is, dan gaat alleen het verstuurde uit het veld', async () => {
  for (const [erna, blijft] of [['Welke dag?', ''], ['Welke dag? En hoe laat?', 'En hoe laat?'], ['Toch niet', 'Toch niet'], ['', '']]) {
    schoon(); const p = await gewonnen(), los = houdVast(s, 'quiz_stuur'); antwoord(p, 'Welke dag?'); await rust(200); await typt(p, erna); await los();
    assert.deepEqual(zinnen(p), ['Welke dag?']); assert.equal(veld(), blijft); await tikOp('qbStuur', p.id); assert.deepEqual(zinnen(p).slice(1), blijft ? [blijft] : []);
  }
  // begon je aan iets anders dat toevallig hetzelfde begint, dan blijft dat heel
  schoon(); const p = await gewonnen(), los = houdVast(s, 'quiz_stuur'); antwoord(p, 'Ja'); await rust(200); await typt(p, ''); await typt(p, 'Jammer!'); await los();
  assert.equal(veld(), 'Jammer!');
});

test('schreef de winnaar net voor je antwoord iets wat nog niet op je scherm stond, dan blijft dat wachten', async () => {
  for (const hoe of [null, 'na']) {
    schoon(); const p = await gewonnen(); s.schrijf(w, 'Hoi!'); await ververs(); s.schrijf(w, WACHT);
    if (hoe) { await kwijt(p, 'Hoi Sanne!'); await ververs() } else await antwoord(p, 'Hoi Sanne!');
    assert.deepEqual(zinnen(p), ['Hoi!', WACHT, 'Hoi Sanne!']); staat('Sanne schreef je', WACHT, 'Niets te antwoorden');
    await open('quizBeheer'); staat('Sanne schreef je'); await herstart(); await open('quizBeheer'); staat('Sanne schreef je');   // de server zegt: niets te doen
    await naarWeek(); await kies(1); await druk('qbStuurBeelden'); staat(`Sanne schreef nog: ‘${WACHT}’ Sanne krijgt`);   // 'Hoi!' is wel beantwoord
    await antwoord(p, 'Dat kan!'); staatNiet('schreef je', 'Niets te antwoorden');
    await herstart(); await open('quizBeheer'); staatNiet('schreef je');
  }
});

test('stond alles al op je scherm, dan is je antwoord ook echt het antwoord', async () => {
  const p = await gewonnen(); s.schrijf(w, 'Hoi!'); s.schrijf(w, WACHT); await ververs(); await antwoord(p); staatNiet('schreef je'); await herstart();
  await open('quizBeheer'); staatNiet('schreef je'); s.schrijf(w, 'Fijn!'); await L.laad(); await open('quizBeheer'); staat('Sanne schreef je');
});

test('na het versturen sta je nog in het lege veld: wat de winnaar terugschrijft komt er toch meteen bij', async () => {
  const p = await gewonnen(); await antwoord(p); inVeld(p, ''); s.schrijf(w, 'Fijn!'); await ververs(); staat('Fijn!', 'Sanne schreef je');
  inVeld(p, 'Graag'); s.schrijf(w, 'Tot zaterdag!'); await ververs(); staatNiet('Tot zaterdag!');   // typ je, dan verspringt er niets
});

test('heeft de winnaar net zijn account verwijderd, dan zegt je bericht dat het niet ging', async () => {
  const p = await gewonnen(); s.accountWeg(w, 'sanne'); await L.laadWeek(w.id); zonderMelding(); await antwoord(p); assert.equal(topS().k, 'quizWeek');
  staat('De kaartjes kunnen naar de volgende'); assert.equal(s.keren('quiz_stuur'), 1);
});

// ---------- net voor het doorgeven ----------
/** Sanne reageerde niet op tijd, en de kaartjes kunnen naar Kim. */
async function teLaat() { const p = await gewonnen(0, { ingevuld_op: null }); klokOp('2027-01-29', '09:00'); await L.laad(); await naarWeek(); staat('Geef de kaartjes aan Kim'); return p }
const ZIEK = 'Ik lag in het ziekenhuis. Mag ik hem nog invullen?';

test('schrijft de winnaar net voor je de kaartjes doorgeeft, dan gaan ze nog niet weg: je leest het eerst', async () => {
  const p = await teLaat(); await druk('qbGeefDoor'); denk(); s.schrijf(w, ZIEK); await druk('qbGeefDoor'); assert.equal(s.huidige(w), p);
  staat('Sanne schreef je', 'Tik nogmaals om ze door te geven', `De kaartjes zijn nog niet doorgegeven. Sanne schreef nog: ‘${ZIEK}’`); staatNiet('lukte niet', 'Kim staat op plek 2');
  await druk('qbGeefDoor'); assert.equal(s.huidige(w), p, 'een tik die er meteen achteraan komt telt niet'); denk(); await druk('qbGeefDoor');
  assert.equal(s.huidige(w).wie, 'kim'); staat('Kim krijgt de kaartjes'); staatNiet('schreef je');
});

test('komt haar bericht binnen terwijl de vraag er al staat, dan begint die opnieuw', async () => {
  const p = await teLaat(); await druk('qbGeefDoor'); staat('Tik nogmaals om ze door te geven', 'Kim staat op plek 2'); s.schrijf(w, ZIEK); await ververs();
  staat('Geef de kaartjes aan Kim'); staatNiet('Tik nogmaals'); denk(); await druk('qbGeefDoor'); assert.equal(s.huidige(w), p);
  staat(`Sanne schreef nog: ‘${ZIEK}’ Kim staat op plek 2`);
});

test('deed je de week al dicht, dan gaan ze ook niet weg, en zeggen een melding en het overzicht hoe het zit', async () => {
  const p = await teLaat(); await druk('qbGeefDoor'); denk(); zonderMelding(); const los = houdVast(s, 'quiz_beheer_week'); await druk('qbGeefDoor'); back(); await loop(400);
  s.schrijf(w, ZIEK); await los(); assert.equal(s.huidige(w), p); assert.match(melding(), /De kaartjes zijn niet doorgegeven\. Probeer het zo opnieuw\./);
  await rust(200); staat('Sanne schreef je'); await tikOp('qbWeek', w.id); staat('Sanne schreef je', ZIEK, 'Geef de kaartjes aan Kim'); staatNiet('lukte niet', 'nog niet doorgegeven');
  // lag er alleen een ander venster op, dan staat er bij het terugkomen ook geen fout
  schoon(); await teLaat(); await druk('qbGeefDoor'); denk(); const klaar = houdVast(s, 'quiz_beheer_week'); await druk('qbGeefDoor'); await tikOp('qbSpelers', w.id);
  s.schrijf(w, ZIEK); await klaar(); back(); await loop(400); staat('Sanne schreef je', 'Geef de kaartjes aan Kim'); staatNiet('lukte niet', 'Probeer het zo opnieuw');
});

test('schrijft ze precies op het moment dat ze weggaan, dan blijft dat bericht wachten', async () => {
  const p = await teLaat(); s.stuk = naam => { if (naam === 'quiz_doorgeven') s.schrijf(w, ZIEK, p); return null }; await drukZeker('qbGeefDoor'); s.stuk = null;
  assert.equal(s.huidige(w).wie, 'kim'); assert.match(zinnen(p).at(-1), /niet op tijd ingevuld/); staat('Sanne schreef je', ZIEK);
  await herstart(); await open('quizBeheer'); staat('Sanne schreef je'); await naarWeek(); await drukOp('qb-niets'); staat('Kim krijgt de kaartjes');
});

test('kwam alleen het antwoord op het doorgeven niet aan, dan is het bij de volgende tik gewoon klaar', async () => {
  await teLaat(); s.stuk = naam => (naam === 'quiz_doorgeven' ? 'na' : null); await drukZeker('qbGeefDoor'); s.stuk = null; staat(FOUT); s.log.length = 0;
  await druk('qbGeefDoor'); assert.equal(s.keren('quiz_doorgeven'), 0); assert.equal(w.prijzen.length, 2); staat('Kim krijgt de kaartjes');
  staatNiet('lukte niet', FOUT);
  // en zonder internet gaat er niets weg
  schoon(); const p = await teLaat(); s.stuk = naam => (naam === 'quiz_beheer_week' ? 'voor' : null); await drukZeker('qbGeefDoor'); assert.equal(s.huidige(w), p); staat(FOUT);
});
