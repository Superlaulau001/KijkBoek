// Het quizbeheer: de films van een week kiezen. Tegen een nagebootste server, en een nagebootste TMDB erachter.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  F, L, back, begin, denk, dispatch, el, houdVast, internet, klokOp, loop, melding, nepTmdb, open, rust, schoon, tekst, tikOp, topS, typ, vinger, zonderMelding
} from './hulp/quizbeheerscherm.js';

const { T } = await import('../src/core/tmdb/client.js');
let s, w; const zet = async (...a) => { ({ s, w } = await begin(...a)); await L.laadWeek(w.id) };
beforeEach(schoon);
/** De regel onder de vakken, wat er onder het zoekveld staat, en wat er in de vakken staat. */
const onder = () => tekst(el('#qb-filmstand').innerHTML), keuze = () => tekst(el('#qb-keuze').innerHTML), vakken = () => el('#qb-vakken').children.map(li => li.innerHTML);
/** Het internet was even weg. */
const weerNet = async () => { await internet(false); await internet(true) };
/** Zoeken, en wachten tot er antwoord is. */
const even = async () => { for (let i = 0; i < 4; i++) await loop(300) }, zoek = async q => { await typ('input', { id: 'qb-zoek', value: q }); await even() };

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

test('films: de negende en een fout komen als melding, als je de regel onder de vakken niet ziet of al terug bent', async t => {
  await zet('2027-01-17', '14:00', { films: [101, 102, 103, 104, 105, 106, 201, 202] }); await open('quizWeek', { id: w.id }); await tikOp('qbFilms', w.id);
  const paneel = el('#panel'), was = { querySelector: paneel.querySelector, getBoundingClientRect: paneel.getBoundingClientRect }, vak = (top, bottom) => () => ({ top, bottom });
  t.after(() => Object.assign(paneel, was)); paneel.getBoundingClientRect = vak(0, 700);
  const regelOp = top => { paneel.querySelector = zoek => (zoek === '#qb-filmstand' ? { getBoundingClientRect: vak(top, top + 40) } : null); zonderMelding() };
  regelOp(300); await tikOp('qbFilm', 203); assert.match(onder(), /Acht is het maximum/); assert.equal(melding(), '', 'je ziet hem al');
  for (const top of [-80, -10, 690]) { regelOp(top); await tikOp('qbFilm', 203); assert.match(melding(), /Acht is het maximum\. Haal er eerst een weg\./) }
  s.stuk = naam => (naam === 'quiz_zet' ? 'voor' : null); regelOp(300); await tikOp('qbFilm', 201); assert.match(onder(), /De server reageert niet/);
  assert.equal(melding(), '');
  regelOp(-80); dispatch('qbFilmsNog'); await rust(); assert.equal(melding(), '', 'op die knop tik je in de regel zelf'); await tikOp('qbFilm', 202);
  assert.match(melding(), /De server reageert niet/);
  s.stuk = null; dispatch('qbFilmsNog'); await rust(); assert.equal(w.films.length, 6); regelOp(300);
  const los = houdVast(s, 'quiz_zet'); await tikOp('qbFilm', 101); back(); paneel.querySelector = () => null; s.stuk = () => 'voor'; await los();
  assert.equal(topS().k, 'quizWeek'); assert.match(melding(), /De server reageert niet/); s.stuk = null; await weerNet(); await rust(200);
  assert.equal(w.films.length, 5, 'en later vanzelf alsnog');
});

test('films weghalen: komt het antwoord binnen terwijl je het volgende kruisje indrukt, dan blijft dat kruisje staan tot je loslaat', async () => {
  await zet('2027-01-17', '14:00'); await open('qbFilms', { id: w.id }); const er = () => el('#qb-vakken').children;
  const los = houdVast(s, 'quiz_zet'); await tikOp('qbFilm', 101); const stond = er(); assert.match(onder(), /Bewaren…/); vinger('pointerdown'); await los();
  assert.equal(w.films.length, 5); assert.equal(er(), stond, 'vervangen onder je vinger: dan telt de tik niet');
  vinger('pointerup'); await loop(200); assert.notEqual(er(), stond); assert.match(onder(), /Bewaard\./);
  vinger('pointerdown'); await tikOp('qbFilm', 102); assert.equal(vakken().filter(Boolean).length, 4, 'wat je zelf aantikt staat er meteen'); vinger('pointerup'); await loop(200);
});

test('films zoeken: een storing is iets anders dan niets gevonden, en het gaat vanzelf weer verder', async () => {
  await zet('2027-01-17', '14:00', { films: [101, 102] }); const tmdb = nepTmdb(s, { 301: 'Perron 5a', 302: 'Nachttrein' });
  await open('qbFilms', { id: w.id });
  await typ('input', { id: 'qb-zoek', value: 'perron' }); assert.match(keuze(), /Zoeken…/); await even(); assert.match(keuze(), /Perron 5a/); await zoek('xyz');
  assert.match(keuze(), /Niets gevonden\./);
  tmdb.stuk = true; await zoek('nacht'); assert.match(keuze(), /Zoeken lukte even niet\. Opnieuw/); assert.doesNotMatch(keuze(), /Niets gevonden/);
  await zoek('perron 5'); assert.match(keuze(), /Zoeken lukte even niet\. Opnieuw Perron 5a/, 'wat van eerder nog past, blijft staan');
  tmdb.stuk = false; dispatch('qbZoekNog'); await even(); assert.match(keuze(), /Perron 5a/); assert.doesNotMatch(keuze(), /lukte/);
  await internet(false); await zoek('nacht'); assert.match(keuze(), /Je hebt geen internet/); await internet(true); assert.match(keuze(), /Zoeken…/); await even();
  assert.match(keuze(), /Nachttrein/, 'zonder iets te doen');
  T.bad = true; await zoek('iets'); assert.match(keuze(), /Filmgegevens zijn nu niet bereikbaar\./); await zoek('');
  assert.match(keuze(), /Filmgegevens zijn nu niet bereikbaar\./);
});
test('films zoeken: Enter doet het toetsenbord dicht, en midden in een samengestelde letter nog niet', async () => {
  await zet('2027-01-17', '14:00'); await open('qbFilms', { id: w.id }); let dicht = 0; const veld = { id: 'qb-zoek', blur() { dicht++ } };
  await typ('keydown', veld, { key: 'Enter', isComposing: true }); await typ('keydown', veld, { key: 'a' }); assert.equal(dicht, 0);
  await typ('keydown', veld, { key: 'Enter' }); assert.equal(dicht, 1);
});
test('bekende films: komt de lijst niet binnen, dan kun je het nog eens proberen, en met internet gaat dat vanzelf', async () => {
  await zet('2027-01-17', '14:00', { genre: 'mysterie', films: [101] }); const tmdb = nepTmdb(s, { 301: 'Perron 5a' }); tmdb.stuk = true;
  await tikOp('qbFilms', w.id); await even();
  assert.match(keuze(), /De lijst met films kwam niet binnen\. Opnieuw/); assert.match(el('#qb-keuze').innerHTML, /class="poort-fout" role="alert"/);
  tmdb.stuk = false; await weerNet(); await even(); assert.match(keuze(), /Bekende mysteriefilms Perron 5a/); assert.doesNotMatch(keuze(), /niet binnen/);
});
test('gekozen films: weet de app nog niet welke het is, dan kun je hem niet weghalen; bestaat hij niet meer, dan wel', async () => {
  await zet('2027-01-17', '14:00', { films: [101, 301, 999] }); const tmdb = nepTmdb(s, { 301: 'Perron 5a' }); tmdb.stuk = true;
  await open('qbFilms', { id: w.id }); await even();
  assert.match(vakken()[0], /<button data-qb-film="101" aria-label="Haal Maanpost weg">/);
  for (const vak of vakken().slice(1, 3)) assert.match(vak, /^(?!.*button).*Laden…/s);
  // opnieuw tekenen vraagt ze nog eens. Vanzelf gebeurt dat ook, maar hoe lang dat duurt hangt af van wat er in eerdere tests misging (core/tmdb/meta.js)
  tmdb.stuk = false; await open('qbFilms', { id: w.id }); await even(); await open('qbFilms', { id: w.id });   // in de app tekent core/shell.js zodra ze er zijn
  assert.match(vakken()[1], /aria-label="Haal Perron 5a weg"/); assert.match(vakken()[2], /aria-label="Haal Film 999 op TMDB weg"/);
  await tikOp('qbFilm', 999); assert.deepEqual(w.films, [101, 301]); assert.equal(vakken().filter(Boolean).length, 2);
  // komen we helemaal niet bij TMDB, dan komt geen enkele titel er nog
  await zet('2027-01-17', '14:00', { films: [998] }); T.bad = true; await open('qbFilms', { id: w.id });
  assert.match(vakken()[0], /aria-label="Haal Film 998 op TMDB weg"/);
});
