// Films bij een filter (features/zoeken/bladeren.js): steeds 21 erbij terwijl TMDB er 20 per pagina geeft, wat overblijft
// ligt klaar, geen dubbele films, fouten zonder kringetje, en een ander filter terwijl er nog geladen wordt.
// Nep-server, geen netwerk; de films zijn verzonnen.
import './hulp/zonder-toeval.js';
import 'fake-indexeddb/auto';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
const { flags } = await import('../src/flags.js');
flags.accounts = true; flags.tmdbServer = true;
mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok-1' } } }) } });

const lijsten = {};      // genre → {films, kapot: Set van pagina's die mislukken, poort: Promise waar het antwoord op wacht}
let aanroepen = [];      // per aanroep van de server: welke pagina's erin zaten
globalThis.fetch = async (url, opt = {}) => {
  if (!opt.body) return new Response('nee', { status: 404 });
  const { verzoeken } = JSON.parse(opt.body);
  aanroepen.push(verzoeken.map(v => v.pad.startsWith('/collection/') ? v.pad : v.params.with_genres + v.params.page).sort());
  const antwoorden = await Promise.all(verzoeken.map(async v => {
    if (v.pad.startsWith('/collection/')) return { status: 200, data: { parts: lijsten.reeks.films }, at: Date.now() };
    const l = lijsten[v.params.with_genres], n = +v.params.page;
    if (l.poort) await l.poort;
    if (l.kapot.has(n)) return { status: 500, fout: 'stuk' };
    return { status: 200, data: { page: n, results: l.films.slice((n - 1) * 20, n * 20), total_pages: Math.max(1, Math.ceil(l.films.length / 20)) }, at: Date.now() };
  }));
  return new Response(JSON.stringify({ antwoorden }), { status: 200 });
};
Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true, writable: true });

const { BR, PER_KEER, OPNIEUW_NA, brFilms, brOnderweg, brMeer, magVanzelf, wisFilms, laadFilms } = await import('../src/features/zoeken/bladeren.js');

let nr = 0;
const film = id => ({ id, title: 'Film ' + id, release_date: '2001-01-01', poster_path: '/p.jpg' });
/** Een lijst van n films met een eigen genre (elke test een nieuw genre: antwoorden blijven in het korte geheugen). */
function lijst(n, films = Array.from({ length: n }, (_, i) => film(++nr * 1000 + i))) { const g = 'g' + ++nr + '-'; lijsten[g] = { films, kapot: new Set(), poort: null }; return g }
let beelden = [];        // wat het scherm bij elke done() zou tekenen: [films, plaatshouders]
const done = () => beelden.push([brFilms().length, brOnderweg()]);
const vraag = (g, meer) => laadFilms(g, async () => ({ mode: 'discover', p: { with_genres: g } }), meer, done);
const ids = () => brFilms().map(x => x.id);

beforeEach(() => { wisFilms(); beelden = []; aanroepen = []; navigator.onLine = true });

test('eerst 21 films: twee pagina\'s in één aanroep, en de rest ligt klaar', async () => {
  const g = lijst(100);
  await vraag(g, false);
  assert.equal(PER_KEER % 3, 0, 'hele rijen van drie');
  assert.deepEqual(aanroepen, [[g + 1, g + 2]]);
  assert.deepEqual(beelden, [[0, 21], [20, 1], [21, 0]], 'steeds films en plaatshouders samen 21: nooit een lege plek');
  assert.equal(BR.items.length, 40); assert.equal(brMeer(), true);
});

test('daarna steeds 21 erbij: wat klaarligt staat er meteen, en er gaat hooguit één aanroep per keer', async () => {
  const g = lijst(100);
  await vraag(g, false); beelden = []; aanroepen = [];
  for (let i = 0; i < 3; i++) await vraag(g, true);
  assert.deepEqual(beelden, [[40, 2], [42, 0], [60, 3], [63, 0], [80, 4], [84, 0]]);
  assert.deepEqual(aanroepen, [[g + 3], [g + 4], [g + 5]]);
  assert.equal(brMeer(), true, 'er liggen er nog 16');
  await vraag(g, true);
  assert.equal(brFilms().length, 100); assert.equal(brMeer(), false); assert.equal(aanroepen.length, 3, 'die lagen al klaar');
  await vraag(g, true); assert.equal(brFilms().length, 100, 'op is op');
  assert.deepEqual(ids(), lijsten[g].films.map(f => f.id), 'zelfde volgorde als TMDB');
});

test('twee keer tegelijk vragen telt één keer', async () => {
  const g = lijst(100);
  await vraag(g, false);
  await Promise.all([vraag(g, true), vraag(g, true), vraag(g, true)]);
  assert.equal(brFilms().length, 42); assert.equal(magVanzelf(), true);
});

test('dubbele films tellen niet mee: dan haalt hij er een pagina bij', async () => {
  const a = Array.from({ length: 20 }, (_, i) => film(900000 + i)), b = Array.from({ length: 40 }, (_, i) => film(910000 + i));
  const g = lijst(0, [...a, ...a, ...b]);
  await vraag(g, false);
  assert.equal(brFilms().length, 21); assert.equal(BR.page, 3);
  await vraag(g, true); await vraag(g, true);
  assert.equal(brFilms().length, 60); assert.equal(new Set(ids()).size, 60);
});

test('korte lijst en niets gevonden: alles in één keer, zonder plaatshouders die blijven staan', async () => {
  const g = lijst(5), leeg = lijst(0);
  await vraag(g, false);
  assert.equal(brFilms().length, 5); assert.equal(brMeer(), false); assert.equal(brOnderweg(), 0);
  await vraag(leeg, false);
  assert.equal(brFilms().length, 0); assert.equal(brMeer(), false); assert.equal(BR.err, ''); assert.equal(BR.oud, false);
});

test('een pagina mislukt: alleen hele rijen, geen kringetje, en daarna verder waar het misging', async () => {
  const g = lijst(100); lijsten[g].kapot.add(3);
  await vraag(g, false); await vraag(g, true);
  assert.equal(BR.err, 'zoeken.ladenMislukt'); assert.equal(brFilms().length, 39, '40 films, maar 13 hele rijen'); assert.equal(brOnderweg(), 0);
  assert.equal(magVanzelf(), false, 'even rust');
  const echt = Date.now; Date.now = () => echt() + OPNIEUW_NA; try { assert.equal(magVanzelf(), true, 'na de rust weer vanzelf') } finally { Date.now = echt }
  lijsten[g].kapot.clear(); await vraag(g, true);
  assert.equal(BR.err, ''); assert.equal(brFilms().length, 42, 'niet nog eens 21 erbij'); assert.equal(magVanzelf(), true);
});

test('de eerste pagina mislukt: melding, en Opnieuw begint gewoon', async () => {
  const g = lijst(50); lijsten[g].kapot.add(1);
  await vraag(g, false);
  assert.equal(BR.err, 'zoeken.ladenMislukt'); assert.deepEqual(brFilms(), []);
  lijsten[g].kapot.clear(); await vraag(g, true);
  assert.equal(BR.err, ''); assert.equal(brFilms().length, 21);
});

test('geen internet: wat er stond blijft staan, en terug online gaat het verder', async () => {
  const g = lijst(100);
  await vraag(g, false); navigator.onLine = false; aanroepen = [];
  await vraag(g, true);
  assert.equal(BR.err, 'zoeken.internetNodig'); assert.equal(brFilms().length, 39); assert.equal(magVanzelf(), false); assert.deepEqual(aanroepen, []);
  navigator.onLine = true; await vraag(g, true);
  assert.equal(brFilms().length, 42); assert.equal(BR.err, '');
  const h = lijst(30); navigator.onLine = false; await vraag(h, false);
  assert.deepEqual(brFilms(), []); assert.equal(BR.err, 'zoeken.internetNodig');
});

test('ander filter: de vorige films blijven gedimd staan tot de nieuwe er zijn, hooguit 21', async () => {
  const g = lijst(100), h = lijst(100);
  await vraag(g, false); await vraag(g, true); const vorige = ids().slice(0, 21); beelden = [];
  let eerste = null;
  await laadFilms(h, async () => ({ mode: 'discover', p: { with_genres: h } }), false, () => { eerste ??= { oud: BR.oud, ids: ids() }; done() });
  assert.deepEqual(eerste, { oud: true, ids: vorige });
  assert.deepEqual(beelden[0], [21, 0], 'geen plaatshouders achter de gedimde films');
  assert.equal(BR.oud, false); assert.deepEqual(ids(), lijsten[h].films.slice(0, 21).map(f => f.id));
});

test('ander filter terwijl er nog geladen wordt: het oude antwoord telt niet meer', async () => {
  const g = lijst(100), h = lijst(100); let open; lijsten[g].poort = new Promise(r => { open = r });
  const eerst = vraag(g, false), dan = vraag(h, false);
  await dan; assert.equal(BR.key, h); const goed = ids();
  open(); await eerst;
  assert.deepEqual(ids(), goed); assert.equal(BR.page, 2); assert.equal(BR.busy, false);
});

test('heen en terug tussen twee filters: geen pagina dubbel geteld of overgeslagen', async () => {
  const g = lijst(100), h = lijst(100); let open; lijsten[g].poort = new Promise(r => { open = r });
  const alles = [vraag(g, false), vraag(h, false), vraag(g, false)];
  open(); await Promise.all(alles);
  assert.equal(BR.key, g); assert.equal(BR.page, 2); assert.equal(BR.items.length, 40);
  await vraag(g, true); assert.deepEqual(ids(), lijsten[g].films.slice(0, 42).map(f => f.id));
});

test('filter weg terwijl er nog geladen wordt: er komt niets meer in de lijst', async () => {
  const g = lijst(100); let open; lijsten[g].poort = new Promise(r => { open = r });
  const eerst = vraag(g, false); wisFilms(); open(); await eerst;
  assert.deepEqual(BR.items, []); assert.equal(BR.key, ''); assert.equal(BR.busy, false);
});

test('filmreeks: in één keer binnen, op datum, en ook met 21 per keer', async () => {
  lijsten.reeks = { films: Array.from({ length: 25 }, (_, i) => ({ ...film(950000 + i), release_date: String(2025 - i) + '-01-01' })) };
  const reeks = meer => laadFilms('reeks', async () => ({ mode: 'coll', id: 7 }), meer, done);
  await reeks(false);
  assert.deepEqual(aanroepen, [['/collection/7']]); assert.equal(brFilms().length, 21); assert.equal(brFilms()[0].d, '2001-01-01'); assert.equal(brMeer(), true);
  await reeks(true);
  assert.equal(brFilms().length, 25); assert.equal(brMeer(), false); assert.equal(aanroepen.length, 1);
});
