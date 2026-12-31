// De lijst van een vriend: overal hetzelfde affiche (features/lijsten/logic.js, afficheVanAnder), en het venster dat er al iets van laat zien terwijl zijn profiel nog laadt
// (features/vrienden/lijst-logic.js). Geen netwerk: een nep-Supabase die de rijen geeft zoals lijsten_van, activiteit en groep_activiteit dat doen.
import { mem } from './hulp/browser.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));
const { flags } = await import('../src/flags.js');
Object.assign(flags, { accounts: true, vrienden: true, chat: true, groepen: true, reviews: true });
const { META } = await import('../src/core/tmdb/meta.js'), { T } = await import('../src/core/tmdb/client.js'); T.key ||= 'proef';
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const V = await import('../src/features/vrienden/echt-vormen.js'), B = await import('../src/features/vrienden/echt-bron.js');
const { naarItem, vergeetActiviteit } = await import('../src/features/vrienden/activiteit-logic.js'), P = await import('../src/features/vrienden/profielvan-logic.js');
const { lijstStand, laadLijst } = await import('../src/features/vrienden/lijst-logic.js');
const { afficheVanAnder } = await import('../src/features/lijsten/logic.js'), { kleurUitId } = await import('../src/features/lijsten/affiche-logic.js');
const { vergeetGroepen } = await import('../src/features/groepen/echt-bron.js'), demo = await import('../src/features/vrienden/demo/bron.js');

const EIGEN = 200000000001, ID = '11111111-0000-4000-8000-00000000000a', OP = '2026-12-20T10:00:00.000000+00:00', G = '22222222-0000-4000-8000-000000000001';
const items = [{ id: 9, t: 'Negen', at: 6 }, { id: EIGEN, t: 'Vakantie op de camping', at: 5 }, { id: 7, t: 'Zeven', at: 4 }, { id: 6, t: 'Zes', at: 3 }, { id: 5, t: 'Vijf', at: 2 }, { id: 4, t: 'Vier', at: 1 }];
/** De rij van een nieuwe lijst in Activiteiten: de naam, hoeveel films, en alleen de eerste vier. */
const nieuws = L => ({ soort: 'lijst', id: L.id, gebruikersnaam: 'milan', weergavenaam: 'Milan', moment: OP, film_key: null, film_id: null, custom: false, t: null, r: null, d: null, rev: null, lijst_naam: L.name, lijst_aantal: L.items.length, lijst_items: L.items.slice(0, 4) });
const lijst = (uit = {}) => ({ id: ID, name: 'Voor als het regent', items, at: 5, upd: 5, ...uit }), film = (id, r) => ({ key: 'm' + id, film_id: id, custom: id === EIGEN, t: id === EIGEN ? 'Vakantie op de camping' : null, rating: r, fav: null, watch: false, watch_at: null, kijkbeurten: [{ d: '2026-12-01', r, at: 5, rev: null, id: 'k' + id }] });
const mens = { gebruikersnaam: 'milan', weergavenaam: 'Milan' };
let lijsten, activiteit, groep, stuk, vragen;
const F = {
  vrienden: () => [{ ...mens, status: 'vrienden', sinds: '2024-03-09T00:00:00Z' }], activiteit: () => activiteit, lijsten_van: () => lijsten,
  profiel_van: () => [{ ...mens, bio: '', openbaar: true, relatie: 'vrienden', films_zichtbaar: true, kijklijst_zichtbaar: true }], films_van: a => (a.na ? [] : [film(9, 84), film(EIGEN, 100)]),
  mijn_groepen: () => [], groep_leden: () => [{ ...mens, rol: 'lid', relatie: 'vrienden', films_zichtbaar: true, goud: false }], groep_zaal: () => [], groep_activiteit: () => groep, gesprekken: () => []
};
zetClientVoorTest({
  rpc: async (naam, a = {}) => { vragen.push(naam); return stuk === naam ? { data: null, error: { code: 'P0001', message: 'stuk' } } : { data: F[naam] ? F[naam](a) : null, error: null } },
  from: () => ({ select: () => ({ maybeSingle: async () => ({ data: { gebruikersnaam: 'anna', weergavenaam: 'Anna', bio: '', openbaar: true, code: 'ABCDEFGH', reviews_gevraagd: true }, error: null }) }) })
});
const wacht = (ms = 20) => new Promise(r => setTimeout(r, ms)), d = () => ({ k: 'lijstVan', naam: 'milan', id: ID });
/** Activiteiten staat open, en je zag daar deze lijst. */
const inActiviteiten = async () => { B.vrienden(); await wacht(); B.activiteiten(); await wacht() };
beforeEach(() => { lijsten = [lijst()]; activiteit = [nieuws(lijst())]; groep = []; stuk = null; vragen = []; vergeetActiviteit(); vergeetGroepen(); P.vergeetAlles(); META.clear() });

test('een lijst heeft in Activiteiten, in een groep en in het profiel precies hetzelfde affiche', () => {
  META.set(5, { t: 'Vijf', b: '/b5', p: '/p5' }); META.set(4, { t: 'Vier', b: '/b4' });   // deze twee kent Activiteiten niet: dan tellen ze nergens mee
  for (const m of [{ b: '/b6', p: '/p6' }, { p: '/p6' }]) {
    META.set(6, { t: 'Zes', ...m }); META.set(7, { t: 'Zeven', b: '/b7' }); META.set(9, { t: 'Negen', b: '/b9' });
    const kort = afficheVanAnder(V.activiteitVan(naarItem(nieuws(lijst()))).lijst), heel = afficheVanAnder(V.lijstVorm(lijst()));
    assert.deepEqual(kort, heel); assert.deepEqual([heel.naam, heel.aantal, heel.kleur], ['Voor als het regent', 6, kleurUitId(ID)]); assert.notEqual(heel.kleur, 1);
    assert.equal(heel.beeld.breed.b, m.b || '/b7', 'van de eerste vier de film die er het langst op staat en een breed beeld heeft');
  }
  assert.deepEqual(afficheVanAnder(V.lijstVorm(lijst({ items: [] }))).beeld, {}, 'een lege lijst: alleen kleur'); assert.deepEqual(V.lijstVorm(lijst()).films, [9, 7, 6]);
});
test('de naam gaat door het woordfilter, en van een TMDB-film bewaren we geen titel uit Activiteiten', () => {
  assert.equal(afficheVanAnder(V.lijstVorm(lijst({ name: 'Fucking goed!' }))).naam, 'F•••••• goed!');
  assert.deepEqual(naarItem(nieuws(lijst())).lijstItems.map(f => [f.id, f.custom, f.titel]), [[9, false, ''], [EIGEN, true, 'Vakantie op de camping'], [7, false, ''], [6, false, '']]);
  assert.deepEqual(V.activiteitVan({ soort: 'lijst', id: ID, gebruikersnaam: 'milan', lijstNaam: 'Oud', lijstAantal: 3 }).lijst, { id: ID, naam: 'Oud', aantal: 3, films: [], items: [] }, 'van een oudere versie op het toestel: geen films, ook geen fout');
});
test('je tikt op het affiche: het staat er meteen, met de eerste films en een leeg vak voor de rest; daarna komen de films met zijn cijfers', async () => {
  await inActiviteiten(); const v = d(); laadLijst(v); const s = lijstStand(v);
  assert.deepEqual([s.stand, s.persoon.naam, s.lijst.naam, s.lijst.aantal], ['laden', 'Milan', 'Voor als het regent', 6]); assert.deepEqual(s.films.map(f => f.id ?? f.komt), [true, true, 6, 7, EIGEN, 9], 'de nieuwste staan achteraan, en de rest komt ervoor');
  await wacht(); laadLijst(v); const na = lijstStand(v);
  assert.equal(na.stand, 'ok'); assert.deepEqual(na.films.map(f => [f.id, f.r]), [[4, undefined], [5, undefined], [6, undefined], [7, undefined], [EIGEN, 100], [9, 84]], 'wat er al stond, blijft op zijn plek');
  assert.deepEqual(afficheVanAnder(na.lijst), afficheVanAnder(s.lijst), 'het affiche verspringt niet'); assert.equal(vragen.filter(x => x === 'lijsten_van').length, 1);
});
test('ook als je hem in een groep zag', async () => {
  activiteit = []; groep = [nieuws(lijst())]; await inActiviteiten(); assert.equal(lijstStand(d()).lijst, null, 'nog nergens gezien');
  B.laadGroep(G); await wacht(); assert.deepEqual([lijstStand(d()).stand, lijstStand(d()).lijst.naam], ['laden', 'Voor als het regent']);
});
test('zijn profiel is ouder dan de lijst: dan één keer opnieuw ophalen, en pas daarna zeggen dat hij weg is', async () => {
  lijsten = []; await inActiviteiten(); B.laadSamen('milan'); await wacht(); const v = d(); vragen = [];
  laadLijst(v); assert.equal(lijstStand(v).stand, 'laden'); assert.equal(lijstStand(v).lijst.naam, 'Voor als het regent'); lijsten = [lijst()]; laadLijst(v); await wacht(); laadLijst(v);
  assert.equal(lijstStand(v).stand, 'ok'); assert.equal(vragen.filter(x => x === 'lijsten_van').length, 1);
  P.vergeetAlles(); lijsten = []; const w = d(); B.laadSamen('milan'); await wacht(); vragen = []; for (let i = 0; i < 4; i++) { laadLijst(w); await wacht() }
  assert.deepEqual([lijstStand(w).stand, lijstStand(w).lijst], ['weg', null], 'hij haalde hem weg'); assert.equal(vragen.filter(x => x === 'lijsten_van').length, 1, 'niet blijven vragen');
});
test('het ophalen lukt niet: het affiche en de films die we kennen blijven staan, met een fout; opnieuw proberen helpt', async () => {
  await inActiviteiten(); stuk = 'lijsten_van'; const v = d(); laadLijst(v); await wacht(); const s = lijstStand(v);
  assert.equal(s.stand, 'fout'); assert.ok(s.fout); assert.deepEqual(s.films.map(f => f.id), [6, 7, EIGEN, 9], 'er komt nu niets meer bij, dus ook geen lege vakken');
  stuk = null; B.laadSamen('milan', { opnieuw: true }); await wacht(); assert.equal(lijstStand(v).stand, 'ok');
});
test('je ziet zijn lijst in de volgorde die hij koos, met zijn cijfers', async () => {
  for (const [id, y, titel] of [[9, 1999, 'The Negen'], [7, 2020, 'Zeven'], [6, 2001, 'Aap'], [5, 2010, 'Vijf']]) META.set(id, { t: titel, y });   // van 4 weten we niets
  const ziet = async volg => { P.vergeetAlles(); lijsten = [lijst({ volg })]; B.laadSamen('milan'); await wacht(); return lijstStand(d()).films.map(f => f.id) };
  await inActiviteiten();
  assert.deepEqual(await ziet(null), [4, 5, 6, 7, EIGEN, 9], 'koos hij niets: zoals hij ze toevoegde'); assert.deepEqual(await ziet(undefined), [4, 5, 6, 7, EIGEN, 9], 'een server die het nog niet zegt');
  assert.deepEqual(await ziet('laatst'), [9, EIGEN, 7, 6, 5, 4]); assert.deepEqual(await ziet('eigen'), [9, EIGEN, 7, 6, 5, 4], 'versleept: dan staat de rij zelf goed');
  assert.deepEqual((await ziet('cijfer')).slice(0, 2), [EIGEN, 9], 'zijn cijfers, niet die van jou');
  assert.deepEqual((await ziet('jaar')).slice(0, 4), [7, 5, 6, 9]); assert.deepEqual((await ziet('titel')).slice(0, 5), [6, 9, EIGEN, 5, 7], 'zonder lidwoord vooraan');
  assert.deepEqual(await ziet('iets-nieuws'), [4, 5, 6, 7, EIGEN, 9], 'van een nieuwere app');
});
test('zijn lijsten: de nieuwste vooraan, net als die van jou', async () => {
  lijsten = [lijst({ id: 'a', at: 1 }), lijst({ id: 'b', at: 9 }), lijst({ id: 'c', at: 4 }), lijst({ id: 'z', at: null })]; await inActiviteiten(); B.laadSamen('milan'); await wacht();
  assert.deepEqual(B.samen('milan').lijsten.map(l => l.id), ['b', 'c', 'a', 'z']);
});
test('het voorbeeld geeft dezelfde vorm', () => {
  demo.vergeet(); const a = demo.activiteiten().items.find(x => x.lijst), l = demo.samen(a.wie.id).lijsten[0];
  assert.deepEqual(l, a.lijst); assert.deepEqual(Object.keys(l), Object.keys(V.lijstVorm(lijst()))); assert.equal(l.items.length, l.aantal); assert.equal(l.films.length, 4);
});
