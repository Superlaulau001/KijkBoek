// Ingelogd op een nieuwe telefoon, opnieuw geïnstalleerd, of iOS gooide de opslag weg: je films staan in je account en moeten nog komen. Zolang dat bezig is
// of niet lukt, zegt de app dat, en niet 'Welkom' of 'Nog geen films' (core/store/binnen.js, core/onderweg.js).
import { mem } from './hulp/browser.js';
import { test, before, mock } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';
mock.timers.enable({ apis: ['setInterval'] });   // anders houdt de klok van Start het proces open
Object.assign(globalThis, { window: globalThis, addEventListener() {}, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, CSS: { escape: x => x } });
const zoek = document.querySelector; document.querySelector = s => (/data-venster|\.venster/.test(s) ? null : zoek(s));   // het filmraster meet zichzelf op; hier is geen scherm
globalThis.fetch = async () => { throw new TypeError('Load failed') };

const { store } = await import('../src/core/store/index.js'), { syncNow } = await import('../src/core/store/sync.js');
const { vergeetCursors } = await import('../src/core/store/accountopslag.js');
const { addTexts } = await import('../src/core/i18n/index.js');
// alleen de teksten en de schermen, niet de tabs zelf: die zouden op de achtergrond gaan tekenen
for (const f of ['start', 'profiel', 'lijsten', 'kijklijst', 'dagboek']) addTexts('nl', (await import(`../src/features/${f}/nl.json`, { with: { type: 'json' } })).default, f);
const { viewHome } = await import('../src/features/start/screen.js'), { viewProfiel } = await import('../src/features/profiel/screen.js');
const { dispatch } = await import('../src/core/actions.js'), { S } = await import('../src/core/shell.js');

/** Een server die het even niet doet zolang `stuk` waar is, met één film van je andere telefoon. */
async function server(id, { films = true } = {}) {
  const s = nepServer({ user_id: id }), haal = s.haal; s.stuk = false; s.haal = async (...a) => { if (s.stuk) throw new TypeError('Load failed'); return haal(...a) };
  if (films) {
    await s.stuur('films', [{ id: crypto.randomUUID(), key: 'm550', film_id: 550, custom: false, rating: 80, watch: false, extra: {}, created_at: '2026-12-01T00:00:00Z', deleted_at: null }]);
    await s.stuur('kijkbeurten', [{ id: crypto.randomUUID(), film_key: 'm550', d: '2026-12-01', r: 80, rev: '', created_at: '2026-12-01T00:00:00Z', deleted_at: null }]);
  }
  return s;
}
const events = []; let stop = () => {};
const koppel = s => (stop(), stop = store.koppelSync(s, { onFout() {} }));
/** Wat Start en Profiel nu laten zien. */
const start = () => { const m = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [], children: [], childNodes: [] }; viewHome(m); return m.innerHTML };
const profiel = deel => { S.cv = deel; const leeg = () => ({ innerHTML: '', childNodes: [] }), stukken = [leeg(), leeg(), leeg()], vak = { ...leeg(), querySelectorAll: () => stukken }; viewProfiel({ querySelector: q => (q === '.pdeel' ? vak : leeg()) }); return vak.innerHTML + stukken.map(x => x.innerHTML).join('') };
const DELEN = ['profiel', 'dagboek', 'films', 'lijsten'];

before(async () => { await store.init(); store.subscribe(e => events.push(e.type)) });

test('zonder account is er niets op te halen: gewoon Welkom', () => {
  assert.equal(store.nogOphalen(), ''); assert.match(start(), /Welkom bij/); assert.match(profiel('films'), /Nog geen films/);
});

test('nieuwe telefoon: eerst bezig, bij een fout een knop, en daarna je films', async () => {
  await store.wisselNaar('acc-1'); const s = await server('acc-1'); s.stuk = true;
  assert.equal(store.nogOphalen(), 'bezig'); for (const html of [start(), ...DELEN.map(profiel)]) { assert.match(html, /Je films komen eraan/); assert.doesNotMatch(html, /Welkom|Nog geen/) }
  events.length = 0; koppel(s); await syncNow(); assert.ok(events.includes('sync'), 'de schermen tekenen opnieuw');
  for (const html of [start(), ...DELEN.map(profiel)]) { assert.match(html, /Je films zijn er nog niet/); assert.match(html, /data-act="haalfilms"[^>]*>Opnieuw proberen/) }
  events.length = 0; await syncNow(); assert.deepEqual(events, [], 'nog steeds niet: niet steeds opnieuw tekenen');
  s.stuk = false; dispatch('haalfilms'); assert.match(start(), /Je films komen eraan/, 'meteen te zien dat hij het probeert'); await syncNow();
  assert.equal(store.films.all().length, 1); assert.equal(store.nogOphalen(), ''); assert.doesNotMatch(start(), /Welkom|komen eraan|nog niet/); assert.doesNotMatch(profiel('films'), /Nog geen|komen eraan|nog niet/);
  s.stuk = true; await syncNow(); assert.equal(store.nogOphalen(), '', 'later een keer geen internet: je films staan er al');
});

test('zeker geen internet: niet "komen eraan", ook niet na een tik op de knop; weer internet: wel', async () => {
  stop(); await store.wisselNaar('acc-offline'); const s = await server('acc-offline'), lijn = aan => Object.defineProperty(navigator, 'onLine', { value: aan, configurable: true });
  lijn(false); try {
    assert.match(start(), /Je films zijn er nog niet/); s.stuk = true; koppel(s); await syncNow(); dispatch('haalfilms'); assert.match(start(), /Je films zijn er nog niet/); await syncNow();
  } finally { lijn(true) }
  s.stuk = false; await syncNow(); assert.equal(store.nogOphalen(), ''); assert.equal(store.films.all().length, 1);
});

test('je films kwamen binnen, maar je kijkbeurten nog niet: niet "Welkom", en geen download die compleet heet', async () => {
  stop(); await store.wisselNaar('acc-half'); const s = await server('acc-half'), haal = s.haal; let stuk = true;
  s.haal = async (tabel, ...r) => { if (stuk && tabel === 'kijkbeurten') throw new TypeError('Load failed'); return haal(tabel, ...r) };
  koppel(s); await syncNow(); assert.equal(store.films.all().length, 1); assert.equal(store.nogOphalen(), 'mislukt'); assert.match(start(), /Je films zijn er nog niet/);
  stuk = false; await syncNow(); assert.equal(store.nogOphalen(), ''); assert.equal(store.films.get('m550').logs.length, 1);
});

test('een nieuw account zonder films: na de eerste ronde gewoon Welkom, ook als er niets binnenkwam', async () => {
  stop(); await store.wisselNaar('acc-leeg'); const s = await server('acc-leeg', { films: false });
  assert.match(start(), /komen eraan/); events.length = 0; koppel(s); await syncNow(); assert.ok(events.includes('sync')); assert.match(start(), /Welkom bij/);
  s.stuk = true; koppel(s); await syncNow(); assert.match(start(), /Welkom bij/, 'de volgende keer zonder internet ook');
});

test('na Alles wissen is er niets meer om op te halen, ook zonder internet', async () => {
  stop(); await store.wisselNaar('acc-1'); const s = await server('acc-1'); koppel(s); await syncNow(); assert.equal(store.films.all().length, 1);
  await store.leegAccount('2026-12-23T12:00:00Z'); s.stuk = true; koppel(s); await syncNow(); assert.equal(store.nogOphalen(), ''); assert.match(start(), /Welkom bij/);
});

test('iOS gooide de opslag weg: je films moeten opnieuw komen; en wie de app al had voor deze versie hoort hier niets van', async () => {
  vergeetCursors(); assert.notEqual(store.nogOphalen(), '');
  mem.set('kb-sync-acc-1', JSON.stringify({ films: { at: '2026-12-01T00:00:00Z', id: 'x' }, kijkbeurten: { at: '2026-12-01T00:00:00Z', id: 'y' } })); assert.equal(store.nogOphalen(), ''); stop();
});
