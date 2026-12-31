// 'Raad een film aan' met 'Alleen op mijn diensten' aan (features/zoeken/logic.js). Vindt de app daar niets, dan krijg je toch een film, met erbij waarom: anders ging het
// venster met de knop om het filter uit te zetten nooit meer open (keuring 29 december 2026, nummer 38). Met een nagemaakte server.
import './hulp/zonder-toeval.js';
import { mem } from './hulp/browser.js';
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {} });
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, tmdbServer: true }); mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js'); zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok' } } }) } });
let opDienst = [], alles = [1, 2, 3], stuk = false; const gevraagd = [];
globalThis.fetch = async (url, opt) => new Response(JSON.stringify({ antwoorden: JSON.parse(opt.body).verzoeken.map(v => {
  if (v.pad !== '/discover/movie') return { status: 404, fout: 'niet-gevonden' }; const mijn = !!v.params.with_watch_providers; gevraagd.push(mijn ? 'mijn' : 'alle'); if (stuk) return { status: 503, fout: 'tmdb' };
  return { status: 200, at: Date.now(), data: { page: 1, total_pages: 1, results: (mijn ? opDienst : alles).map(id => ({ id, title: 'Film ' + id, vote_average: 8, vote_count: 900, poster_path: '/p.jpg' })) } };
}) }), { status: 200 });
const { store } = await import('../src/core/store/index.js'), { S } = await import('../src/core/shell.js'), { setServ } = await import('../src/core/diensten.js');
const L = { ...await import('../src/features/zoeken/logic.js'), ...await import('../src/features/zoeken/open.js') }, { addTexts } = await import('../src/core/i18n/index.js'); addTexts('nl', (await import('../src/features/zoeken/nl.json', { with: { type: 'json' } })).default, 'zoeken');
let dienst = 100;   // elke test een andere dienst: het antwoord van TMDB blijft een kwartier in het geheugen
before(() => store.init()); beforeEach(async () => { await store.wisAlles(); setServ([++dienst]); S.sugMine = true; opDienst = []; alles = [1, 2, 3]; stuk = false; gevraagd.length = 0 });

test('niets op je diensten: je krijgt een andere goede film, met erbij waarom. Het filter blijft aan staan en je kunt het uitzetten', async () => {
  const r = await L.suggestFilm(); assert.ok([1, 2, 3].includes(r.id), JSON.stringify(r)); assert.equal(S.sugMine, true);
  const kop = L.aanraderKop({ f: { id: r.id } }); assert.match(kop, /Op je diensten vonden we niets\./); assert.match(kop, /aria-pressed="true" data-act="sugmine"/);
  assert.doesNotMatch(L.aanraderKop({ f: { id: 77 } }), /vonden we niets/, 'een aanrader die er al eerder stond'); L.toggleSugMine(); assert.equal(S.sugMine, false);
  const w = await L.suggestFilm(), uit = L.aanraderKop({ f: { id: w.id } }); assert.doesNotMatch(uit, /vonden we niets/); assert.match(uit, /aria-pressed="false" data-act="sugmine"/);
});
test('staat er wel iets op je diensten, dan komt het daarvandaan, zonder uitleg', async () => {
  opDienst = [9]; assert.deepEqual(await L.suggestFilm(), { id: 9 }); assert.doesNotMatch(L.aanraderKop({ f: { id: 9 } }), /vonden we niets/); assert.ok(!gevraagd.includes('alle'));
});
test('past er precies één film, dan zegt Andere film dat, en niet dat er niets is', async () => {
  opDienst = [8]; assert.deepEqual(await L.suggestFilm(), { id: 8 }); assert.deepEqual(await L.suggestFilm(), { fout: 'enige' }, 'dus ook geen film van buiten je diensten');
  opDienst = []; setServ([++dienst]); await store.films.putMany([1, 2].map(id => ({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: 80, watch: false, logs: [{ d: '2026-12-01', r: 80, rev: '', at: 1 }] })));
  assert.deepEqual(await L.suggestFilm(), { id: 3 }); assert.deepEqual(await L.suggestFilm(), { fout: 'enige' }); assert.match(L.aanraderKop({ f: { id: 3 } }), /vonden we niets/, 'die film staat er nog, met waarom');
});
test('vroeg je er nog een, maar ging je intussen ergens anders heen, dan blijft de uitleg staan bij de film die je al zag', async () => {
  const vraag = async dienstFilms => { opDienst = dienstFilms; setServ([++dienst]); return (await L.suggestFilm()).id }, uitleg = id => /vonden we niets/.test(L.aanraderKop({ f: { id } }));
  const a = await vraag([]), b = await vraag([]); assert.notEqual(a, b); assert.deepEqual([uitleg(a), uitleg(b)], [true, true], 'twee keer niets op je diensten');
  assert.equal(await vraag([9]), 9); assert.deepEqual([uitleg(a), uitleg(b), uitleg(9)], [true, true, false]);
  assert.equal(await vraag([a]), a); assert.deepEqual([uitleg(a), uitleg(b)], [false, true], 'nu komt hij wel van je diensten');
});
test('is er helemaal niets, of doet de server het niet, dan zegt de app dat', async () => {
  await store.films.putMany([1, 2, 3].map(id => ({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: 80, watch: false, logs: [{ d: '2026-12-01', r: 80, rev: '', at: 1 }] })));
  assert.deepEqual(await L.suggestFilm(), { fout: 'niets' }, 'je zag alles al'); stuk = true; setServ([++dienst]); assert.deepEqual(await L.suggestFilm(), { fout: 'mislukt' });
});
