// Fase 2, blok S3: het profiel van een ander. De serverlaag (core/gedeeld/anderen.js: pagina's tot een lege pagina),
// het omzetten naar filmrecords en het rekenen met dezelfde Profiel-logica (features/vrienden/profielvan-logic.js).
// Geen netwerk.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));

const { flags } = await import('../src/flags.js');
flags.accounts = true; flags.vrienden = true;
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const A = await import('../src/core/gedeeld/anderen.js');
const PV = await import('../src/features/vrienden/profielvan-logic.js');
const { statsVan: profileStats } = await import('../src/features/profiel/reken.js');

const film = (i, extra = {}) => ({ key: 'm' + i, film_id: i, custom: false, t: null, rating: 80, fav: null, watch: false, watch_at: null,
  kijkbeurten: [{ d: '2026-03-0' + (1 + (i % 9)), r: 80, at: i }], ...extra });

// nep-Supabase: bob_kijkt is openbaar met 2.300 films, els_prive is privé, weg_weg bestaat niet
function nepClient() {
  const bob = Array.from({ length: 2300 }, (_, i) => film(1000 + i));
  bob.push(film(5, { rating: 40, kijkbeurten: [{ d: '2025-01-01', r: 40, at: 1 }] }));
  bob.push(film(200000000001, { custom: true, t: 'Eigen film van Bob', rating: 100 }));
  bob.push(film(6, { rating: null, kijkbeurten: [], watch: false, fav: 1 }));
  bob.sort((a, b) => (a.key < b.key ? -1 : 1));
  const db = { aanroepen: [] };
  const profielen = {
    bob_kijkt: { gebruikersnaam: 'bob_kijkt', weergavenaam: 'Bob', bio: 'Hoi', openbaar: true, relatie: null, films_zichtbaar: true, kijklijst_zichtbaar: false },
    els_prive: { gebruikersnaam: 'els_prive', weergavenaam: 'Els', bio: null, openbaar: false, relatie: null, films_zichtbaar: false, kijklijst_zichtbaar: false }
  };
  return {
    db,
    rpc: async (naam, args) => {
      db.aanroepen.push(naam);
      if (naam === 'profiel_van') return { data: profielen[args.naam] ? [profielen[args.naam]] : [], error: null };
      if (naam === 'films_van') {
        if (args.naam !== 'bob_kijkt') return { data: [], error: null };
        const vanaf = args.na ? bob.findIndex(f => f.key > args.na) : 0;
        return { data: vanaf < 0 ? [] : bob.slice(vanaf, vanaf + 1000), error: null };
      }
      if (naam === 'lijsten_van') return { data: args.naam === 'bob_kijkt' ? [{ id: 'l1', name: 'Zondag', items: [{ id: 1000, at: 1 }], at: 1, upd: 1 }] : [], error: null };
      return { data: null, error: { code: 'PGRST202' } };
    }
  };
}
const wacht = ms => new Promise(r => setTimeout(r, ms));
const opnieuw = c => { zetClientVoorTest(c); PV.vergeetAlles() };

test('films ophalen: pagina na pagina tot een lege pagina', async () => {
  const c = nepClient(); opnieuw(c);
  const r = await A.haalFilms('@Bob_Kijkt');
  assert.equal(r.films.length, 2303);
  assert.equal(c.db.aanroepen.filter(a => a === 'films_van').length, 4, '3 volle pagina\'s en één lege');
});

test('een rij van de server → een filmrecord zoals je eigen films', () => {
  const d = PV.naarDoc(film(42, { kijkbeurten: [{ d: '2026-12-01', r: 70, at: 3 }], fav: 9 }));
  assert.deepEqual(d, { key: 'm42', id: 42, custom: false, t: '', rating: 80, fav: 9, watch: false, logs: [{ d: '2026-12-01', r: 70, at: 3 }] });
  assert.equal(PV.naarDoc(film(200000000001, { custom: true, t: 'Eigen' })).t, 'Eigen', 'titel alleen bij een eigen film');
});

test('getallen: dezelfde Profiel-logica als voor jezelf', () => {
  const docs = [film(1), film(2, { rating: 60 }), film(3, { rating: null, kijkbeurten: [], fav: 1 }), film(4, { kijkbeurten: [], watch: true })].map(PV.naarDoc);
  const s = profileStats(docs, new Date('2026-06-01'));
  assert.equal(s.seen, 2, 'alleen films met een kijkbeurt tellen als gezien');
  assert.equal(s.avg, 70);
  assert.equal(s.inYear, 2); assert.equal(s.watch, 1);
});

test('openbaar profiel: eerst de kop, dan films en lijsten', async () => {
  const c = nepClient(); opnieuw(c);
  assert.equal(PV.profielVanStand('bob_kijkt').stand, 'laden');
  let klaar = 0; PV.laadProfielVan('bob_kijkt', () => klaar++);
  await wacht(20);
  const s = PV.profielVanStand('bob_kijkt');
  assert.equal(s.stand, 'ok'); assert.equal(s.compleet, true); assert.equal(klaar, 2, 'kop, en daarna films en lijsten');
  assert.equal(profileStats(PV.docsVan('bob_kijkt')).seen, 2302);
  assert.equal(PV.docsVan('bob_kijkt').find(d => d.custom).t, 'Eigen film van Bob');
  assert.equal(PV.lijstenVan('bob_kijkt')[0].name, 'Zondag');
  PV.laadProfielVan('bob_kijkt', () => klaar++); await wacht(5);
  assert.equal(klaar, 2, 'net opgehaald: niet nog eens');
  PV.vergeetProfielVan('bob_kijkt');
  assert.equal(PV.profielVanStand('bob_kijkt').stand, 'laden', 'na een wijziging in jullie relatie: opnieuw');
});

test('privé profiel: geen films of lijsten opvragen; onbekend = weg', async () => {
  const c = nepClient(); opnieuw(c);
  PV.laadProfielVan('els_prive', () => {}); PV.laadProfielVan('weg_weg', () => {});
  await wacht(10);
  const s = PV.profielVanStand('els_prive');
  assert.equal(s.stand, 'ok'); assert.equal(s.profiel.films_zichtbaar, false);
  assert.ok(!c.db.aanroepen.includes('films_van') && !c.db.aanroepen.includes('lijsten_van'), 'niet vragen wat je niet mag zien');
  assert.equal(PV.docsVan('els_prive'), null);
  assert.equal(PV.profielVanStand('weg_weg').stand, 'weg');
});

test('offline: fout, en met de knop opnieuw', async () => {
  zetClientVoorTest({ rpc: async () => { throw new TypeError('Load failed') } }); PV.vergeetAlles();
  PV.laadProfielVan('bob_kijkt', () => {}); await wacht(5);
  assert.equal(PV.profielVanStand('bob_kijkt').stand, 'fout');
  zetClientVoorTest(nepClient());
  PV.laadProfielVan('bob_kijkt', () => {}, { opnieuw: true }); await wacht(20);
  assert.equal(PV.profielVanStand('bob_kijkt').stand, 'ok');
});

test('het geheugen hoort bij het account', async () => {
  opnieuw(nepClient()); PV.laadProfielVan('bob_kijkt', () => {}); await wacht(20);
  mem.set('kb-account', JSON.stringify({ id: 'acc-b' }));
  assert.equal(PV.profielVanStand('bob_kijkt').stand, 'laden', 'ander account: niet wat A mocht zien');
  mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));
});

test('zo geef je sterren: afgerond op halve sterren, en de twee hoogste staafjes', async () => {
  const { verdeling } = await import('../src/features/profiel/reken.js');
  const docs = [10, 14, 64, 66, 70, 74, 76, 80, 84, 100, null].map((r, i) => ({ id: i, rating: r, logs: [{ d: '2026-01-01', r }] })).concat({ id: 99, rating: 90, logs: [] });
  const v = verdeling(docs);
  assert.deepEqual(v.aantal, [2, 0, 0, 0, 0, 1, 3, 3, 0, 1]);
  assert.deepEqual(v.top, [6, 7]); assert.equal(v.n, 10); assert.equal(v.avg, 63.8, 'niet vast afgerond: dat doet fmtR');
  assert.deepEqual(verdeling([]), { n: 0, aantal: Array(10).fill(0), top: [], avg: 0 });
  assert.deepEqual(verdeling(docs.slice(-3, -1)).top, [9]);
});

test('na twee minuten alleen zijn profiel opnieuw; zijn films (soms duizenden) pas na tien minuten, of als je iets anders mag zien', async t => {
  const c = nepClient(); opnieuw(c); const echt = Date.now; let extra = 0; t.mock.method(Date, 'now', () => echt() + extra);
  const tel = n => c.db.aanroepen.filter(a => a === n).length, laad = async () => { PV.laadProfielVan('bob_kijkt', () => {}); await wacht(20) };
  await laad(); assert.deepEqual([tel('profiel_van'), tel('films_van')], [1, 4]);
  extra = PV.VERS_MS + 1000; await laad(); assert.deepEqual([tel('profiel_van'), tel('films_van')], [2, 4]); assert.equal(PV.docsVan('bob_kijkt').length, 2303);
  extra = PV.FILMS_VERS_MS + 5000; await laad(); assert.equal(tel('films_van'), 8);
  const rpc = c.rpc; c.rpc = async (n, a) => { const r = await rpc(n, a); return n === 'profiel_van' ? { data: [{ ...r.data[0], relatie: 'vrienden', kijklijst_zichtbaar: true }], error: null } : r };
  extra += PV.VERS_MS + 1000; await laad(); assert.equal(tel('films_van'), 12, 'nu zie je ook zijn kijklijst');
  c.rpc = async (n, a) => { const r = await rpc(n, a); return n === 'profiel_van' ? { data: [{ ...r.data[0], films_zichtbaar: false }], error: null } : r };
  extra += PV.VERS_MS + 1000; await laad(); assert.equal(PV.docsVan('bob_kijkt'), null, 'privé geworden: zijn films meteen uit het geheugen');
});

test('geen internet: wat je al had blijft staan, en zodra het terug is mag het meteen opnieuw', async t => {
  const c = nepClient(); opnieuw(c); PV.laadProfielVan('bob_kijkt', () => {}); await wacht(20);
  const echt = Date.now; let extra = PV.VERS_MS + 1000; t.mock.method(Date, 'now', () => echt() + extra);
  zetClientVoorTest({ rpc: async () => { throw new TypeError('Load failed') } }); PV.laadProfielVan('bob_kijkt', () => {}); await wacht(5);
  const s = PV.profielVanStand('bob_kijkt'); assert.equal(s.stand, 'ok'); assert.ok(s.fout); assert.ok(s.compleet);
  zetClientVoorTest(c); const voor = c.db.aanroepen.length; PV.laadProfielVan('bob_kijkt', () => {}); await wacht(5); assert.equal(c.db.aanroepen.length, voor);
  PV.naFout(); PV.laadProfielVan('bob_kijkt', () => {}); await wacht(20); assert.equal(PV.profielVanStand('bob_kijkt').fout, null);
});
