// Het menu van een film (features/film/gezien.js, knop.js en delen.js): één tik op 'Gezien' zet een kijkbeurt van vandaag in je dagboek, de sterren die dan in
// beeld komen horen bij die kijkbeurt, en nog een tik haalt hem weer weg. Er gaat nooit iets verloren wat er al stond.
import './hulp/browser.js';
import { test, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
const { store } = await import('../src/core/store/index.js'), { today } = await import('../src/core/format.js'), { META } = await import('../src/core/tmdb/meta.js');
await import('../src/features/film/index.js');
const { filmState, openInvoer, bewaar, haalBij } = await import('../src/features/film/logic.js');
const { menuStaat, menuBij, zetGezien, haalGezienWeg, wegSoort, kanWeer } = await import('../src/features/film/gezien.js');
const { kijkbeurtenHtml } = await import('../src/features/film/kijkbeurten.js');
const { standVan } = await import('../src/features/film/knop.js'), { deelTekst } = await import('../src/features/film/delen.js');

const film = (id, o = {}) => store.films.put({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: null, watch: false, logs: [], ...o });
const beurt = (d, r, o = {}) => ({ d, r, rev: '', at: Date.parse(d), ...o }), nu = id => store.films.get('m' + id), logs = id => nu(id).logs.map(l => [l.d, l.r, l.rev]);
let klok = 1000;
before(async () => { await store.init(); mock.method(performance, 'now', () => klok) });
beforeEach(() => store.wisAlles());

test('Gezien: een kijkbeurt van vandaag, nog zonder cijfer, en de film gaat van je kijklijst. De sterren horen bij die kijkbeurt', async () => {
  await film(1, { watch: true, watchAt: 5 }); const c = menuStaat(1); assert.deepEqual([c.log, c.rt, kanWeer(c)], [null, null, false]);
  assert.ok(await zetGezien(c)); assert.deepEqual([logs(1), nu(1).watch, nu(1).rating], [[[today(), null, '']], false, null]);
  assert.deepEqual([c.log.d, c.rt, c.invoer], [today(), null, 'aanpas']);
  c.rt = 84; assert.ok(await bewaar(c)); assert.deepEqual([logs(1), nu(1).rating], [[[today(), 84, '']], 84], 'geen tweede kijkbeurt');
});

test('nog een tik: de kijkbeurt van net is weg en de film staat weer op je kijklijst, op dezelfde plek. Een snelle dubbeltik telt niet', async () => {
  await film(2, { watch: true, watchAt: 5 }); const c = menuStaat(2); await zetGezien(c); assert.equal(wegSoort(c), 'niets');
  klok += 700; assert.equal(wegSoort(c), 'weg'); assert.equal(await haalGezienWeg(c), true);
  assert.deepEqual([logs(2), nu(2).watch, nu(2).watchAt, c.log, c.rt], [[], true, 5, null, null]);
  await zetGezien(c); assert.deepEqual(logs(2), [[today(), null, '']], 'en daarna gewoon weer aan');
  // een film die nergens op stond, laat niets achter
  const leeg = menuStaat(3); await zetGezien(leeg); klok += 700; await haalGezienWeg(leeg); assert.equal(!!nu(3), false);
});

test('stond hij al langer in je dagboek, dan eerst de vraag; zag je hem vaker, dan kies je zelf op de pagina', async () => {
  await film(4, { rating: 60, logs: [beurt('2026-01-01', 60)] }); const c = menuStaat(4); assert.deepEqual([c.rt, wegSoort(c), kanWeer(c)], [60, 'vraag', true]);
  await haalGezienWeg(c); assert.equal(!!nu(4), false, 'hij stond verder nergens op');
  await film(5, { rating: 80, logs: [beurt('2026-01-01', 60), beurt('2026-02-02', 80)] }); assert.equal(wegSoort(menuStaat(5)), 'meer');
  // schreef je net een review bij de kijkbeurt van zojuist, dan gaat die niet zomaar weg
  await film(6); const d = menuStaat(6); await zetGezien(d); klok += 700; d.log.rev = 'Mooi'; assert.equal(wegSoort(d), 'vraag');
});

test('vandaag weer gezien: hij houdt je vorige cijfer tot je opnieuw kiest, en je oude kijkbeurt blijft zoals hij was', async () => {
  await film(7, { rating: 70, logs: [beurt('2026-01-01', 70, { rev: 'Toen al goed' })] }); const c = menuStaat(7); await zetGezien(c);
  assert.deepEqual([nu(7).rating, c.rt, kanWeer(c)], [70, 70, false], 'de film verliest zijn cijfer niet');
  c.rt = 90; await bewaar(c); assert.deepEqual([logs(7), nu(7).rating], [[['2026-01-01', 70, 'Toen al goed'], [today(), 90, '']], 90]);
  klok += 700; assert.equal(wegSoort(c), 'weg'); await haalGezienWeg(c); assert.deepEqual([logs(7), c.log.d, c.rt], [[['2026-01-01', 70, 'Toen al goed']], '2026-01-01', 70], 'de sterren gaan weer over de vorige keer');
});

test('een cijfer geven in het menu laat je review, de datum en openbaar of niet met rust', async () => {
  await film(8, { rating: 50, logs: [beurt('2026-03-03', 50, { rev: 'Een hele review', openbaar: true })] }); const c = menuStaat(8); c.rt = 96; await bewaar(c);
  const [l] = nu(8).logs; assert.deepEqual([l.r, l.rev, l.d, l.openbaar], [96, 'Een hele review', '2026-03-03', true]);
  await film(9, { logs: [beurt('2026-03-03', null, { d: '' })] }); const d = menuStaat(9); assert.equal(d.rt, null); d.rt = 40; await bewaar(d); assert.deepEqual(logs(9), [['', 40, '']], 'zonder datum blijft zonder datum');
});

test('bewaren lukt niet: alles staat weer zoals het stond', async () => {
  await film(10, { watch: true, watchAt: 5 }); const c = menuStaat(10), stuk = mock.method(store.films, 'put', async () => { throw new Error('vol') });
  assert.equal(await zetGezien(c), null); assert.deepEqual([c.d.logs, c.d.watch, c.d.watchAt, c.log, c.gemaakt], [[], true, 5, null, null]);
  stuk.mock.restore(); await zetGezien(c); klok += 700; const weer = mock.method(store.films, 'put', async () => { throw new Error('vol') });
  assert.equal(await haalGezienWeg(c), false); assert.deepEqual([c.d.logs.length, c.d.watch, !!c.log], [1, false, true]); weer.mock.restore();
});

test('wat je op de pagina half invulde, staat er na het menu nog', async () => {
  await film(11, { rating: 60, logs: [beurt('2026-01-01', 60)] }); const pagina = filmState(11); openInvoer(pagina); pagina.rev = 'Half getypt';
  const c = menuStaat(11); assert.equal(c.invoer, 'aanpas'); c.rt = 80; await bewaar(c); haalBij(pagina);
  assert.deepEqual([pagina.invoer, pagina.rev, pagina.d.rating], ['nieuw', 'Half getypt', 80], 'en de pagina kent je nieuwe cijfer');
});

test('verandert de film ergens anders terwijl het menu open is, dan gaat het menu over wat er nu staat', async () => {
  await film(12, { rating: 60, logs: [beurt('2026-01-01', 60)] }); const c = menuStaat(12);
  await film(12, { rating: 90, logs: [...nu(12).logs, beurt('2026-05-05', 90)] }); menuBij(c); assert.deepEqual([c.d.logs.length, c.log.d], [2, '2026-01-01'], 'je had de sterren van die keer in beeld');
  await film(12, { watch: true }); menuBij(c); assert.deepEqual([c.log, c.rt, c.d.watch], [null, null, true], 'op je telefoon alles weggehaald');
});

test('de nieuwste kijkbeurt heeft meteen een knop, een oudere pas na een tik op de regel; vandaag heet Vandaag', async () => {
  await film(14, { rating: 84, logs: [beurt('2024-01-01', 60)] }); const c = filmState(14); c.d.logs = [{ id: 'a', d: '2024-01-01', r: 60, rev: 'oud', at: 1 }, { id: 'b', d: today(), r: 84, rev: '', at: 2 }];
  const html = kijkbeurtenHtml(c, () => {}); assert.match(html, /<b class="fdag">Vandaag<[\s\S]*Review toevoegen[\s\S]*data-kb-open="0" aria-expanded="false">1 januari 2024/);
  assert.equal(html.split('data-kb-pas').length, 2, 'één knop'); assert.doesNotMatch(html, /data-dl/);
  c.open = 0; assert.match(kijkbeurtenHtml(c, () => {}), /data-kb-pas="0">Aanpassen<[\s\S]*data-dl="0"/);
  c.d.logs[1].rev = 'Prachtig'; assert.doesNotMatch(kijkbeurtenHtml(c, () => {}), /Review toevoegen/);
});

test('wat er op de ronde knop staat', () => {
  assert.deepEqual([{ logs: [] }, { logs: [], watch: true }, { logs: [1] }, { logs: [1], rating: 80, watch: true }].map(standVan), ['nieuw', 'kijklijst', 'gezien', 'cijfer']);
});

test('delen als tekst: met jouw cijfer als je dat gaf, anders met de maker', () => {
  META.set(13, { t: 'Baan vier', y: 2025, dir: [[1, 'Ilse Vermeer']] }); const f = { id: 13, t: 'Baan vier' };
  assert.equal(deelTekst({ f, d: { logs: [1], rating: 84 } }), 'Ik gaf Baan vier (2025) 4,2 van de 5 sterren.');
  assert.equal(deelTekst({ f, d: { logs: [] } }), 'Baan vier (2025), van Ilse Vermeer'); assert.equal(deelTekst({ f: { id: 'x', t: 'Eigen film', custom: true }, d: { logs: [] } }), 'Eigen film');
});
