// De voorbeeldquiz: een hele week doorlopen, spelen, winnen en het kaartje invullen. En wat je daarvan in het voorbeeld van Vrienden ziet.
import './hulp/browser.js';
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setSetting } from '../src/core/settings.js';
import { addTexts } from '../src/core/i18n/index.js';
import nl from '../src/features/quiz/nl.json' with { type: 'json' };
import en from '../src/features/quiz/en.json' with { type: 'json' };
import * as D from '../src/features/quiz/demo/bron.js';
import * as V from '../src/features/vrienden/demo/bron.js';
import { FILLEM } from '../src/features/vrienden/ik.js';
import { beeldVan } from '../src/features/quiz/logic.js';
import { faseVan, eindVan } from '../src/features/quiz/klok.js';
import { uitslagVan, weekNa } from '../src/features/quiz/demo/week.js';
import VRAGEN from '../src/features/quiz/demo/vragen.json' with { type: 'json' };
import OEFEN from '../src/features/quiz/oefenvragen.json' with { type: 'json' };
addTexts('nl', nl, 'quiz'); addTexts('en', en, 'quiz');

const fase = () => faseVan(D.stand().quiz, D.nu()), beeld = () => beeldVan(D.stand(), D.nu(), 312), chat = soort => V.gesprekken().lijst.find(x => x.soort === soort);
beforeEach(() => { setSetting('taal', 'nl'); D.vergeet(); V.vergeet() }); afterEach(() => D.vergeet());

test('de vragen passen in de vorm van het echte: 15 stuks, kort genoeg, vier verschillende antwoorden, in twee talen', () => {
  assert.deepEqual([VRAGEN.nl.length, VRAGEN.en.length, OEFEN.nl.length, OEFEN.en.length], [15, 15, 3, 3]);
  assert.deepEqual([VRAGEN.vraagFilms.length, OEFEN.vraagFilms.length, VRAGEN.vraagFilms.filter(id => !VRAGEN.films.includes(id))], [15, 3, []], 'elke vraag gaat over een film van die week');
  for (const [vraag, ...a] of [VRAGEN.nl, VRAGEN.en, OEFEN.nl, OEFEN.en].flat()) { assert.ok(vraag.length <= 120 && a.length === 4 && a.every(x => x.length <= 40), vraag); assert.equal(new Set(a).size, 4) }
});
test('de week: altijd op de juiste dagen, ook over het nieuwe jaar en de zomertijd heen', () => {
  for (const dag of ['2026-12-24', '2026-12-27', '2027-03-26', '2027-10-29']) {
    const q = weekNa(0, new Date(dag + 'T12:00:00')), d = x => { const t = new Date(x); return [t.getDay(), t.getHours(), t.getMinutes()] };
    assert.deepEqual([q.openOp, q.dichtOp, q.filmsOp, q.startOp, q.uitslagOp, q.sluitOp].map(d), [[0, 13, 0], [0, 23, 59], [1, 12, 0], [3, 20, 0], [4, 12, 0], [4, 23, 59]]);
    assert.equal(new Date(q.maandag + 'T12:00:00').getDay(), 1);
  }
});
test('de week doorlopen zonder mee te doen', () => {
  assert.deepEqual([fase(), beeld().kan, beeld().vrij], ['open', null, 107]); assert.equal(D.stand().quiz.films, null);
  const gezien = []; for (let i = 0; i < 5; i++) { D.volgendMoment(); gezien.push(fase()) }
  assert.deepEqual(gezien, ['wacht', 'wacht', 'nakijken', 'uitslag', 'voorbij']);
  assert.equal(D.stand().quiz.uitslag, null, 'de uitslag is voor wie meedeed'); assert.equal(chat('quiz'), undefined);
  D.volgendMoment(); assert.equal(fase(), 'open', 'daarna begint de week opnieuw');
});
test('meedoen: eerst het vinkje, dan een stoel minder; afmelden kan ook', async () => {
  const id = D.stand().quiz.id; assert.deepEqual(await D.doeMee(id), { fout: 'geen-akkoord' });
  assert.equal((await D.doeMee(id, true)).ok, true); assert.deepEqual([D.stand().quiz.meedoen, D.stand().quiz.bezet, D.stand().mij.akkoord], [true, 144, true]);
  await D.meldAf(id); assert.equal(D.stand().quiz.meedoen, false); assert.equal((await D.doeMee(id)).ok, true, 'het vinkje hoeft maar één keer');
  D.volgendMoment(); assert.deepEqual(await D.doeMee(id), { fout: 'dicht' }); assert.equal(D.stand().quiz.films.length, 8);
});
test('spelen: alles meteen goed, en dan win je', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: Date.parse('2026-12-24T12:00:00Z') });
  await D.doeMee('demo-0', true); D.volgendMoment(); D.volgendMoment(); assert.equal(beeld().zaal, true);
  const b = D.spelBron(D.stand().quiz), goedVan = new Map(VRAGEN.nl.map(v => [v[0], v[1]]));
  t.mock.timers.tick(41_000);
  for (let nr = 1; nr <= 15; nr++) { const v = await b.vraag(nr); assert.equal(v.ok, true, 'vraag ' + nr + ' ' + v.fout); await b.antwoord(nr, { keuze: v.antwoorden.indexOf(goedVan.get(v.vraag)) + 1 }); t.mock.timers.tick(15_000) }
  assert.equal(fase(), 'nakijken'); const p = D.stand().quiz.punten; assert.deepEqual([p.goed, p.van], [15, 15]); assert.ok(p.punten > 2000);
  assert.equal(chat('quiz').groep.naam, 'Filmquiz: sciencefiction'); assert.equal(V.gesprek('quiz-groep').berichten.length, 5);
  D.volgendMoment(); const u = D.stand().quiz.uitslag; assert.deepEqual([u.plek, u.top[0].jij, u.top.length, u.van], [1, true, 5, 132]);
  assert.equal(chat('quiz').laatste.kaart, 'uitslag'); assert.equal(chat('fillem').laatste.kaart, 'gewonnen'); assert.equal(chat('fillem').met.id, FILLEM);
  assert.ok(D.stand().mij.weerVanaf > D.stand().volgende[0].openOp, 'de week erna mag je niet');
});
test('doen alsof je won, het kaartje invullen, en de kaartjes krijgen', async () => {
  await D.doeMee('demo-0', true); D.volgendMoment(); D.volgendMoment(); assert.equal(D.kanWinnen(), false); D.volgendMoment();
  assert.equal(D.stand().quiz.punten, null, 'niet gespeeld'); assert.equal(D.kanWinnen(), true); D.doeAlsofGewonnen();
  const { prijs } = D.stand(); assert.deepEqual([prijs.stand, prijs.gesprek, fase()], ['invullen', 'quiz-fillem', 'uitslag']);
  const p = D.prijs('quiz-fillem').prijs, wat = { filmId: 603, bioscoop: ' Tuschinski ', dag: p.eersteDag, dagdeel: 'avond' };
  assert.equal((await D.vulIn('quiz-fillem', { ...wat, bioscoop: 'x' })).fout, 'ongeldig'); assert.equal((await D.vulIn('quiz-fillem', { ...wat, dag: '2020-01-01' })).fout, 'dag');
  const r = await D.vulIn('quiz-fillem', wat); assert.deepEqual([r.prijs.stand, r.prijs.bioscoop], ['ingevuld', 'Tuschinski']); assert.equal((await D.vulIn('quiz-fillem', wat)).fout, 'al-ingevuld');
  D.volgendMoment(); assert.deepEqual([D.stand().prijs.stand, chat('fillem').laatste.kaart, chat('fillem').ongelezen], ['gestuurd', 'kaartjes', 2]); assert.equal(chat('quiz'), undefined, 'de groep is dicht');
  assert.ok(D.stand().mij.weerVanaf > D.nu());
});
test('de quizgroep staat bij Chat, niet bij de gewone groepen', async () => {
  const voor = V.groepen().lijst.length; await D.doeMee('demo-0', true); D.volgendMoment(); D.volgendMoment(); D.volgendMoment();
  assert.equal(V.groepen().lijst.length, voor); const g = V.gesprek('quiz-groep'); assert.deepEqual([g.kanSturen, g.info.groep.aantal, g.info.quiz.genre], [true, 144, 'sciencefiction']);
  assert.ok(g.berichten.every(b => b.tekst || b.kaart)); assert.ok(g.info.quiz.sluitOp > eindVan(D.stand().quiz));
  V.stuur('quiz-groep', { tekst: 'Leuk!' }); assert.equal(V.gesprek('quiz-groep').berichten.length, 6);
  D.volgendMoment(); assert.equal(V.gesprek('quiz-groep').berichten.length, 7, 'wat je stuurde blijft staan als de uitslag erbij komt');
});
test('de uitslag: midden in de lijst, bovenaan, en zonder te spelen', () => {
  const naam = id => ({ gebruikersnaam: id, naam: id }), ik = { gebruikersnaam: ':jij', weergavenaam: 'Jij' };
  const m = uitslagVan({ punten: 1486, goed: 12 }, naam, ik); assert.ok(m.plek > 5 && m.plek < 60); assert.ok(m.top.every(p => !p.jij));
  assert.equal(uitslagVan(null, naam, ik).plek, null); assert.equal(uitslagVan({ punten: 0, goed: 0 }, naam, ik).top.length, 5);
});
