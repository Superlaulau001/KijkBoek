// Een half ingevulde nieuwe kijkbeurt (features/film/concept.js): hij is er nog als je de film opnieuw opent, en nergens anders.
import { mem } from './hulp/browser.js';
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
const { store } = await import('../src/core/store/index.js');
const local = await import('../src/core/store/local.js');
const { filmState, openInvoer, sluitInvoer, halfTerug, haalBij, bewaar } = await import('../src/features/film/logic.js');
const { bewaarConcepten } = await import('../src/features/film/concept.js');
const { today, geldigeDag } = await import('../src/core/format.js');
const { docFor, filmOf, titelVan } = await import('../src/core/films.js');
const account = id => (id ? mem.set('kb-account', JSON.stringify({ id, email: '' })) : mem.delete('kb-account'));
const film = (id, logs = []) => store.films.put({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: null, watch: !logs.length, logs });
const invoer = c => [c.invoer, c.rt, c.date, c.rev];

before(() => store.init());
beforeEach(async () => { account(null); await store.wisAlles(); await film(7); await film(8, [{ id: 'k1', d: '2026-01-01', r: 60, rev: 'eerste', at: 1 }]) });

test('scherm dicht terwijl je een review typt: de volgende keer staat hij er weer, tot je opslaat', async () => {
  const a = filmState(7); assert.equal(a.invoer, null);
  openInvoer(a); a.rev = 'Een heel verhaal'; a.rt = 84; a.date = '2026-05-05';   // en dan veeg je het venster per ongeluk weg
  const b = filmState(7); assert.deepEqual(invoer(b), ['nieuw', 84, '2026-05-05', 'Een heel verhaal']);
  assert.equal(filmState(8).invoer, null, 'alleen bij deze film');
  const c = filmState(7); assert.equal(c.invoer, 'nieuw'); assert.ok(await bewaar(c)); sluitInvoer(c);
  assert.equal(filmState(7).invoer, null, 'opgeslagen: klaar'); assert.equal(store.films.get('m7').logs.length, 1);
});

test('gaan de films van een ander account van dit toestel, dan ook wat die ander half schreef', async () => {
  await local.schrijf({ films_v3: [{ id: 'x', user_id: 'a1', key: 'm9', film_id: 9, rating: 70, dirty: 0, updated_at: '2026-01-01T00:00:00+00:00' }] });
  mem.set('kb-concept', JSON.stringify([['a1:9', { rev: 'van a1' }], ['a2:9', { rev: 'van a2' }]]));
  await store.ruimAndereAccountsOp();
  assert.ok(!(await local.alleRecords('films_v3')).some(r => r.user_id === 'a1')); assert.deepEqual(JSON.parse(mem.get('kb-concept')).map(x => x[0]), ['a2:9']);
});

test('annuleren, of niets ingevuld: er blijft niets staan', () => {
  const a = filmState(7); openInvoer(a); a.rev = 'toch niet'; sluitInvoer(a); assert.equal(filmState(7).invoer, null);
  const b = filmState(7); openInvoer(b); assert.equal(filmState(7).invoer, null, 'alleen geopend, niets veranderd');
});

test('dezelfde film twee keer op de stapel: er is maar één invoer', () => {
  const onder = filmState(7); openInvoer(onder); onder.rev = 'half';
  const boven = filmState(7); assert.equal(boven.rev, 'half'); assert.equal(onder.invoer, null);
  assert.equal(halfTerug(onder), true, 'terug naar het scherm eronder: daar gaat hij verder'); assert.equal(onder.rev, 'half'); assert.equal(boven.invoer, null);
});

// Keuring 29 december 2026, nummer 78: na het heropenen stond je tekst alleen nog in het geheugen, tot je verder typte
test('film dicht en weer open: wat je typte blijft al die tijd ook op je toestel staan', () => {
  const a = filmState(7); openInvoer(a); a.rev = 'half verhaal'; bewaarConcepten(); assert.match(mem.get('kb-concept'), /half verhaal/);
  const b = filmState(7); assert.equal(b.rev, 'half verhaal'); assert.match(mem.get('kb-concept') || '', /half verhaal/, 'de app kan nu elk moment stoppen');
  assert.equal(a.invoer, null, 'het scherm eronder vult hem niet ook nog in'); sluitInvoer(b); assert.equal(mem.has('kb-concept'), false);
});

test('een oudere kijkbeurt aanpassen terwijl je een nieuwe invult: die staat er daarna nog', () => {
  const c = filmState(8); openInvoer(c); c.rev = 'tweede keer, nog beter'; c.rt = 90;
  openInvoer(c, c.d.logs[0]); assert.equal(c.rev, 'eerste'); assert.equal(c.invoer, 'aanpas');
  sluitInvoer(c); assert.equal(halfTerug(c), true); assert.deepEqual([c.invoer, c.rt, c.rev], ['nieuw', 90, 'tweede keer, nog beter']);
});

test('Ik heb hem gezien, en dan toch een oudere kijkbeurt aanpassen: een volgend scherm begint geen nieuwe met die oude tekst', () => {
  const c = filmState(8); openInvoer(c); openInvoer(c, c.d.logs[0]);   // de invoer staat nu vol met 'eerste'
  assert.equal(filmState(8).invoer, null); sluitInvoer(c); assert.equal(halfTerug(c), false);
});

test('iOS sluit de app op de achtergrond af: na de herstart staat de tekst er nog; daarna gaat hij ook van het toestel', async () => {
  const a = filmState(7); openInvoer(a); a.rev = 'bewaar mij'; bewaarConcepten();
  assert.match(mem.get('kb-concept'), /bewaar mij/);
  const b = filmState(7); assert.equal(b.rev, 'bewaar mij'); await bewaar(b); sluitInvoer(b);
  assert.equal(mem.has('kb-concept'), false);
});

test('intussen gaf je de film op Start een cijfer: alleen sterren komen niet terug (dat werd een tweede kijkbeurt), een getypte review wel', async () => {
  const cijfer = () => film(7, [{ id: 'start', d: '', r: 90, rev: '', at: 5 }]), a = filmState(7); openInvoer(a); a.rt = 60; bewaarConcepten();
  await cijfer(); assert.equal(filmState(7).invoer, null); assert.equal(mem.has('kb-concept'), false);
  await film(9); const b = filmState(9); openInvoer(b); b.rt = 60; b.rev = 'getypt'; await film(9, [{ id: 'start9', d: '', r: 90, rev: '', at: 5 }]); assert.deepEqual(invoer(filmState(9)), ['nieuw', 60, today(), 'getypt']);
});

test('twee tabbladen: wat in het andere tabblad is opgeslagen of geannuleerd, zet dit tabblad niet terug, tenzij je hier verder typt', async () => {
  const elders = () => mem.delete('kb-concept'), a = filmState(7); openInvoer(a); a.rev = 'half'; bewaarConcepten(); assert.match(mem.get('kb-concept'), /half/);
  elders(); bewaarConcepten(); assert.equal(mem.has('kb-concept'), false); assert.equal(filmState(7).invoer, null, 'ook niet als je de film hier opnieuw opent');
  const b = filmState(7); openInvoer(b); b.rev = 'half'; bewaarConcepten(); elders(); b.rev = 'half, en verder'; bewaarConcepten(); assert.match(mem.get('kb-concept'), /en verder/); sluitInvoer(b);
  // gevonden op het toestel (van het andere tabblad), hier niets veranderd, en daar opgeslagen
  mem.set('kb-concept', JSON.stringify([[':7', { rt: 80, date: today(), rev: 'van daar', begin: { rt: 70, date: today(), n: 0 } }]]));
  const c = filmState(7); assert.equal(c.rev, 'van daar'); elders(); bewaarConcepten(); assert.equal(mem.has('kb-concept'), false);
});

test('binnen een seconde verder getypt en dan weg en terug naar de film: ook dat laatste blijft', () => {
  const a = filmState(7); openInvoer(a); a.rev = 'eerst dit'; bewaarConcepten(); a.rev = ''; bewaarConcepten(); assert.equal(mem.has('kb-concept'), false);
  a.rev = 'toch iets anders'; const b = filmState(7); assert.equal(b.rev, 'toch iets anders', 'leeggemaakt en opnieuw begonnen');
  bewaarConcepten(); mem.delete('kb-concept'); b.rev = 'toch iets anders, en verder'; const c = filmState(7); assert.equal(c.rev, 'toch iets anders, en verder', 'in het andere tabblad opgeslagen, maar jij typte hier door');
  bewaarConcepten(); assert.match(mem.get('kb-concept'), /en verder/); sluitInvoer(c);
});

test('opgeslagen in het andere tabblad: het formulier dat hier nog openstaat gaat dicht. Dezelfde tekst als een oudere review mag gewoon', async () => {
  const c = filmState(7); openInvoer(c); c.rev = ' Weer mooi '; await film(7, [{ id: 'daar', d: '2026-05-05', r: 80, rev: 'Weer mooi', at: 5 }]); haalBij(c); assert.equal(c.invoer, null); assert.equal(c.d.logs.length, 1);
  const d = filmState(7); openInvoer(d); d.rev = 'Weer mooi'; await film(7, [{ id: 'daar', d: '2026-05-05', r: 90, rev: 'Weer mooi', at: 5 }]); haalBij(d); assert.equal(d.invoer, 'nieuw', 'er kwam geen kijkbeurt bij');
});

test('kwam er intussen een andere datum van je telefoon, dan geeft leegmaken die, en niet die van daarvoor', async () => {
  const c = filmState(8); openInvoer(c, c.d.logs[0]); const d = store.films.kopie(store.films.get('m8')); d.logs[0].d = '2026-02-02'; await store.films.put(d); haalBij(c); assert.equal(c.date, '2026-02-02');
  c.date = ''; await bewaar(c); assert.equal(store.films.get('m8').logs[0].d, '2026-02-02');
});

test('lukt het schrijven op het toestel niet, dan staat wat je typte nog wel in dit scherm', () => {
  const echt = localStorage.setItem, a = filmState(7); openInvoer(a); a.rev = 'opslag vol'; localStorage.setItem = () => { throw new Error('vol') };
  try { bewaarConcepten() } finally { localStorage.setItem = echt }
  assert.equal(filmState(7).rev, 'opslag vol');
});

test('per account, en weg bij alles wissen', async () => {
  account('anna'); const a = filmState(7); openInvoer(a); a.rev = 'geheim van Anna'; bewaarConcepten();
  account('bob'); assert.equal(filmState(7).invoer, null, 'Bob ziet hem niet');
  account('anna'); assert.equal(filmState(7).rev, 'geheim van Anna'); bewaarConcepten();
  await store.wisAlles(); assert.equal(mem.has('kb-concept'), false); await film(7); assert.equal(filmState(7).invoer, null);
});

test('uitgelogd in een ander venster terwijl je hier net typte: er komt niets van je terug op deze computer', async () => {
  account('anna'); const a = filmState(7); openInvoer(a); a.rev = 'geheim van Anna'; mem.delete('kb-concept'); account(null);   // het andere venster haalde alles van Anna weg
  bewaarConcepten(); assert.equal(mem.has('kb-concept'), false); account('bob'); bewaarConcepten(); assert.equal(mem.has('kb-concept'), false, 'ook niet als er een ander inlogt');
  account('anna'); bewaarConcepten(); assert.match(mem.get('kb-concept'), /geheim van Anna/, 'logde ze hier zelf weer in, dan staat hij er nog');
});

test('kapotte inhoud op het toestel houdt het filmscherm niet tegen', () => {
  for (const v of ['niet eens json', '{"a":1}', '[1,2]', '[[":7",null]]', '[[":7",{"rev":5}]]']) { mem.set('kb-concept', v); assert.doesNotThrow(() => filmState(7), v) }
});

test('een datum in de toekomst wordt niet bewaard', async () => {
  const c = filmState(7); openInvoer(c); c.rt = 80; c.date = '2999-01-01'; await bewaar(c); sluitInvoer(c);
  assert.equal(store.films.get('m7').logs[0].d, today());
  openInvoer(c, c.d.logs[0]); c.date = '2999-01-01'; await bewaar(c); assert.equal(store.films.get('m7').logs[0].d, today(), 'aanpassen: de oude blijft');
});

test('een half getypt jaartal (toetsenbord: 0002, 0020, 0202, 2026) wordt niet bewaard', async () => {
  assert.deepEqual(['0202-05-01', '1899-12-31', '', undefined, '2999-01-01'].map(geldigeDag), [false, false, false, false, false]);
  assert.deepEqual(['1900-01-01', '2020-02-29', today()].map(geldigeDag), [true, true, true]);
  const c = filmState(7); openInvoer(c); c.rt = 80; c.date = '0202-05-01'; await bewaar(c); assert.equal(store.films.get('m7').logs[0].d, today());
});

test("'Onbekende film' wordt nooit de titel van een film", async () => {
  const d = docFor(filmOf(99)); assert.equal(d.t, ''); assert.equal(titelVan(d), '', 'nog leeg: hij komt van TMDB');
});
