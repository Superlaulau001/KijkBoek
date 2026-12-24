// De bioscooplijst en de kaartjesknop (features/film/kaartjes.js): alleen een knop als de film nu draait, in een regio met een site; link naar Filmladder.
// De lijst zelf werkt ook zonder de vlag van de knop: de winnaar van de filmquiz kiest er een film uit. Nagebootste TMDB, geen netwerk.
import { mem } from './hulp/browser.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { flags } from '../src/flags.js';
flags.accounts = flags.tmdbServer = true; mem.set('kb-account', JSON.stringify({ id: 'acc-1' }));
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok' } } }) } });
const { slug, kaartjesVoor, kaartjesLink, inBioscoop, haalBioscoop, laadBioscoop } = await import('../src/features/film/kaartjes.js');
const { META } = await import('../src/core/tmdb/meta.js'), { setSetting } = await import('../src/core/settings.js'), { appDay } = await import('../src/core/tijd.js');

const KEY = 'kb-t-bioscoop', film = (id, extra = {}) => ({ id, title: 'Film ' + id, release_date: '2027-01-02', poster_path: `/p${id}.jpg`, ...extra });
let vragen = [], paginas = [], stuk = new Set();
globalThis.fetch = async (url, opt) => new Response(JSON.stringify({ antwoorden: JSON.parse(opt.body).verzoeken.map(({ pad, params }) => {
  const nr = +params.page; vragen.push([pad, params.region, nr]);
  return stuk.has(nr) ? { status: 500, fout: 'stuk' } : { status: 200, at: Date.now(), data: { page: nr, total_pages: paginas.length, results: paginas[nr - 1] } };
}) }), { status: 200 });
// Elke test een andere dag: dan is het korte geheugen van client.js (een kwartier) ook leeg.
let klok = Date.parse('2027-01-14T12:00:00Z');
beforeEach(t => { t.mock.timers.enable({ apis: ['Date'], now: klok += 864e5 }); mem.delete(KEY); vragen = []; stuk = new Set(); Object.assign(flags, { kaartjes: false, regioUS: false }); setSetting('regio', 'NL') });

test('slug zoals Filmladder: kleine letters, streepjes, geen accenten', () => {
  assert.equal(slug('Dune: Part Three'), 'dune-part-three');
  assert.equal(slug('The Lord of the Rings: The War of the Rohirrim'), 'the-lord-of-the-rings-the-war-of-the-rohirrim');
  assert.equal(slug('Amélie'), 'amelie');
  assert.equal(slug('  Fast & Furious  '), 'fast-and-furious');
});

const lijst = { r: 'NL', ids: [1, 2] };
test('alleen een link als de film in de lijst van nu staat, voor dezelfde regio', () => {
  assert.equal(kaartjesVoor({ id: 1, t: 'Dune: Part Three', y: '2026' }, lijst, 'NL'), 'https://www.filmladder.nl/film/dune-part-three-2026');
  assert.equal(kaartjesVoor({ id: 3, t: 'Iets', y: '2026' }, lijst, 'NL'), null);      // draait niet
  assert.equal(kaartjesVoor({ id: 1, t: 'Dune', y: '2026' }, lijst, 'US'), null);      // geen site voor de VS
  assert.equal(kaartjesVoor({ id: 1, t: 'Dune', y: '2026' }, { r: 'US', ids: [1] }, 'NL'), null);   // lijst van andere regio
  assert.equal(kaartjesVoor({ id: 1, t: 'Dune', y: '' }, lijst, 'NL'), null);          // geen jaar: geen goede link
  assert.equal(kaartjesVoor({ id: 1, t: 'Dune', y: '2026' }, null, 'NL'), null);       // nog niets opgehaald
});

test('de lijst werkt zonder de vlag van de knop: van Nederland, elke film één keer, niets voor volwassenen, en maar één keer per dag', async () => {
  paginas = [[film(1), film(2)], [film(2), film(3, { adult: true }), film(4, { poster_path: null })]];
  assert.equal(inBioscoop(), null); assert.equal(laadBioscoop(), null, 'de knop staat uit: dan haalt het filmscherm niets op');
  const [a, b] = await Promise.all([haalBioscoop(), haalBioscoop()]); assert.deepEqual([a, b], [true, true]);
  assert.deepEqual(vragen, [['/movie/now_playing', 'NL', 1], ['/movie/now_playing', 'NL', 2]], 'twee keer gevraagd, één keer opgehaald');
  assert.deepEqual(inBioscoop(), [{ id: 1, t: 'Film 1', y: '2027', p: '/p1.jpg' }, { id: 2, t: 'Film 2', y: '2027', p: '/p2.jpg' }, { id: 4, t: 'Film 4', y: '2027', p: '' }]);
  assert.equal(META.get(1).p, '/p1.jpg', 'het affiche is er meteen, zonder elke film los op te halen'); assert.ok(META.get(1).at > 0);
  assert.equal(await haalBioscoop(), true); assert.equal(vragen.length, 2);
});

test('met de regio op de VS is de lijst nog steeds die van Nederland; de knop is er dan niet', async () => {
  Object.assign(flags, { kaartjes: true, regioUS: true }); setSetting('regio', 'US'); paginas = [[film(1)]]; assert.equal(laadBioscoop(), null);
  assert.equal(await haalBioscoop(), true); assert.deepEqual(vragen, [['/movie/now_playing', 'NL', 1]]); assert.equal(kaartjesLink({ id: 1, t: 'Film 1', y: '2027' }), null);
  setSetting('regio', 'NL'); assert.equal(kaartjesLink({ id: 1, t: 'Film 1', y: '2027' }), 'https://www.filmladder.nl/film/film-1-2027');
});

test('een lijst van een oudere versie heeft geen films: opnieuw ophalen. Mist er een pagina, dan de volgende keer weer', async () => {
  mem.set(KEY, JSON.stringify({ at: Date.now(), dag: appDay(), r: 'NL', ids: [9] })); assert.equal(inBioscoop(), null);
  paginas = [[film(1)], [film(2)]]; stuk.add(2); assert.equal(await haalBioscoop(), true); assert.deepEqual(inBioscoop().map(f => f.id), [1]);
  stuk.clear(); vragen = []; assert.equal(await haalBioscoop(), true); assert.ok(vragen.some(v => v[2] === 2)); assert.deepEqual(inBioscoop().map(f => f.id), [1, 2]);
});

test('lukt het niet: false, en de lijst van gisteren blijft', async t => {
  paginas = [[film(1)]]; await haalBioscoop(); t.mock.timers.setTime(klok += 864e5); stuk.add(1);
  assert.equal(await haalBioscoop(), false); assert.deepEqual(inBioscoop().map(f => f.id), [1]);
  stuk.clear(); mem.delete('kb-account'); assert.equal(await haalBioscoop(), false, 'zonder account kan er niets opgehaald worden'); mem.set('kb-account', JSON.stringify({ id: 'acc-1' }));
});
