// Het quizbeheer als we niet zeker weten wat er op de server staat: het antwoord raakte kwijt, op een ander toestel veranderde er ook iets, of het staat in
// twee tabbladen open. Dan raakt er niets stil kwijt, en zeggen de schermen het. Tegen een nagebootste server.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  F, L, V, ams, beeld, begin, denk, dispatch, druk, drukZeker, el, herstart, houdVast, klokOp, loop, melding, open, rust, schoon, staat, staatNiet, tekst, tikOp, typ,
  vijftien, vinger, zonderMelding
} from './hulp/quizbeheerscherm.js';
import { mem } from './hulp/browser.js';

const { quizBlok } = await import('../src/features/quizbeheer/alles.js'), { nietVerstuurd, stuurWachtend, waaromWacht } = await import('../src/core/wachten.js');
await import('../src/features/quizbeheer/index.js');
const toestel = await import('../src/features/quizbeheer/toestel.js'), { herteken } = await import('../src/features/quizbeheer/doen.js');
let s, w; const zet = async (...a) => { ({ s, w } = await begin(...a)); await L.laadWeek(w.id) };
beforeEach(schoon);
const storing = () => { s.stuk = () => 'voor' }, weerGoed = () => { s.stuk = null };
/** Bij het versturen valt het bereik weg: het verzoek kwam nog aan, of net niet ('voor'). */
const tunnel = (hoe = 'na') => { let weg = false; s.stuk = naam => { if (weg) return 'voor'; weg = naam === 'quiz_zet'; return weg ? hoe : null } };
/** De app gaat dicht en weer open, met goed bereik. Dan stuurt hij wat er nog wacht, zonder dat er iets van het beheer open is. */
const weerOpen = async () => { await herstart(); weerGoed(); await stuurWachtend(); await rust(400) };
/** Wat er onder een vraag staat, en wat Instellingen over de quiz zegt. */
const onder = async i => { await open('qbVraag', { id: w.id, i }); return tekst(/id="qb-staat"[^>]*>([^<]*)</.exec(beeld())[1]).trim() };
const instellingen = async () => { quizBlok(); await rust(); return tekst(quizBlok()) };
const typVraag = async (i, veld, x) => { V.zetVeld(w.id, i, veld, x); await loop(2600); await rust(200) };
/** Een hele vraag erbij. */
const nieuweVraag = i => { for (const [veld, x] of Object.entries({ vraag: 'Hoort hier niet?', a0: 'a', a1: 'b', a2: 'c', a3: 'd', goed: 1 })) V.zetVeld(w.id, i, veld, x); return typVraag(i, 'bron', 'x') };

// ---------- een ander toestel ----------
test('valt er iets te kiezen, dan zegt elke vraag dat zelf ook, en niet dat hij bewaard is of wordt', async () => {
  const kies = 'Op een ander toestel zijn de vragen ook veranderd. Kies in de lijst welke je wilt houden.';
  for (const eerst of ['open', 'dicht']) {   // bleef de app open, dan lukte het bewaren net niet. Na een herstart weet hij dat niet meer
    schoon(); await zet('2027-01-19', '20:00'); storing(); await typVraag(3, 'vraag', 'Van de telefoon?'); w.vragen[8] = { ...w.vragen[8], vraag: 'Van de laptop?' };
    if (eerst === 'dicht') await herstart(); weerGoed(); await L.laad(); await L.laadWeek(w.id);
    assert.deepEqual([await onder(3), await onder(8)], [kies, kies], eerst); await open('qbVragen', { id: w.id }); staat('Welke vragen wil je houden?', 'Van de laptop?');
  }
  await typVraag(3, 'a0', ''); assert.equal(await onder(3), 'Deze vraag klopt nog niet. Hij staat alleen op dit toestel.', 'dat moet eerst');
  V.haalWeg(w.id, 5); assert.equal(await onder(5), '', 'een lege plek');
});

// ---------- het antwoord raakte kwijt ----------
/** Wat hij per ongeluk doet, hoe hij dat terugdraait, en wat er daarna op de server hoort te staan. */
const HERSTELT = {
  'een zin': { fout: () => typVraag(3, 'vraag', 'Verkeerd?'), terug: () => typVraag(3, 'vraag', 'Voorbeeldvraag 4?'), daar: () => w.vragen[3].vraag, mis: 'Verkeerd?', goed: 'Voorbeeldvraag 4?' },
  'het goede antwoord': { fout: () => typVraag(3, 'goed', 3), terug: () => typVraag(3, 'goed', 1), daar: () => w.vragen[3].goed, mis: 3, goed: 1 },
  'een vraag erbij': {
    o: { vragen: [] }, fout: () => nieuweVraag(3), terug: async () => { V.haalWeg(w.id, 3); await rust(200) }, daar: () => w.vragen.length, mis: 1, goed: 0
  }
};
for (const [naam, { o, fout, terug, daar, mis, goed }] of Object.entries(HERSTELT)) {
  test(`het kwam aan zonder dat de app dat hoorde, en je draait het terug: ${naam}`, async () => {
    await zet('2027-01-18', '14:00', o); tunnel(); await fout(); assert.equal(daar(), mis); await terug();
    assert.equal(nietVerstuurd(), 1, 'daar waarschuwt uitloggen voor'); assert.match(await instellingen(), /Je wijziging is nog niet bewaard\./);
    if (goed) assert.equal(await onder(3), 'Nog niet bewaard, wel op dit toestel. De server reageert niet. Probeer het zo opnieuw.');
    if (goed) assert.equal(await onder(4), 'Bewaard.', 'met deze is niets aan de hand');
    await weerOpen(); assert.equal(daar(), goed); assert.deepEqual([nietVerstuurd(), mem.has('kb-quizvragen')], [0, false]);
    assert.doesNotMatch(await instellingen(), /nog niet bewaard/); if (goed) assert.equal(await onder(3), 'Bewaard.');
  });
}
test('kwam het vorige toch aan, dan gaat wat je daarna typte er meteen achteraan, en staat er niet dat het bewaard wordt terwijl er niets gebeurt', async () => {
  await zet('2027-01-18', '14:00'); tunnel(); await typVraag(3, 'vraag', 'Bijna?'); await typVraag(3, 'vraag', 'Zo is hij goed!'); assert.equal(w.vragen[3].vraag, 'Bijna?');
  weerGoed(); await L.laadWeek(w.id); assert.match(await onder(3), /^Bewa(ren…|ard\.)$/); await rust(200); assert.deepEqual([w.vragen[3].vraag, nietVerstuurd()], ['Zo is hij goed!', 0]);
  assert.equal(await onder(3), 'Bewaard.'); s.log.length = 0; await L.laadWeek(w.id); await rust(200); assert.equal(s.keren('quiz_zet'), 0, 'er wacht niets meer');
  // zit je nog te typen, dan gaat er geen halve zin heen
  V.zetVeld(w.id, 3, 'vraag', 'Zo is hij n'); await L.laadWeek(w.id); await rust(200); assert.equal(s.keren('quiz_zet'), 0); await typVraag(3, 'vraag', 'Zo is hij nog beter!');
  assert.deepEqual([w.vragen[3].vraag, s.keren('quiz_zet')], ['Zo is hij nog beter!', 1]);
  // en haal je er een weg terwijl het bereik wegvalt, dan ligt het daaraan, ook als de week net dan binnenkomt
  const los = houdVast(s, 'quiz_zet'); V.haalWeg(w.id, 14); await rust(200); await L.laadWeek(w.id); s.stuk = naam => (naam === 'quiz_zet' ? 'voor' : null); await los(); await rust(200);
  assert.equal(V.werkStand(w.id).fout, 'server');
});
test('koos je nog niet terwijl het andere toestel zijn wijziging terugdraaide, dan is er niets meer te kiezen, ook met een halve vraag hier', async () => {
  await zet('2027-01-18', '14:00'); await typVraag(3, 'a0', ''); const was = w.vragen[8].vraag; laptop(8, { vraag: 'Van de laptop?' }); await L.laadWeek(w.id);
  await typVraag(3, 'a1', ''); assert.deepEqual([V.werkStand(w.id).fout, V.alleenHier(w.id).wat], ['anders', 'anders']);
  laptop(8, { vraag: was }); await L.laadWeek(w.id); await rust(200); assert.deepEqual([V.werkStand(w.id).fout, V.alleenHier(w.id).wat, V.alleenHier(w.id).mis], [null, 'mis', [4]]);
});
test('ook terwijl het nog onderweg is en je het al terugdraaide, telt het mee', async () => {
  await zet('2027-01-18', '14:00'); const los = houdVast(s, 'quiz_zet'); await typVraag(3, 'goed', 3); V.zetVeld(w.id, 3, 'goed', 1); await loop(600);
  assert.deepEqual([nietVerstuurd(), await onder(3), await onder(4)], [1, 'Bewaren…', 'Bewaard.'], 'gaat de app nu dicht, dan kijkt hij daarna nog eens');
  await open('qbVragen', { id: w.id }); staat('Bewaren…'); staatNiet('staan klaar');
  await los(); await loop(2600); await rust(200); assert.deepEqual([w.vragen[3].goed, nietVerstuurd(), await onder(3)], [1, 0, 'Bewaard.']);
  await open('qbVragen', { id: w.id }); staat('Alle 15 vragen staan klaar');
});
test('veranderde de laptop intussen een andere vraag, dan zie je allebei, en blijft de verkeerde niet stil staan', async () => {
  await zet('2027-01-18', '14:00'); tunnel(); await typVraag(3, 'goed', 3); await typVraag(3, 'goed', 1); w.vragen[8] = { ...w.vragen[8], vraag: 'Van de laptop?' };
  await weerOpen(); assert.equal(w.vragen[3].goed, 3); await open('qbVragen', { id: w.id });
  staat('Welke vragen wil je houden? 2 vragen zijn op een ander toestel anders.', 'Op het andere toestel: Antwoord C is het goede', 'Van de laptop?');
  await drukZeker('qbHoud'); await rust(400); assert.deepEqual([w.vragen[3].goed, nietVerstuurd()], [1, 0]);
});

/** De laptop verandert iets, en dan heeft de telefoon weer bereik. De app merkt het doordat de week binnenkomt, of bij het versturen. */
const MERKT = [() => L.laadWeek(w.id), () => V.alsnog(w.id)], laptop = (i, meer) => { w.vragen[i] = { ...w.vragen[i], ...meer } };
test('valt er na een kwijtgeraakt antwoord niets te kiezen, dan vraagt de app ook niets', async () => {
  for (const merkt of MERKT) for (const terug of [false, true]) {
    schoon(); await zet('2027-01-18', '14:00'); tunnel(terug ? 'voor' : 'na'); await typVraag(3, 'vraag', 'Van de telefoon?');
    if (terug) await typVraag(3, 'vraag', 'Voorbeeldvraag 4?');   // dit kwam nooit aan, en hij draaide het zelf terug
    laptop(8, { vraag: 'Van de laptop?' }); weerGoed(); await merkt(); await rust(200); const zin = terug ? 'Voorbeeldvraag 4?' : 'Van de telefoon?';
    assert.deepEqual([V.werkStand(w.id).anders, V.vraagOp(w.id, 3).vraag, V.vraagOp(w.id, 8).vraag, w.vragen[3].vraag, nietVerstuurd()], [false, zin, 'Van de laptop?', zin, 0]);
  }
  for (const merkt of MERKT) {   // en een vraag erbij die daar nooit aankwam, en die je hier weer weghaalde
    schoon(); await zet('2027-01-18', '14:00', { vragen: vijftien().slice(0, 9) }); tunnel('voor'); await nieuweVraag(9); V.haalWeg(w.id, 9); await rust(200); laptop(8, { vraag: 'Van de laptop?' });
    weerGoed(); await merkt(); await rust(200); assert.deepEqual([V.werkStand(w.id).anders, V.vraagOp(w.id, 8).vraag, w.vragen.length, nietVerstuurd()], [false, 'Van de laptop?', 9, 0]);
  }
});
test('bouwde de laptop verder op de vraag die hier al terug was gezet, of staat er daar een die hier weg is, dan kies je wel', async () => {
  for (const merkt of MERKT) {
    schoon(); await zet('2027-01-18', '14:00'); tunnel(); await typVraag(3, 'goed', 3); await typVraag(3, 'goed', 1); laptop(3, { vraag: 'Van de laptop?' });
    weerGoed(); await merkt(); await rust(200); await open('qbVragen', { id: w.id }); staat('Welke vraag wil je houden?', 'Op het andere toestel: Van de laptop?');
    assert.deepEqual([V.vraagOp(w.id, 3).goed, w.vragen[3].goed], [1, 3]); schoon();
    await zet('2027-01-18', '14:00', { vragen: vijftien().slice(0, 9) }); tunnel(); await nieuweVraag(9); V.haalWeg(w.id, 9); await rust(200); laptop(8, { vraag: 'Van de laptop?' });
    weerGoed(); await merkt(); await rust(200); await open('qbVragen', { id: w.id }); staat('Welke vragen wil je houden?', 'Hoort hier niet?', 'Van de laptop?'); schoon();
    // hij kwam daar aan, en schoof op omdat de laptop er een tussenuit haalde: dan komt hij hier niet stil terug
    await zet('2027-01-18', '14:00', { vragen: vijftien().slice(0, 9) }); tunnel(); await nieuweVraag(9); V.haalWeg(w.id, 9); await rust(200); w.vragen.splice(1, 1);
    weerGoed(); await merkt(); await rust(200); assert.ok(V.werkStand(w.id).anders); await open('qbVragen', { id: w.id }); staat('Welke vragen wil je houden?', 'Hoort hier niet?'); schoon();
    await zet('2027-01-18', '14:00'); storing(); V.haalWeg(w.id, 4); await rust(200); laptop(8, { vraag: 'Van de laptop?' });   // en eentje die je zonder bereik weghaalde
    weerGoed(); await merkt(); await rust(200); await open('qbVragen', { id: w.id }); staat('Welke vragen wil je houden?', 'Voorbeeldvraag 5?', 'Van de laptop?');
  }
});
test('typte je op allebei hetzelfde, dan is het bewaard zonder dat je iets merkt', async () => {
  for (const merkt of MERKT) {
    schoon(); await zet('2027-01-19', '20:00'); storing(); await typVraag(3, 'vraag', 'Zelfde?'); laptop(3, { vraag: 'Zelfde?' }); weerGoed(); s.log.length = 0;
    await merkt(); await rust(200); assert.deepEqual([V.werkStand(w.id).anders, nietVerstuurd(), s.keren('quiz_zet'), await onder(3)], [false, 0, 0, 'Bewaard.']);
  }
});
test('een vraag tussen de andere kwam er niet, en je haalt hem weer weg: dan blijft alles op zijn plek', async () => {
  await zet('2027-01-18', '14:00', { vragen: vijftien().slice(0, 4) }); await V.haalWeg(w.id, 1); tunnel('voor'); await nieuweVraag(1); V.haalWeg(w.id, 1); await rust(200);
  assert.equal(nietVerstuurd(), 1); weerGoed(); await V.alsnog(w.id); await rust(200); assert.deepEqual([w.vragen.length, nietVerstuurd()], [3, 0]);
  assert.deepEqual([await onder(0), await onder(1), await onder(2), await onder(3), V.vraagOp(w.id, 3).vraag], ['Bewaard.', '', 'Bewaard.', 'Bewaard.', 'Voorbeeldvraag 4?']);
});
test('draai je je eigen wijziging terug, dan valt er niets meer te kiezen', async () => {
  await zet('2027-01-19', '20:00'); storing(); await typVraag(3, 'vraag', 'Van de telefoon?'); laptop(8, { vraag: 'Van de laptop?' }); weerGoed(); await L.laadWeek(w.id);
  await open('qbVragen', { id: w.id }); staat('Welke vragen wil je houden?'); await typVraag(3, 'vraag', 'Voorbeeldvraag 4?'); assert.equal(await onder(3), 'Bewaard.');
  await open('qbVragen', { id: w.id }); staat('Alle 15 vragen staan klaar', 'Van de laptop?'); assert.deepEqual([w.vragen[8].vraag, nietVerstuurd()], ['Van de laptop?', 0]); schoon();
  // ook na het verzetten: wat de spelers al zagen, komt daarmee niet terug
  await zet('2027-01-19', '20:00', { vragen: vijftien().map((v, i) => ({ ...v, geschrapt: i < 3 })) }); const er = () => [V.werkStand(w.id).anders, V.vraagLijst(w.id).length, V.vraagOp(w.id, 8).vraag];
  await nieuweVraag(0); laptop(8, { vraag: 'Van de laptop?' }); await L.laadWeek(w.id); assert.deepEqual(er(), [true, 13, 'Voorbeeldvraag 9?']);
  V.haalWeg(w.id, 0); await rust(200); assert.deepEqual(er(), [false, 12, 'Van de laptop?']);
});

test('veranderde de laptop juist de vraag die je hier terugdraait, dan kies je wel, want hij is daar echt anders', async () => {
  const goed = () => [V.werkStand(w.id).anders, V.vraagOp(w.id, 3).goed, w.vragen[3].goed], kies = 'Op een ander toestel zijn de vragen ook veranderd. Kies in de lijst welke je wilt houden.';
  const botst = async () => {
    schoon(); await zet('2027-01-19', '20:00'); storing(); await typVraag(3, 'goed', 3); laptop(3, { goed: 4 }); weerGoed(); await L.laadWeek(w.id); await onder(3); await tikOp('qbGoed', 1); await loop(2600); await rust(200);
  };
  await botst(); assert.deepEqual([goed(), tekst(el('#qb-staat').innerHTML), nietVerstuurd()], [[true, 1, 4], kies, 1]); await L.laadWeek(w.id); await rust(200); assert.deepEqual(goed(), [true, 1, 4], 'ook als de week nog eens binnenkomt');
  assert.match(await instellingen(), /Welke vragen wil je houden\?/); await open('qbVragen', { id: w.id }); staat('Welke vraag wil je houden?', 'Op het andere toestel: Antwoord D is het goede');
  await drukZeker('qbHoud'); await rust(400); assert.deepEqual([goed(), nietVerstuurd()], [[false, 1, 1], 0]);
  await botst(); await open('qbVragen', { id: w.id }); await drukZeker('qbNieuwste'); assert.deepEqual([goed(), nietVerstuurd()], [[false, 4, 4], 0]);
  // draait de laptop hem ook terug, dan valt er niets meer te kiezen. Een volgende keer begint het opnieuw: dan veranderde je hier nog niets
  await botst(); laptop(3, { goed: 1 }); await L.laadWeek(w.id); await rust(200); assert.deepEqual([goed(), nietVerstuurd()], [[false, 1, 1], 0]);
  laptop(3, { goed: 2 }); await L.laadWeek(w.id); assert.deepEqual(goed(), [false, 2, 2]);
  await typVraag(5, 'a0', ''); laptop(3, { goed: 4 }); await L.laadWeek(w.id); assert.equal(V.werkStand(w.id).anders, true); await typVraag(5, 'a0', 'goed 6'); assert.deepEqual([goed(), nietVerstuurd()], [[false, 4, 4], 0]);
  // en plak je de oude terug in plaats van hem aan te tikken, dan is het net zo
  schoon(); await zet('2027-01-19', '20:00'); const { film_id: filmId, ...oud } = w.vragen[3]; storing(); await typVraag(3, 'goed', 3); laptop(3, { goed: 4 }); weerGoed(); await L.laadWeek(w.id);
  await V.neemOver(w.id, { echt: true, vragen: [{ ...oud, film: '', filmId, nr: 4 }] }, []); await rust(200); assert.deepEqual(goed(), [true, 1, 4]);
});
test('neemt de app de vragen van het andere toestel over, dan staat ook in het venster dat je open hebt de nieuwe', async () => {
  await zet('2027-01-19', '20:00'); storing(); await typVraag(3, 'goed', 3); laptop(8, { vraag: 'Van de laptop?' }); weerGoed(); await L.laadWeek(w.id); await onder(3); await tikOp('qbGoed', 1);
  await tikOp('qbNaar', 8); staat('Voorbeeldvraag 9?'); await rust(400); await loop(2600); staat('Van de laptop?', 'Bewaard.'); staatNiet('Voorbeeldvraag 9?');
  // is je eigen vraag bewaard, ook een nieuwe, dan worden de velden niet vervangen terwijl je bezig bent
  schoon(); await zet('2027-01-18', '14:00', { vragen: [] }); await open('qbVraag', { id: w.id, i: 0 }); const was = beeld();
  for (const [veld, value] of Object.entries({ vraag: 'Hoe heet hij?', a0: 'a', a1: 'b', a2: 'c', a3: 'd' })) await typ('input', { id: 'qb-' + veld, value, dataset: { veld } });
  await tikOp('qbGoed', 1); await loop(2600); await rust(200); assert.deepEqual([w.vragen.length, tekst(el('#qb-staat').innerHTML), beeld() === was], [1, 'Bewaard.', true]);
});
/** Je hebt vraag 4 open, met de cursor in een veld. Dan verandert de laptop hem, en de week komt binnen. */
const NIEUW = { vraag: 'Van de laptop?', antwoorden: ['Anna', 'Bob', 'Carla', 'Dirk'], goed: 2, niveau: 'moeilijk' }, daar = () => Object.fromEntries(Object.keys(NIEUW).map(k => [k, w.vragen[3][k]]));
const inVeld = (veld, value) => { document.activeElement = { matches: () => true, dataset: { veld }, value } }, typIn = (veld, value) => typ('input', { id: 'qb-' + veld, value, dataset: { veld } });
const verandert = async (i = 3) => { laptop(i, NIEUW); await L.laadWeek(w.id); await rust() }, bewaard = async () => { await loop(2600); await rust(200) };
test('verandert de laptop de vraag die je open hebt, dan staat die er meteen, en bewaar je nooit een mengsel van de twee', async () => {
  try {
    await zet('2027-01-18', '14:00'); await onder(3); inVeld('vraag', 'Voorbeeldvraag 4?'); await verandert(); staat('Van de laptop?', 'Anna', 'Dirk'); staatNiet('Voorbeeldvraag 4?', 'goed 4');
    await typIn('vraag', 'Van de laptop, met iets erbij?'); await bewaard(); assert.deepEqual(daar(), { ...NIEUW, vraag: 'Van de laptop, met iets erbij?' }); schoon();
    // typte je er zelf net iets bij, dan blijft dat staan, en kies je
    await zet('2027-01-18', '14:00'); await onder(3); inVeld('vraag', 'Voorbeeldvraag vier?'); await typIn('vraag', 'Voorbeeldvraag vier?'); const was = beeld(); await verandert();
    assert.equal(beeld(), was); await typIn('vraag', 'Voorbeeldvraag vier!'); await bewaard(); assert.deepEqual([V.werkStand(w.id).anders, V.vraagOp(w.id, 3).vraag, daar()], [true, 'Voorbeeldvraag vier!', NIEUW]);
  } finally { document.activeElement = null }
});
test('ligt je vinger nog op de oude vraag, dan telt die tik niet, en staat daarna de nieuwe er', async () => {
  await zet('2027-01-18', '14:00'); await onder(3); const was = beeld(); vinger('pointerdown'); await verandert(); assert.equal(beeld(), was, 'onder een vinger verandert er niets');
  for (let i = 0; i < 2; i++) { await tikOp('qbGoed', 4); await tikOp('qbNiveau', 'makkelijk'); await typIn('a0', 'oud'); await typ('change', { id: 'qb-film', value: '102' }) }
  vinger('pointerup'); await loop(200); staat('Van de laptop?', 'Anna');
  await bewaard(); assert.deepEqual([daar(), V.vraagOp(w.id, 3).goed, nietVerstuurd()], [NIEUW, 2, 0]); await tikOp('qbGoed', 4); await bewaard(); assert.equal(w.vragen[3].goed, 4, 'daarna gewoon wel'); schoon();
  // 'Tik nogmaals' ging over de vraag die er stond
  await zet('2027-01-18', '14:00'); await onder(3); await druk('qbVraagWeg'); staat('Tik nogmaals'); await verandert(); staat('Van de laptop?'); staatNiet('Tik nogmaals'); schoon();
  // verandert er daar een andere vraag, dan blijven je velden zoals ze zijn, ook met een spatie aan het eind
  await zet('2027-01-18', '14:00'); await onder(3); const zo = beeld(); await typIn('vraag', 'Voorbeeldvraag 4, of'); await bewaard(); await typIn('vraag', 'Voorbeeldvraag 4, of '); await verandert(8);
  assert.equal(beeld(), zo); await typIn('vraag', 'Voorbeeldvraag 4, of 5?'); await bewaard(); assert.deepEqual([w.vragen[3].vraag, w.vragen[8].vraag], ['Voorbeeldvraag 4, of 5?', 'Van de laptop?']);
});
test('zet de laptop de vraag terug zoals hij was toen je hem opende, dan staat dat er ook, en niet meer wat je zelf typte', async () => {
  // wat je typt of aantikt staat wel in het veld, maar niet in de html waar het scherm mee vergelijkt
  await zet('2027-01-18', '14:00'); await onder(3); const was = beeld(), getypt = () => { el('#panel').innerHTML = was.replace('Voorbeeldvraag 4?', 'Van de telefoon?') };
  await typIn('vraag', 'Van de telefoon?'); getypt(); await bewaard(); assert.equal(w.vragen[3].vraag, 'Van de telefoon?'); staat('Van de telefoon?');
  laptop(3, { vraag: 'Voorbeeldvraag 4?' }); await L.laadWeek(w.id); await rust(); assert.equal(beeld(), was);
});
test('stond er \'Tik nogmaals\' en verandert er daarna nog iets, dan begint de vraag opnieuw: je bevestigt nooit iets wat je niet zag', async () => {
  for (const act of ['qbHoud', 'qbNieuwste']) {
    schoon(); await zet('2027-01-18', '14:00'); storing(); await typVraag(3, 'vraag', 'Van de telefoon?'); laptop(8, { vraag: 'Van de laptop?' }); weerGoed(); await L.laadWeek(w.id); await open('qbVragen', { id: w.id });
    await druk(act); staat('Tik nogmaals'); await L.laadWeek(w.id); await rust(); staat('Tik nogmaals'); laptop(9, { vraag: 'Ook van de laptop?' }); await L.laadWeek(w.id); await rust();
    staat('Ook van de laptop?'); staatNiet('Tik nogmaals'); denk(); await druk(act); assert.equal(V.werkStand(w.id).anders, true); denk(); await druk(act); assert.equal(V.werkStand(w.id).anders, false);
  }
});
test('begint de quiz net tussen je twee tikken, dan betekent de knop iets anders, en begint die vraag ook opnieuw', async () => {
  const begin20 = async knop => { await zet('2027-01-20', '19:59', { speel: true }); await open('quizBeheer'); await tikOp('qbWeek', w.id); await knop(); denk() };
  const nooit = naam => assert.equal(s.keren(naam), 0), af = () => druk('qbAf'), verzet = async () => { await tikOp('qbTijd', w.id); await typ('input', { id: 'qb-dag', value: '2027-01-21' }); await druk('qbVerzet') };
  for (const teken of [false, true]) {   // ook als het scherm nog niet bijgewerkt was
    const start = async () => { if (teken) await loop(90_000); else klokOp('2027-01-20', '20:01') };
    await begin20(af); staat('Tik nogmaals om af te zeggen'); await start(); if (teken) { staat('Quiz ongeldig verklaren'); staatNiet('Tik nogmaals') }
    dispatch('qbAf'); await rust(); nooit('quiz_zeg_af'); staat('Tik nogmaals om hem ongeldig te verklaren'); denk(); await af(); assert.equal(w.afgezegd_om, 'zelf'); schoon();
    await begin20(verzet); staat('Tik nogmaals om te verzetten'); await start(); if (teken) { staat('Alle antwoorden gaan weg'); staatNiet('Tik nogmaals') }
    dispatch('qbVerzet'); await rust(); nooit('quiz_verzet'); staat('Tik nogmaals: alle antwoorden gaan weg'); denk(); await druk('qbVerzet'); assert.equal(s.keren('quiz_verzet'), 1); schoon();
  }
});
test('plak je iets, en zet de laptop intussen ook op een andere plek iets neer, dan zie je eerst dat er meer vervangen wordt', async () => {
  const vraag = n => `Vraag ${n}: Geplakt ${n}?\nA: a\nB: b\nC: c\nD: d\nFilm: Maanpost\nBron: het script\nNiveau: makkelijk`, gelezen = () => tekst(el('#qb-gelezen').innerHTML);
  await zet('2027-01-18', '14:00', { vragen: vijftien().slice(0, 11) }); await L.laadWeek(w.id); await open('qbPlak', { id: w.id, tekst: '' }); await typ('input', { id: 'qb-tekst', value: `${vraag(11)}\n\n${vraag(12)}` });
  await loop(300); dispatch('qbNeemOver'); await rust(); assert.match(gelezen(), /Tik nogmaals: 1 vraag wordt vervangen/); denk();
  w.vragen.push({ ...vijftien()[11], vraag: 'Van de laptop?' }); await L.laadWeek(w.id); herteken(); staat('Bewaar 2 vragen'); staatNiet('Tik nogmaals'); dispatch('qbNeemOver'); await rust(); assert.equal(s.keren('quiz_zet'), 0);
  assert.match(gelezen(), /Tik nogmaals: 2 vragen worden vervangen/); denk(); dispatch('qbNeemOver'); await rust(200); assert.deepEqual(w.vragen.slice(10).map(v => v.vraag), ['Geplakt 11?', 'Geplakt 12?']);
});

// ---------- precies tegelijk ----------
/** Tussen het kijken en het bewaren van dit toestel bewaart de laptop nog iets: wat() = {films}, {vragen} of een heel verzoek. n = zo vaak. */
const tussendoor = (wat, n = 1) => {
  let laptop = false; s.wacht = async naam => { if (naam === 'quiz_zet' && !laptop && n-- > 0) { laptop = true; await s.client.rpc('quiz_zet', { quiz: w.id, ...wat() }); laptop = false } };
};
const metVraag = (nr, vraag) => () => ({ vragen: w.vragen.map(v => (v.nr === nr ? { ...v, vraag } : v)) }), metFilm = id => () => ({ films: [...w.films, id] });
test('bewaart de laptop iets net nadat dit toestel keek, dan gaat dat niet stil verloren', async () => {
  await zet('2027-01-18', '14:00'); tussendoor(metVraag(8, 'Van de laptop?')); await typVraag(0, 'vraag', 'Van de telefoon?');
  assert.deepEqual([w.vragen[0].vraag, w.vragen[7].vraag], ['Voorbeeldvraag 1?', 'Van de laptop?']); await open('qbVragen', { id: w.id }); staat('Van de laptop?', 'Van de telefoon?');
  await drukZeker('qbHoud'); await rust(400); assert.deepEqual([w.vragen[0].vraag, w.vragen[7].vraag, nietVerstuurd()], ['Van de telefoon?', 'Voorbeeldvraag 8?', 0], 'dit koos je zelf');
  tussendoor(metVraag(1, 'Nog beter?')); await typVraag(0, 'vraag', 'Nog beter?'); assert.deepEqual([w.vragen[0].vraag, V.werkStand(w.id).anders, nietVerstuurd()], ['Nog beter?', false, 0], 'allebei hetzelfde');
});
test('veranderde er op de laptop net iets waar jij niet aan zit, dan merk je er niets van', async () => {
  await zet('2027-01-18', '14:00', { films: [101, 102, 103, 104] }); tussendoor(metFilm(201)); await typVraag(0, 'vraag', 'Van de telefoon?');
  assert.deepEqual([w.vragen[0].vraag, w.films, V.werkStand(w.id).anders, await onder(0)], ['Van de telefoon?', [101, 102, 103, 104, 201], false, 'Bewaard.']);
  await open('qbFilms', { id: w.id }); tussendoor(metFilm(202)); await tikOp('qbFilm', 105); await rust(400); assert.deepEqual(w.films, [101, 102, 103, 104, 201, 202, 105], 'je film komt erbij, en die van de laptop blijft');
  tussendoor(metFilm(203)); await tikOp('qbFilm', 101); await rust(400); assert.deepEqual(w.films, [102, 103, 104, 201, 202, 105, 203]);
  tussendoor(metVraag(3, 'Van de laptop?')); await tikOp('qbFilm', 101); await rust(400); assert.deepEqual([w.films.length, w.vragen[2].vraag, nietVerstuurd()], [8, 'Van de laptop?', 0]);
});
test('blijft er op de laptop steeds net iets veranderen, dan gaat het een minuut later vanzelf nog eens, of eerder als je tikt, en ook na een herstart', async () => {
  const zin = 'Op een ander toestel veranderde net ook iets. Probeer het opnieuw.', heenEnWeer = () => ({ films: w.films.includes(106) ? w.films.filter(id => id !== 106) : [...w.films, 106] });
  const regel = () => tekst(el('#qb-filmstand').innerHTML), geenReden = () => assert.equal(waaromWacht(), '', 'bij het uitloggen hoef jij hier niets voor te doen');
  for (const hoe of ['tik', 'wacht', 'herstart']) {
    schoon(); await zet('2027-01-18', '14:00', { films: [101, 102, 103, 104, 105, 106, 201] }); s.log.length = 0; tussendoor(heenEnWeer, 3); await typVraag(0, 'vraag', 'Van de telefoon?');
    assert.deepEqual([s.keren('quiz_zet'), w.vragen[0].vraag], [6, 'Voorbeeldvraag 1?'], 'drie van de laptop, drie van hier'); await open('qbVragen', { id: w.id }); staat(zin); geenReden();
    if (hoe === 'tik') await druk('qbBewaar'); await (hoe === 'herstart' ? weerOpen() : rust(400)); if (hoe === 'wacht') { await loop(61_000); await rust(400) }
    assert.deepEqual([w.vragen[0].vraag, nietVerstuurd()], ['Van de telefoon?', 0], hoe); await open('qbVragen', { id: w.id }); staatNiet(zin);
    await open('qbFilms', { id: w.id }); tussendoor(metVraag(3, 'Van de laptop?'), 3); await tikOp('qbFilm', 101); await rust(400); assert.match(regel(), /veranderde net ook iets/); assert.ok(w.films.includes(101)); geenReden();
    if (hoe === 'tik') dispatch('qbFilmsNog'); await (hoe === 'herstart' ? weerOpen() : rust(400)); if (hoe === 'wacht') { await loop(61_000); await rust(400) }
    assert.deepEqual([w.films.includes(101), nietVerstuurd()], [false, 0], hoe + ', de films'); await open('qbFilms', { id: w.id }); assert.doesNotMatch(regel(), /veranderde net ook iets/);
  }
});
test('komt een verzoek waar je geen antwoord op kreeg pas veel later aan, dan verandert het niets meer', async () => {
  let mee; const onderweg = () => { s.stuk = (naam, a) => { if (naam !== 'quiz_zet') return null; mee = structuredClone(a); return 'voor' } };   // weg van dit toestel, en nog niet aangekomen
  await zet('2027-01-18', '14:00'); onderweg(); await typVraag(0, 'vraag', 'Bedacht?'); weerGoed(); await typVraag(0, 'vraag', 'Voorbeeldvraag 1?'); assert.equal(await onder(0), 'Bewaard.', 'je draaide het terug');
  assert.equal((await s.client.rpc('quiz_zet', mee)).error.message, 'tussendoor'); assert.equal(w.vragen[0].vraag, 'Voorbeeldvraag 1?');
  // ook niet precies tussen het kijken en het bewaren van wat je daarna typte, en dan valt er niets te kiezen: het was van jezelf
  onderweg(); await typVraag(0, 'vraag', 'Eerst dit?'); weerGoed(); tussendoor(() => mee); await typVraag(0, 'vraag', 'Toch dit?');
  assert.deepEqual([w.vragen[0].vraag, V.werkStand(w.id).anders, nietVerstuurd(), await onder(0)], ['Toch dit?', false, 0, 'Bewaard.']);
});

// ---------- de quiz is verzet ----------
test('kwam na het verzetten alleen het overzicht binnen, dan tellen vragen die de spelers al zagen niet stil weer mee', async () => {
  const tellen = () => w.vragen.filter(v => !v.geschrapt).length, t = (dag, tijd) => new Date(ams(dag, tijd)).toISOString();
  for (const vanzelf of [false, true]) {   // vanzelf: vlak voor de start veranderde je nog iets zonder bereik
    schoon(); await zet('2027-01-20', '19:58'); await open('qbVragen', { id: w.id }); if (vanzelf) { storing(); await typVraag(4, 'bron', 'https://voorbeeld.example/beter') }
    klokOp('2027-01-20', '20:12'); weerGoed(); w.vragen.forEach(v => { v.gezien = true });
    const tijden = { start_op: t('2027-01-21', '20:00'), uitslag_op: t('2027-01-22', '12:00'), sluit_op: t('2027-01-22', '23:59') };
    await s.client.rpc('quiz_verzet', { quiz: w.id, tijden }); assert.equal(tellen(), 0);   // op de laptop
    s.stuk = naam => (naam === 'quiz_beheer_week' ? 'voor' : null); await L.laad(); weerGoed(); if (vanzelf) await V.alsnog(w.id); else await typVraag(0, 'vraag', 'Een nieuwe vraag 1?');
    await rust(400); assert.equal(tellen(), 0); await open('qbVragen', { id: w.id }); staat('Nog 14 nieuwe vragen'); staatNiet('staan klaar');
    for (let i = 0; i < 15; i++) {   // en zijn het er weer vijftien, dan gaan ze gewoon mee
      if (V.standVan(V.plekken(w.id)[i]) === 'leeg') for (const [veld, x] of Object.entries({ vraag: `Nieuw ${i}?`, a0: 'a', a1: 'b', a2: 'c', a3: 'd', goed: 1 })) V.zetVeld(w.id, i, veld, x);
    }
    await typVraag(14, 'bron', 'x'); await rust(400); assert.deepEqual([tellen(), nietVerstuurd()], [15, 0]); await open('qbVragen', { id: w.id }); staat('Alle 15 vragen staan klaar');
  }
});

// ---------- twee tabbladen ----------
test('het beheer in twee tabbladen: het ene haalt niet weg wat het andere net neerzette', async () => {
  const B = await import('../src/features/quizbeheer/toestel.js?tab=2'), zegt = wat => B.naarToestel('vragen', [[toestel.sleutel(w.id), wat]]), klaar = () => zegt(false);
  await zet('2027-01-17', '14:00', { vragen: [] }); await typVraag(0, 'vraag', 'Wie is de'); klaar(); assert.equal(nietVerstuurd(), 1, 'dat tabblad weet niets van deze vraag');
  zegt({ plekken: [], n: 0, mee: false }); assert.equal(nietVerstuurd(), 1, 'ook niet als het alleen nog onthoudt welke plek er leeg is');
  await herstart(); await L.laad(); await L.laadWeek(w.id); assert.equal(V.vraagOp(w.id, 0).vraag, 'Wie is de');
  const lees = () => B.vanToestel('vragen', toestel.sleutel(w.id)); lees(); await typVraag(0, 'vraag', 'Wie is de dader'); klaar(); assert.equal(nietVerstuurd(), 1, 'hier kwam er nog iets bij');
  zegt({ plekken: [], n: 2, mee: false }); assert.equal(nietVerstuurd(), 2, 'typte je daar ook, dan telt het laatste');
  klaar(); assert.equal(nietVerstuurd(), 0, 'wat dat tabblad zelf neerzette en bewaarde, mag weg'); await typVraag(0, 'vraag', 'Wie is'); lees(); klaar(); assert.equal(nietVerstuurd(), 0, 'en wat het las ook');
});

// ---------- een halve storing ----------
test('lukt alleen het overzicht niet, dan blijft de app niet vragen. Is er iets bewaard, dan vraagt hij het nog eens', async () => {
  const vragen = vijftien().map(({ film_id: filmId, ...v }, i) => ({ ...v, vraag: `Nieuw ${i + 1}?`, film: '', filmId, nr: i + 1, bron: i === 6 ? '' : v.bron, antwoorden: i === 6 ? ['a', 'a', 'b', 'c'] : v.antwoorden }));
  const half = () => { s.stuk = naam => (naam === 'quiz_beheer' ? 'voor' : null) }, keer = () => [s.keren('quiz_beheer'), s.keren('quiz_beheer_week')];
  await zet('2027-01-18', '14:00'); await V.neemOver(w.id, { echt: true, vragen }, []); await rust(200); assert.equal(V.werkStand(w.id).fout, 'te-weinig'); await open('qbVragen', { id: w.id });
  half(); await L.laad(); assert.equal(L.stand().fout, 'server'); s.log.length = 0; await L.laadWeek(w.id); await rust(4000); assert.deepEqual(keer(), [0, 2], 'de week, en of het nu wel kan');
  s.log.length = 0; await typVraag(6, 'a1', 'd'); await rust(400); assert.equal(w.vragen[6].vraag, 'Nieuw 7?'); assert.equal(keer()[0], 1); assert.equal(L.stand().fout, 'server');
  await rust(4000); assert.equal(keer()[0], 1); await open('qbFilms', { id: w.id }); s.log.length = 0; await tikOp('qbFilm', 106); await rust(4000); assert.deepEqual([w.films.length, keer()[0]], [5, 1], 'ook na een film');
  s.stuk = naam => (['quiz_beheer', 'quiz_zet'].includes(naam) ? 'voor' : null); s.log.length = 0; await tikOp('qbFilm', 106); await rust(4000); assert.deepEqual([w.films.length, keer()[0]], [5, 0], 'maar niet als die er niet kwam');
  weerGoed(); await typVraag(6, 'a1', 'e'); await rust(400); assert.equal(L.stand().fout, null);
});

// ---------- de server zegt nee ----------
test('verbeterde je zonder bereik nog iets, en was de quiz al begonnen toen het weer kon, dan hoor je dat het niet meetelt', async () => {
  const laat = 'De quiz was al begonnen. Je laatste wijziging telt niet mee.';
  for (const [hoe, wat] of [['voor', laat], ['na', '']]) {   // 'na': hij kwam nog wel op tijd aan, alleen het antwoord niet
    await zet('2027-01-20', '19:55'); tunnel(hoe); await typVraag(3, 'a0', 'Het goede antwoord'); V.zetVeld(w.id, 6, 'a0', 'Het goede antwoord'); if (hoe === 'na') V.zetVeld(w.id, 6, 'a0', 'goed 7');
    await loop(300); klokOp('2027-01-20', '20:05'); await weerOpen(); assert.equal(melding(), wat); assert.equal(w.vragen[3].antwoorden[0], hoe === 'na' ? 'Het goede antwoord' : 'goed 4'); assert.equal(nietVerstuurd(), 0);
    zonderMelding(); await L.laadWeek(w.id); await rust(); assert.equal(melding(), '', 'je hoort het één keer');
  }
  for (const af of ['zelf', null]) {   // ging hij toch niet door, dan maakt het niet uit. En veranderde je niets, dan hoor je ook niets
    await zet('2027-01-20', '18:55'); if (af) { tunnel('voor'); await typVraag(3, 'a0', 'Het goede antwoord') } w.afgezegd_om = af;
    klokOp('2027-02-20', '20:05'); await weerOpen(); await L.laadWeek(w.id); await rust(); assert.equal(melding(), '');
  }
});
test('koos je zonder bereik nog een film, en was de quiz al begonnen toen het weer kon, dan hoor je dat ook', async () => {
  const laat = 'De quiz was al begonnen. Je laatste wijziging telt niet mee.', FILMS = [101, 102, 103, 104, 105, 106];
  for (const [hoe, wat] of [['voor', laat], ['na', ''], ['zelf', '']]) for (const app of ['dicht', 'open']) {   // 'na': hij kwam nog wel op tijd aan. 'zelf': de quiz ging toch niet door
    schoon(); await zet('2027-01-20', '19:55', { films: FILMS }); await open('qbFilms', { id: w.id }); tunnel(hoe === 'na' ? 'na' : 'voor'); await tikOp('qbFilm', 201); await rust(400); assert.equal(nietVerstuurd(), 1);
    if (hoe === 'zelf') w.afgezegd_om = 'zelf'; zonderMelding(); klokOp(hoe === 'zelf' ? '2027-02-20' : '2027-01-20', '20:05');
    if (app === 'dicht') await weerOpen(); else { weerGoed(); await stuurWachtend(); await rust(400) }
    assert.deepEqual([melding(), nietVerstuurd(), w.films.includes(201)], [wat, 0, hoe === 'na'], `${hoe}, ${app}`);
    if (app === 'open') assert.deepEqual(F.filmsVan(w.id), w.films, 'en je ziet weer wat de spelers zien');
    zonderMelding(); await stuurWachtend(); await L.laadWeek(w.id); await rust(400); assert.equal(melding(), '', 'je hoort het één keer');
  }
  // en ook als je doortikte terwijl het eerste nog onderweg was
  schoon(); await zet('2027-01-20', '19:59', { films: FILMS }); await open('qbFilms', { id: w.id }); let los; s.wacht = () => new Promise(ok => { los = ok }); await tikOp('qbFilm', 201); await rust(); await tikOp('qbFilm', 202);
  zonderMelding(); klokOp('2027-01-20', '20:05'); s.wacht = null; los(); await rust(400); assert.deepEqual([melding(), nietVerstuurd(), F.filmsVan(w.id)], [laat, 0, FILMS]);
});
test('kan iets er nu niet heen, of neemt de server het niet aan, dan zegt uitloggen niet dat het aan het internet ligt', async () => {
  const nietAf = 'De filmquiz is nog niet af.', zegtNee = () => {
    const { rpc } = s.client; s.client.rpc = (naam, a) => (naam === 'quiz_zet' ? Promise.resolve({ data: null, error: { code: 'P0001', message: 'ongeldig' } }) : rpc(naam, a));
  };
  const waarom = async () => { await stuurWachtend(); await rust(400); return waaromWacht() };
  await zet('2027-01-19', '20:00'); storing(); await typVraag(3, 'vraag', 'Anders?'); assert.equal(await waarom(), '', 'misschien ligt het daaraan');
  weerGoed(); zegtNee(); assert.equal(await waarom(), nietAf); schoon();
  await zet('2027-01-19', '20:00'); zegtNee(); F.wissel(w.id, 107, () => {}); await rust(200); assert.equal(await waarom(), nietAf); schoon();
  await zet('2027-01-20', '18:50', { vragen: [] }); storing(); await nieuweVraag(0); klokOp('2027-01-20', '20:10'); weerGoed(); await L.laad(); await L.laadWeek(w.id);
  assert.deepEqual([w.afgezegd_om, nietVerstuurd(), await waarom()], ['geen-vragen', 1, nietAf], 'hij wacht tot de quiz een nieuw moment heeft');
});
