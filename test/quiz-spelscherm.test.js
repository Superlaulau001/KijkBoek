// Het spelscherm van de filmquiz: het gordijn als klok (gordijn.js), wat er bij elke stand hoort (spel-stand.js) en wat er dan op het doek en in de zaal staat
// (spel-doek.js). Of er niets verspringt en of het gordijn echt met de klok meeloopt, meet tools/rooktest/quizscherm.mjs in een browser.
import './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {} });
await import('../src/features/quiz/index.js');
const { dichtBij, gordijnNaar } = await import('../src/features/quiz/gordijn.js');
const { doekVan, gordijnBij, hapertTekst, meldingVan, naamVan, soortVan, staatVast } = await import('../src/features/quiz/spel-stand.js');
const { ervoor, inZaal, opFilm } = await import('../src/features/quiz/spel-doek.js');
const { kop, schil } = await import('../src/features/quiz/spel-screen.js');
const { setSetting } = await import('../src/core/settings.js');

const LEEG = { deel: 'vraag', nr: 7, aantal: 15, totaal: 715, aantalGoed: 6, stop: null, vraag: 'Welke film?', antwoorden: ['Post voor de maan', 'De ring', 'Radio Nacht', 'Perron'], keuze: null, weg: false, vast: false, mislukt: null, uitkomst: null, storing: false };
const st = (s = {}) => ({ ...LEEG, ...s }), GOED = { goed: 1, punten: 128, geschrapt: false, filmId: 603 }, FOUT = { ...GOED, punten: 0 };
const om = (s = {}) => st({ deel: 'uitkomst', ...s });
const o = (x = {}) => ({ quiz: { aantal: 15, bezet: 143, uitslagOp: Date.parse('2026-12-31T11:00:00Z') }, week: null, nu: Date.parse('2026-12-30T19:05:00Z'), oefenen: false, blijf: 'Blijf in de app.', beeld: '', sluitVraag: false, ...x });
const rijen = s => [1, 2, 3, 4].map(nr => soortVan(s, nr)), dichtbij = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is geen ${b}`);

test('het gordijn is de klok: bij tien seconden zie je nog net een rand, bij nul is het dicht, en elke seconde sluit aan op de vorige', () => {
  dichtbij(dichtBij(10_000), .07); dichtbij(dichtBij(0), 1); dichtbij(dichtBij(5000), .535);
  for (let s = 9; s >= 1; s--) {
    const g = gordijnNaar('klok', s * 1000); assert.deepEqual([g.doel, g.duur, g.soort], [s, 1000, 'linear']);
    dichtbij(g.nu, dichtBij(s * 1000)); dichtbij(g.dicht, dichtBij((s - 1) * 1000)); dichtbij(g.stap, g.nu);
  }
  const laat = gordijnNaar('klok', 6300); assert.deepEqual([laat.doel, laat.duur], [7, 300], 'later binnen: in de rest van deze seconde naar dezelfde plek als iedereen'); dichtbij(laat.nu, dichtBij(6300)); dichtbij(laat.dicht, dichtBij(6000));
});
test('een nieuwe vraag: eerst in een halve seconde open, naar waar het gordijn dan hoort te zijn, en daarna meteen in het tempo van de klok', () => {
  const open = gordijnNaar('klok', 10_000); assert.deepEqual([open.doel, open.duur, open.soort], ['vraag', 420, 'ease-out']); dichtbij(open.dicht, dichtBij(9580));
  assert.equal(gordijnNaar('klok', 9700).duur, 120, 'iets later: dan is er ook minder tijd om open te gaan');
  const daarna = gordijnNaar('klok', 9580); assert.deepEqual([daarna.doel, daarna.duur], [10, 580]); dichtbij(daarna.nu, open.dicht); dichtbij(daarna.dicht, dichtBij(9000));
});
test('open op de film en dicht achter een zin: rustig, en ook in stappen als er niets mag bewegen', () => {
  assert.deepEqual([gordijnNaar('open', 0).dicht, gordijnNaar('open', 0).stap, gordijnNaar('open', 0).duur], [0, 0, 480]); assert.deepEqual([gordijnNaar('dicht', 0).dicht, gordijnNaar('dicht', 0).stap], [1, 1]);
  assert.equal(gordijnNaar('klok', 0).dicht, 1, 'de tijd is precies om'); assert.ok(gordijnNaar('klok', 0).duur >= 0);
});

test('elke stand heeft zijn eigen doek, en het gordijn dat daarbij hoort', () => {
  for (const [wat, s, doek, gordijn, beeld, komt] of [
    ['wachten', st({ deel: 'voor' }), 'wacht', 'dicht'], ['de vraag wordt opgehaald', st({ vraag: null, antwoorden: null }), 'klok', 'klok'], ['de vraag staat open', st(), 'klok', 'klok'], ['gekozen', st({ keuze: 2 }), 'klok', 'klok'],
    ['het internet hapert tijdens een vraag', st({ storing: true }), 'klok', 'klok'], ['de tijd is om', om({ keuze: 1 }), 'dicht', 'dicht'], ['de uitkomst komt niet', om({ storing: true }), 'storing', 'dicht'],
    ['goed', om({ keuze: 1, uitkomst: GOED }), 'film', 'open', true], ['zonder beeld', om({ keuze: 1, uitkomst: GOED }), 'zwart', 'open'], ['even weg, vraag nog open', st({ weg: true }), 'weg', 'dicht'],
    ['even weg, uitkomst', om({ weg: true, uitkomst: FOUT }), 'weg', 'dicht', true], ['antwoord niet aangekomen', om({ mislukt: 'offline', uitkomst: FOUT }), 'mislukt', 'dicht', true],
    ['de server had je antwoord toch', om({ mislukt: 'offline', keuze: 1, uitkomst: GOED }), 'film', 'open', true], ['geschrapt', om({ keuze: 1, uitkomst: { ...FOUT, geschrapt: true } }), 'geschrapt', 'dicht', true],
    ['klaar', st({ deel: 'na' }), 'punten', 'open'], ['afgezegd, midden in een vraag', st({ stop: 'afgezegd' }), 'stop', 'dicht'],
    ['klaar zonder de laatste uitkomst, en de server telde nog niet', st({ deel: 'na' }), 'laatste', 'dicht', false, true], ['klaar met de laatste uitkomst: dan weten we het al', st({ deel: 'na', keuze: 1, uitkomst: GOED }), 'punten', 'open', true, true]
  ]) { assert.equal(doekVan(s, !!beeld, !!komt), doek, wat); assert.equal(gordijnBij(doekVan(s, !!beeld, !!komt)), gordijn, wat) }
});
test('de antwoorden: wat je koos zie je meteen, of het goed is pas bij de uitkomst', () => {
  assert.deepEqual(rijen(st()), ['', '', '', '']); assert.deepEqual(rijen(st({ keuze: 3 })), ['uit', 'uit', 'mijn', 'uit']);
  assert.deepEqual(rijen(om({ keuze: 3 })), ['uit', 'uit', 'mijn', 'uit'], 'de tijd is om: niets verraadt iets'); assert.deepEqual(rijen(st({ weg: true })), ['uit', 'uit', 'uit', 'uit']);
  assert.deepEqual(rijen(om({ keuze: 1, uitkomst: GOED })), ['goed', 'uit', 'uit', 'uit']); assert.deepEqual(rijen(om({ keuze: 3, uitkomst: FOUT })), ['goed', 'uit', 'mis', 'uit']);
  assert.deepEqual(rijen(om({ uitkomst: FOUT })), ['goed', 'uit', 'uit', 'uit'], 'niets gekozen'); assert.deepEqual(rijen(om({ keuze: 3, uitkomst: { ...FOUT, geschrapt: true } })), ['uit', 'uit', 'mijn', 'uit'], 'geschrapt: voor niemand goed of fout');
  assert.deepEqual([st(), st({ vraag: null }), st({ keuze: 1 }), st({ weg: true }), om()].map(staatVast), [false, true, true, true, true]);
});

test('VoiceOver: elke rij zegt wat er staat, van wie het is en of het goed is', () => {
  assert.equal(naamVan(st(), 1), '1. Post voor de maan'); assert.equal(naamVan(st({ keuze: 1 }), 1), '1. Post voor de maan, jouw antwoord');
  assert.equal(naamVan(om({ keuze: 1, uitkomst: GOED }), 1), '1. Post voor de maan, jouw antwoord, goed'); assert.equal(naamVan(om({ keuze: 3, uitkomst: FOUT }), 3), '3. Radio Nacht, jouw antwoord');
});
test('VoiceOver: de uitkomst in één zin, en tijdens een vraag geen woord over de tijd', () => {
  const zegt = (s, beeld, x) => meldingVan(doekVan(s, beeld, x?.komt), s, o(x));
  assert.equal(zegt(st()), ''); assert.equal(zegt(st({ keuze: 1 })), ''); assert.equal(zegt(om({ keuze: 1 })), '', 'nog geen uitkomst'); assert.equal(zegt(st({ deel: 'voor' })), '');
  assert.equal(zegt(om({ keuze: 1, uitkomst: GOED }), true), 'Goed, 128 punten erbij.'); assert.equal(zegt(om({ keuze: 3, uitkomst: FOUT })), 'Fout. Goed was Post voor de maan.'); assert.equal(zegt(om({ uitkomst: FOUT })), 'Goed was Post voor de maan.');
  assert.equal(zegt(om({ keuze: 3, uitkomst: { ...FOUT, geschrapt: true } })), 'Deze vraag telt voor niemand mee.'); assert.equal(zegt(st({ weg: true })), 'Je was even weg. Deze vraag telt niet.');
  assert.equal(zegt(om({ mislukt: 'offline', uitkomst: FOUT })), 'Je antwoord kwam niet op tijd aan. Goed was Post voor de maan.');
  for (const s of [st({ storing: true }), st({ storing: true, keuze: 2 }), om({ storing: true })]) assert.equal(zegt(s), 'Het internet hapert. We proberen het opnieuw.', 'wat er in beeld staat, zegt hij ook');
  assert.equal(zegt(st({ deel: 'na', totaal: 1354, aantalGoed: 11 }), false, { komt: true }), 'Je punten komen zo.', 'geen getal dat nog te laag kan zijn');
  assert.equal(zegt(st({ deel: 'na', totaal: 1486, aantalGoed: 12 })), '1.486 punten. 12 van de 15 vragen goed'); assert.equal(zegt(st({ deel: 'na', aantalGoed: 2 }), false, { oefenen: true, quiz: { aantal: 3 } }), '2 van de 3 vragen goed');
});
test('een ander venster is aan de beurt: er staat waarom je de vraag niet ziet, tot hij er is', () => {
  const zin = 'Kom terug naar deze pagina om de vraag te zien.', leeg = { vraag: null, antwoorden: null }, onder = (s, x) => { const d = doekVan(s, false), tekst = hapertTekst(d, s, o(x)); assert.equal(meldingVan(d, s, o(x)), tekst, 'VoiceOver zegt wat er staat'); return tekst };
  assert.equal(onder(st(leeg), { elders: true }), zin); assert.equal(onder(st(leeg), {}), '', 'hij is gewoon nog onderweg');
  assert.equal(onder(st({ ...leeg, storing: true }), { elders: true }), zin, 'dan vragen we hem niet eens op'); assert.equal(onder(st({ ...leeg, storing: true }), {}), 'Het internet hapert. We proberen het opnieuw.');
  assert.equal(onder(st({ keuze: 2 }), { elders: true }), '', 'hij stond er al'); assert.equal(onder(st({ deel: 'voor', ...leeg }), { elders: true }), ''); assert.equal(hapertTekst('dicht', om(leeg), o({ elders: true })), '');
  setSetting('taal', 'en'); assert.equal(onder(st(leeg), { elders: true }), 'Come back to this page to see the question.'); setSetting('taal', 'nl');
});

test('naast het kruisje: welke vraag het is, en na de uitkomst wanneer de volgende komt. Oefenen belooft geen punten', () => {
  const uit = { keuze: 1, uitkomst: GOED }; assert.equal(kop(st()), 'Vraag 7 van 15'); assert.equal(kop(om({ keuze: 1 })), 'Vraag 7 van 15', 'de uitkomst is er nog niet');
  for (const s of [om(uit), om({ storing: true })]) assert.match(kop(s), /^Vraag 8 begint over <b data-spel="volgende"><\/b>$/); assert.equal(kop(st({ storing: true })), 'Vraag 7 van 15', 'hapert het, dan is het nog steeds deze vraag');
  assert.equal(kop(om({ ...uit, nr: 15 })), 'Je punten komen zo.'); assert.equal(kop(om({ ...uit, nr: 3, aantal: 3 }), true), 'Vraag 3 van 3'); assert.match(kop(om({ ...uit, nr: 2, aantal: 3 }), true), /^Vraag 3 begint over/);
});

test('op de film staan alleen je punten. Zonder beeld staat bij een fout het goede antwoord op het doek', () => {
  const beeld = '<img class="fi ok" src="x">';
  assert.match(opFilm(om({ keuze: 1, uitkomst: GOED }), o({ beeld })), /^<img[^>]*><p class="qerbij">\+ 128 punten<\/p>$/); assert.equal(opFilm(om({ keuze: 3, uitkomst: FOUT }), o({ beeld })), beeld, 'fout: geen zin erbij');
  assert.equal(opFilm(om({ keuze: 1, uitkomst: GOED }), o()), '<p class="qerbij">+ 128 punten</p>');
  assert.equal(opFilm(om({ uitkomst: FOUT, antwoorden: ['<b>Post</b>', 'b', 'c', 'd'] }), o()), '<p class="qwas">&lt;b&gt;Post&lt;/b&gt;</p>');
});
test('voor het gordijn: de tijd vult spelen.js in, en elke zin staat op zijn eigen regel', () => {
  assert.match(ervoor('klok', st(), o()), /data-spel="tijd" role="timer"/); assert.equal(ervoor('dicht', om({ keuze: 1 }), o()), '', 'de tijd is om: niets te melden'); assert.equal(ervoor('film', om({ uitkomst: GOED }), o()), '');
  assert.match(ervoor('weg', st({ weg: true }), o()), /weg\.<br>Deze/); assert.match(ervoor('wacht', st({ deel: 'voor' }), o()), /De quiz begint over/); assert.match(ervoor('wacht', st({ deel: 'voor' }), o({ oefenen: true })), /De eerste vraag begint over/);
  assert.equal(ervoor('laatste', st({ deel: 'na' }), o()), '<h2 class="qzin">Je punten komen zo.</h2>');
  assert.match(ervoor('stop', st({ stop: 'verzet' }), o({ week: { startOp: Date.parse('2027-01-06T19:00:00Z') } })), /verzet naar woensdag 6 januari om \d\d\.00\./);
});
test('elke stand heeft één kop, voor wie met VoiceOver van kop naar kop gaat, en die is nooit leeg', () => {
  assert.doesNotMatch(schil(), /<h[1-3]/, 'zolang de vraag nog onderweg is, is er geen kop'); assert.match(ervoor('stop', st({ stop: 'afgezegd' }), o()), /^<h2 class="qzin">[^<]+<\/h2>$/, 'gestopt: er is geen vraag meer, dus dit is de kop');
  assert.match(ervoor('weg', st({ weg: true }), o()), /^<p /, 'hier is de vraag de kop'); for (const [doek, deel] of [['wacht', 'voor'], ['punten', 'na'], ['laatste', 'na']]) assert.equal(ervoor(doek, st({ deel }), o()).split('<h2').length, 2, doek);
});
test('klaar: de punten van de server tellen, en tot die er zijn wat je onderweg zag', () => {
  const s = st({ deel: 'na', totaal: 700, aantalGoed: 6 }), week = { punten: { punten: 1486, goed: 12, van: 14 } };
  assert.match(ervoor('punten', s, o()), /<b>700<\/b> punten/); assert.match(ervoor('punten', s, o({ week })), /<b>1\.486<\/b> punten[\s\S]*12 van de 14 vragen goed/);
  assert.match(inZaal(s, o()), /Morgen om \d\d\.00 staat de top 5 in de groep\.[\s\S]*data-act="quizChat"/); assert.doesNotMatch(inZaal(s, o()), /quizSluit/, 'één knop: het kruisje staat er al');
  setSetting('taal', 'en'); assert.match(inZaal(s, o()), /<p>The top 5 will be in the group tomorrow at/, 'in het Engels staat de dag midden in de zin'); setSetting('taal', 'nl');
  const oefen = o({ oefenen: true, quiz: { aantal: 3 } }); assert.match(ervoor('punten', st({ deel: 'na', aantalGoed: 2 }), oefen), /2 van de 3 vragen goed/); assert.doesNotMatch(ervoor('punten', s, oefen), /punten<\/h2>/, 'oefenen telt niet');
  assert.match(inZaal(s, oefen), /Dit.telde niet mee[\s\S]*quizOefen[\s\S]*quizSluit/); assert.doesNotMatch(inZaal(s, oefen), /quizChat/);
});
test('gestopt: de reden schreef een mens, dus door het woordfilter en nooit als html', () => {
  const h = inZaal(st({ stop: 'uitgesloten' }), o({ week: { uitgesloten: 'Je bent een klootzak <img src=x>' } }));
  assert.doesNotMatch(h, /klootzak|<img/); assert.match(h, /Je bent een/); assert.match(h, /data-act="quizSluit"/); assert.doesNotMatch(h, /qrij/);
  assert.match(inZaal(st({ stop: 'afgezegd' }), o()), /qrij[\s\S]*quizSluit/); assert.match(inZaal(st({ stop: 'uitgesloten' }), o()), /quizSluit/, 'zonder reden ook goed');
});
test('naast jou zit alleen iemand als er nog iemand meedoet', () => {
  const hoofden = x => inZaal(st({ deel: 'voor' }), o(x)).split('av m64').length - 1;
  assert.equal(hoofden(), 3); assert.equal(hoofden({ quiz: { aantal: 15, bezet: 2 } }), 2); assert.equal(hoofden({ quiz: { aantal: 15, bezet: 1 } }), 1); assert.equal(hoofden({ oefenen: true, quiz: { aantal: 3 } }), 1, 'oefenen doe je alleen');
});
test('de laag heeft vanaf het begin vier knoppen die nooit meer vervangen worden, en geen enkele is disabled', () => {
  assert.equal(schil().split('data-quiz-kies=').length - 1, 4); assert.doesNotMatch(schil(), / disabled/); assert.match(schil(), /class="qvraag" aria-live="assertive"/); assert.match(schil(), /<p class="vo" aria-live="polite">/);
});
