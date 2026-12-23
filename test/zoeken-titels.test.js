// Zoeken op titel via de server (features/zoeken/titels.js, deel C): één verzoek na de typpauze, terug-wissen uit het
// geheugen, voorlopige treffers tijdens het typen, fouten zonder kringetje, offline, meer pagina's.
// Nep-server, geen netwerk; de films zijn verzonnen.
import 'fake-indexeddb/auto';
import { test } from 'node:test';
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

let jaren = [];           // met welk jaar er gezocht werd
const FILMS = ['The Godfather', 'God of War', 'Godzilla', 'Gods and Monsters', 'Godspell', 'Alien', 'Aliens'].map((t, i) => ({ id: i + 1, title: t, original_title: t, release_date: '1990-01-01' }));
let storing = false;
const kapot = new Set();  // 'woord#pagina' die mislukt
const zoekwoorden = [];   // wat er echt naar de server ging
let mensen = null;        // antwoord van /search/person; null = dat deel mislukt
globalThis.fetch = async (url, opt = {}) => {
  if (!opt.body) return new Response('nee', { status: 404 });
  const body = JSON.parse(opt.body);
  if (storing) return new Response('{"fout":"druk"}', { status: 503 });
  return new Response(JSON.stringify({ antwoorden: body.verzoeken.map(v => {
    if (v.pad === '/search/person') return mensen ? { status: 200, data: { results: mensen }, at: Date.now() } : { status: 404, fout: 'nee' };
    const q = v.params.query.toLowerCase(), pagina = +(v.params.page || 1);
    zoekwoorden.push(q + (pagina > 1 ? '#' + pagina : ''));
    if (v.params.year) jaren.push(v.params.year);
    if (kapot.has(q + '#' + pagina)) return { status: 500, fout: 'stuk' };
    const alle = FILMS.filter(f => f.title.toLowerCase().includes(q) && (!v.params.year || f.release_date.startsWith(v.params.year)));
    // twee per pagina, zodat 'meer' iets te doen heeft
    return { status: 200, data: { page: pagina, results: alle.slice((pagina - 1) * 2, pagina * 2), total_pages: Math.ceil(alle.length / 2) }, at: Date.now() };
  }) }), { status: 200 });
};
Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true, writable: true });

const { zoekTitel, zorgVoor, opnieuw, meer, titelStand, PAUZE, _wis } = await import('../src/features/zoeken/titels.js');

const wacht = ms => new Promise(r => setTimeout(r, ms));
async function tot(fn, max = 3000) { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > max) throw new Error('duurde te lang'); await wacht(10) } }
const titels = st => st.films.map(f => f.t);

test('typen: één verzoek na de pauze, voor het laatste woord', async () => {
  _wis(); zoekwoorden.length = 0; let klaar = 0;
  zoekTitel('g', () => klaar++); zoekTitel('go', () => klaar++); zoekTitel('god', () => klaar++);
  assert.equal(titelStand('god').klaar, false, 'nog bezig: geen "niets gevonden"');
  await wacht(PAUZE / 2); assert.deepEqual(zoekwoorden, [], 'nog in de pauze');
  await tot(() => klaar === 1);
  assert.deepEqual(zoekwoorden, ['god']);
  const st = titelStand('god');
  assert.equal(st.klaar, true); assert.deepEqual(titels(st), ['The Godfather', 'God of War']); assert.equal(st.meer, true);
});

test('verder typen: de vorige treffers die nog passen blijven staan tot het antwoord er is', async () => {
  let klaar = 0;
  zoekTitel('godf', () => klaar++);
  const voorlopig = titelStand('godf');
  assert.equal(voorlopig.klaar, false); assert.deepEqual(titels(voorlopig), ['The Godfather']);
  await tot(() => klaar === 1);
  assert.deepEqual(titels(titelStand('godf')), ['The Godfather']);
});

test('doortypen waarbij niets meer past: de vorige lijst blijft (gedimd) staan in plaats van leeg', async () => {
  let klaar = 0;
  zoekTitel('godfx', () => klaar++);
  const st = titelStand('godfx');
  assert.equal(st.klaar, false); assert.equal(st.oud, true); assert.deepEqual(titels(st), ['The Godfather']);
  await tot(() => klaar === 1);
  assert.deepEqual(titelStand('godfx'), { films: [], makers: [], klaar: true, meer: false, meerBezig: false, meerMis: false });
  // een nieuw woord (geen voortzetting): geen oude lijst, gewoon plaatshouders
  zoekTitel('xyz', () => {}); assert.equal(titelStand('xyz').oud, undefined); assert.deepEqual(titelStand('xyz').films, []);
  await wacht(PAUZE + 100);
});

test('terug-wissen komt uit het geheugen: geen nieuw verzoek', async () => {
  const voor = zoekwoorden.length;
  zoekTitel('god', () => {});
  await wacht(PAUZE + 50);
  assert.equal(zoekwoorden.length, voor); assert.equal(titelStand('god').klaar, true);
});

test('meer resultaten: volgende pagina erachter, zonder dubbele', async () => {
  let klaar = 0;
  await meer('god', () => klaar++);
  assert.deepEqual(titels(titelStand('god')), ['The Godfather', 'God of War', 'Godzilla', 'Gods and Monsters']);
  assert.equal(titelStand('god').meer, true);
  await meer('god', () => klaar++);
  assert.equal(titelStand('god').meer, false); assert.equal(titelStand('god').films.length, 5);
});

test('storing: duidelijke stand, niet steeds opnieuw, wel met de knop', async () => {
  storing = true; let klaar = 0;
  zoekTitel('alien', () => klaar++);
  await tot(() => klaar === 1, 15000);   // de client probeert een paar keer opnieuw voordat hij het opgeeft
  assert.equal(titelStand('alien').fout, true); assert.equal(titelStand('alien').klaar, true);
  const voor = zoekwoorden.length;
  zorgVoor('alien', () => klaar++);      // opnieuw tekenen vlak na de fout: niet meteen opnieuw (geen kringetje)
  assert.equal(titelStand('alien').fout, true);
  storing = false;
  opnieuw('alien', () => klaar++);
  await tot(() => titelStand('alien').films.length === 2);
  assert.equal(titelStand('alien').fout, undefined); assert.ok(zoekwoorden.length > voor);
});

test('zonder internet: alleen je eigen films, geen verzoek', async () => {
  navigator.onLine = false; const voor = zoekwoorden.length;
  zoekTitel('monsters', () => {});
  await wacht(PAUZE + 50);
  assert.equal(zoekwoorden.length, voor);
  assert.deepEqual(titelStand('monsters'), { films: [], klaar: true, offline: true });
  navigator.onLine = true;
  let klaar = 0; zorgVoor('monsters', () => klaar++);   // terug online: opnieuw tekenen zoekt vanzelf
  await tot(() => klaar === 1);
  assert.deepEqual(titels(titelStand('monsters')), ['Gods and Monsters']);
});

test('makers: vanaf drie letters, met de films mee; mislukt dat deel, dan staan de films er gewoon', async () => {
  const film = { title: 'Dubbel zes', vote_count: 900 };
  mensen = [{ id: 7, name: 'Godfried Pel', known_for_department: 'Directing', known_for: [film] }];
  _wis(); let klaar = 0;
  zoekTitel('go', () => klaar++); await tot(() => klaar === 1);
  assert.deepEqual(titelStand('go').makers, [], 'twee letters: niet zoeken');
  zoekTitel('god', () => klaar++); await tot(() => klaar === 2);
  assert.deepEqual(titelStand('god').makers.map(m => m.naam), ['Godfried Pel']);
  zoekTitel('godf', () => klaar++);
  assert.equal(titelStand('godf').makers.length, 1, 'past nog: blijft staan tijdens het typen');
  mensen = null; await tot(() => klaar === 3);
  assert.deepEqual(titelStand('godf').makers, []); assert.deepEqual(titels(titelStand('godf')), ['The Godfather']);
});

test('meer resultaten mislukt: dat zegt hij, en opnieuw proberen lukt', async () => {
  _wis(); mensen = []; let klaar = 0;
  zoekTitel('go', () => klaar++); await tot(() => klaar === 1);
  kapot.add('go#2'); await meer('go', () => klaar++);
  assert.deepEqual([titelStand('go').meerMis, titelStand('go').meer, titelStand('go').films.length], [true, true, 2]);
  navigator.onLine = false; await meer('go', () => klaar++); assert.equal(titelStand('go').meerMis, true, 'zonder internet ook'); navigator.onLine = true;
  kapot.clear(); await meer('go', () => klaar++);
  assert.deepEqual([titelStand('go').meerMis, titelStand('go').films.length], [false, 4]);
});

test('een jaartal achter de titel: past er niets, dan de titel in dat jaar; een titel die zo heet blijft gewoon', async () => {
  _wis(); jaren = []; zoekwoorden.length = 0; let klaar = 0;
  zoekTitel('Alien 1990', () => klaar++); await tot(() => klaar === 1);
  assert.deepEqual(titels(titelStand('alien 1990')), ['Alien', 'Aliens']); assert.deepEqual(jaren, ['1990']); assert.deepEqual(zoekwoorden, ['alien 1990', 'alien']);
  zoekTitel('alien (1985)', () => klaar++); await tot(() => klaar === 2);
  assert.deepEqual(titelStand('alien (1985)').films, [], 'niet uit dat jaar');
  FILMS.push({ id: 99, title: 'Alien 2049', original_title: 'Alien 2049', release_date: '2017-01-01' });
  jaren = []; zoekTitel('alien 2049', () => klaar++); await tot(() => klaar === 3); FILMS.pop();
  assert.deepEqual(titels(titelStand('alien 2049')), ['Alien 2049']); assert.deepEqual(jaren, []);
});

test('noodknop of geweigerde sleutel: niet "niets gevonden", maar niet bereikbaar', async () => {
  const { T } = await import('../src/core/tmdb/client.js');
  _wis(); T.bad = true;
  try { assert.deepEqual(titelStand('alien'), { films: [], klaar: true, uit: true }) } finally { T.bad = false }
});
