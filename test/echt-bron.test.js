// De echte bron van Vrienden (features/vrienden/echt-bron.js en echt-vormen.js): rijen zoals de serverfuncties ze geven worden
// dezelfde vormen als het voorbeeld (docs/ontwerp/stappen/vrienden-vormen.md). Geen netwerk: een nep-Supabase.
import { leegToestel } from './hulp/toestel.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));
const { flags } = await import('../src/flags.js');
Object.assign(flags, { accounts: true, vrienden: true, chat: true, reviews: true, groepen: false });
const { addTexts } = await import('../src/core/i18n/index.js');
const json = async f => (await import(f, { with: { type: 'json' } })).default;
addTexts('nl', await json('../src/features/chat/nl.json'), 'chat'); addTexts('nl', await json('../src/features/vrienden/nl.json'), 'vrienden');
const { META } = await import('../src/core/tmdb/meta.js');
META.set(1, { t: 'Paddington 2' }); META.set(2, { t: 'Flow' }); META.set(3, { t: 'Coco' });
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const V = await import('../src/features/vrienden/echt-vormen.js');
const B = await import('../src/features/vrienden/echt-bron.js');
const { bron } = await import('../src/features/vrienden/bron.js');
const { samenVan } = await import('../src/features/vrienden/samen-logic.js');

const G = '11111111-0000-4000-8000-000000000001', MOMENT = '2026-12-20T10:00:00.000000+00:00', MS = Date.parse(MOMENT);
const profiel = { gebruikersnaam: 'anna', weergavenaam: 'Anna', bio: '', openbaar: true, code: 'ABCDEFGH', reviews_gevraagd: true };
const mens = (n, status, sinds = null) => ({ gebruikersnaam: n, weergavenaam: n[0].toUpperCase() + n.slice(1), status, sinds });
const bericht = (volgnr, van_mij, uit = {}) => ({ id: 'b' + volgnr, volgnr, van_mij, gebruikersnaam: van_mij ? 'anna' : 'milan', weergavenaam: van_mij ? 'Anna' : 'Milan', tekst: 'bericht ' + volgnr, film_id: null,
  created_at: new Date(MS + volgnr * 60e3).toISOString(), verwijderd: false, verborgen: false, ...uit });
const gesprekRij = { id: G, soort: 'twee', gebruikersnaam: 'milan', weergavenaam: 'Milan', kan_sturen: true, ongelezen: 2, gelezen_tot: 1, ander_gelezen_tot: 1, laatste_volgnr: 3, laatste_van_mij: false,
  laatste_tekst: null, laatste_film_id: 1, laatste_verwijderd: false, laatste_verborgen: false, laatste_moment: MOMENT };
const film = (id, uit = {}) => ({ key: 'm' + id, film_id: id, custom: false, t: null, rating: 80, fav: null, watch: false, watch_at: null, kijkbeurten: [{ d: '2026-12-01', r: 80, at: 5, rev: null, id: 'k' + id }], ...uit });
const act = (i, uit) => ({ soort: 'kijkbeurt', id: 'a' + i, gebruikersnaam: 'milan', weergavenaam: 'Milan', moment: MOMENT, film_key: 'm1', film_id: 1, custom: false, t: null, r: 88, d: '2026-12-20', rev: null, lijst_naam: null, lijst_aantal: null, lijst_items: null, ...uit });

const antwoord = {
  vrienden: () => [mens('milan', 'vrienden', '2024-03-09T00:00:00Z'), mens('bo', 'vrienden', '2025-01-01T00:00:00Z'), mens('isa', 'binnen'), mens('omar', 'verstuurd')],
  activiteit: () => [act(0, { soort: 'festival', film_id: null, r: null }), act(1, { rev: 'Mooi hoor' }),   // de eerste: van een nieuwere versie van de app
     act(2, { soort: 'kijklijst', film_id: 2, film_key: 'm2', r: null, d: null }),
    act(3, { soort: 'lijst', film_id: null, film_key: null, r: null, lijst_naam: 'Zondag', lijst_aantal: 5, lijst_items: [{ id: 1 }, { id: 2 }] }), act(4, { film_id: 200000000001, custom: true, t: 'Zijn film' })],
  gesprekken: () => [gesprekRij, { ...gesprekRij, id: 'g2', gebruikersnaam: null, weergavenaam: null, kan_sturen: false, ongelezen: 0, laatste_film_id: null, laatste_tekst: null, laatste_verwijderd: true }],
  berichten: a => (a.na_volgnr == null ? [bericht(1, true), bericht(2, false), bericht(3, false, { tekst: null, film_id: 1 })] : []),
  open_gesprek: a => (a.naam === 'milan' ? G : { fout: 'geen-vriend' }), stuur: () => [{ volgnr: 4, created_at: new Date(MS + 9e5).toISOString() }], gelezen: () => true,
  profiel_van: a => (a.naam === 'niemand' ? [] : [{ gebruikersnaam: a.naam, weergavenaam: a.naam === 'wout' ? 'Wout' : 'Milan', bio: 'Hoi', openbaar: a.naam !== 'wout', relatie: a.naam === 'milan' ? 'vrienden' : 'geen', films_zichtbaar: a.naam !== 'wout', kijklijst_zichtbaar: a.naam === 'milan' }]),
  films_van: a => (a.na ? [] : [film(1, { rating: 90, kijkbeurten: [{ d: '2026-12-02', r: 90, at: 5, rev: 'Top', id: 'k1' }] }), film(2, { rating: null, watch: true, watch_at: 4, kijkbeurten: [] }), film(200000000001, { key: 'c1', custom: true, t: 'Zijn film', rating: 100 })]),
  lijsten_van: () => [{ id: 'l1', name: 'Zondag', items: [{ id: 1, at: 1 }, { id: 200000000001, at: 1, t: 'Zijn film' }], at: 1, upd: 1 }],
  reviews_van_film: a => (a.vrienden ? [{ id: 'r1', gebruikersnaam: 'milan', weergavenaam: 'Milan', r: 88, rev: 'Mooi hoor', d: '2026-12-20', created_at: MOMENT }] : []),
  accepteer_vriend: () => null, verwijder_vriend: () => true, blokkeer: () => null, zoek_profiel: () => [mens('milan'), mens('mira')].map(({ gebruikersnaam, weergavenaam }) => ({ gebruikersnaam, weergavenaam }))
};
const vragen = [];
zetClientVoorTest({
  rpc: async (naam, a = {}) => { vragen.push(naam); const r = antwoord[naam] ? antwoord[naam](a) : null; return r?.fout ? { data: null, error: { code: 'P0001', message: r.fout } } : { data: r, error: null } },
  from: () => ({ select: () => ({ maybeSingle: async () => ({ data: profiel, error: null }) }) })
});
const wacht = (ms = 15) => new Promise(r => setTimeout(r, ms));

test('de bron is de echte zodra vrienden aan staat en je bent ingelogd', () => {
  assert.equal(bron(), B); assert.equal(bron().voorbeeld, false);
  flags.vrienden = false; assert.equal(bron().voorbeeld, true, 'vlag uit: het voorbeeld'); flags.vrienden = true;
  assert.deepEqual(B.kan(), { chat: true, groepen: false });
});

test('vrienden en verzoeken: op naam, met de gebruikersnaam als id', async () => {
  let n = 0; B.opWijziging(() => n++);
  assert.equal(B.vrienden().stand, 'laden'); await wacht(); assert.ok(n > 0, 'iets binnen: opnieuw tekenen');
  assert.deepEqual(B.vrienden().lijst.map(p => p.id), ['bo', 'milan']);
  assert.deepEqual(B.vrienden().lijst[1], { id: 'milan', naam: 'Milan', gebruikersnaam: 'milan', vriend: true, prive: false, status: 'vrienden' });
  assert.deepEqual(B.verzoeken().map(p => p.id), ['isa']); assert.deepEqual(B.verstuurd().map(p => p.id), ['omar']);
  assert.equal(B.ben('anna'), true); assert.equal(B.ben('milan'), false);
});

test('activiteit: soorten, citaat, lijst met de eerste films, en een eigen film van een ander', async () => {
  B.activiteiten(); await wacht();
  const [zag, wil, lijst, eigen] = B.activiteiten().items;
  assert.equal(zag.soort, 'gezien'); assert.equal(zag.titel, 'Paddington 2'); assert.equal(zag.citaat, 'Mooi hoor'); assert.equal(zag.moment, MS); assert.equal(zag.wie.naam, 'Milan'); assert.equal(zag.r, 88);
  assert.equal(wil.soort, 'wilZien'); assert.equal(wil.titel, 'Flow');
  assert.deepEqual(lijst.lijst, { id: 'a3', naam: 'Zondag', aantal: 5, films: [1, 2], items: [{ id: 1, custom: false, titel: '' }, { id: 2, custom: false, titel: '' }] });
  assert.equal(eigen.custom, true); assert.equal(eigen.titel, 'Zijn film');
});

test('gesprekken: film alleen als het laatste bericht er een is; naam null = verwijderd account', async () => {
  B.gesprekken(); await wacht();
  const [m, weg] = B.gesprekken().lijst;
  assert.equal(m.met.id, 'milan'); assert.equal(m.ongelezen, 2); assert.deepEqual(m.film, { id: 1, titel: 'Paddington 2' }); assert.equal(m.soort, 'twee'); assert.equal(m.groep, null);
  assert.equal(weg.met.id, V.WEG); assert.equal(weg.met.naam, 'Verwijderd account'); assert.equal(weg.film, null); assert.equal(weg.laatste.verwijderd, true);
});

test('een gesprek: van wie, gelezen tot in tijd, en geen films ophalen voor het cijfer', async () => {
  B.laadGesprek(G); await wacht();
  const g = B.gesprek(G);
  assert.equal(g.stand, 'ok'); assert.equal(g.kanSturen, true); assert.equal(g.info.met.naam, 'Milan');
  assert.equal(g.berichten[0].van.jij, true); assert.equal(g.berichten[1].van.id, 'milan'); assert.equal(g.berichten[0].status, 'ok');
  assert.equal(g.gelezenTot, g.berichten[0].moment, 'volgnummer 1 → de tijd van bericht 1');
  assert.equal(g.berichten[2].titel, 'Paddington 2'); assert.equal(g.berichten[2].kijk, null); assert.ok(!vragen.includes('films_van'));
  assert.deepEqual(await B.openMet('milan'), { ok: true, id: G }); assert.equal((await B.openMet('bo')).fout, 'geen-vriend');
  const s = B.stuur(G, { filmId: 2 }); assert.equal(B.gesprek(G).berichten.at(-1).status, 'bezig'); await s; assert.equal(B.gesprek(G).berichten.at(-1).status, 'ok');
  assert.equal((await B.stuur(G, { tekst: '  ' })).fout, 'leeg');
});

test('samen: films, kijklijst, lijsten en reviews; daarna ook het cijfer bij een film in het gesprek', async () => {
  assert.equal(B.samen('milan').stand, 'laden'); B.laadSamen('milan'); await wacht(30);
  const s = B.samen('milan');
  assert.equal(s.stand, 'ok'); assert.equal(s.bio, 'Hoi'); assert.equal(s.sinds, Date.parse('2024-03-09T00:00:00Z'));
  assert.deepEqual(s.ander.map(f => [f.id, f.r, f.custom, f.citaat]), [[1, 90, false, 'Top'], [200000000001, 100, true, '']]);
  assert.deepEqual(s.kijklijst, [2]);
  assert.deepEqual(s.lijsten[0].films, [1], 'alleen films met een poster'); assert.equal(s.lijsten[0].aantal, 2); assert.equal(s.lijsten[0].items[1].titel, 'Zijn film');
  assert.equal(s.reviews[0].kb, 'k1'); assert.equal(s.reviews[0].filmId, 1);
  assert.deepEqual(samenVan([], s.ander).raadt, [{ id: 1, r: 90 }], 'een zelf toegevoegde film kan niemand aanraden');
  assert.deepEqual(B.gesprek(G).berichten[2].kijk, { r: 90, citaat: 'Top' }); assert.equal(B.laatsteFilm('milan').filmId, 1);
});

test('samen met wie geen vriend is, wie privé is en wie niet bestaat', async () => {
  for (const n of ['vera', 'wout', 'niemand']) B.laadSamen(n); await wacht(30);
  const v = B.samen('vera'); assert.equal(v.stand, 'ok'); assert.equal(v.persoon.vriend, false); assert.equal(v.kijklijst, null, 'zijn kijklijst is niet zichtbaar'); assert.equal(v.sinds, null);
  const w = B.samen('wout'); assert.equal(w.stand, 'prive'); assert.equal(w.persoon.prive, true); assert.equal(w.persoon.naam, 'Wout');
  assert.equal(B.samen('niemand').stand, 'weg');
});

test('wat vrienden van een film vonden: alleen met openbare reviews aan', async () => {
  assert.deepEqual(B.overFilm(1), []); await wacht();
  assert.equal(B.overFilm(1)[0].wie.id, 'milan'); assert.equal(B.overFilm(1)[0].citaat, 'Mooi hoor');
  flags.reviews = false; assert.deepEqual(B.overFilm(1), []); flags.reviews = true;
});

test('zoeken vanaf drie letters, zonder je vrienden erbij', async () => {
  B.zoekMensen('mi'); assert.equal(B.anderen().stand, 'leeg');
  B.zoekMensen('@mil'); assert.equal(B.anderen().stand, 'bezig'); await wacht(340);
  assert.deepEqual(B.anderen().lijst.map(p => p.id), ['mira']);
});

test('accepteren, blokkeren: relatie bijgewerkt en activiteit weg', async () => {
  assert.equal((await B.accepteer('isa')).ok, true); assert.equal(B.persoon('isa').vriend, true); assert.deepEqual(B.verzoeken(), []);
  assert.equal((await B.blokkeer('milan')).ok, true); assert.equal(B.persoon('milan').vriend, false);
  assert.ok(!B.vrienden().lijst.some(p => p.id === 'milan'));
});

// ---------- de grote controle van december 2026 ----------
const keer = n => vragen.filter(v => v === n).length;
test('gaat er één scherm mis bij het bijwerken, dan horen de andere het gewoon', async t => {
  t.mock.method(console, 'error', () => {}); let n = 0; const stuk = () => { if (n >= 0) throw new Error('scherm stuk') };
  B.opWijziging(stuk); B.opWijziging(() => { n++ }); n = 0; B.chatsOpnieuw(); await wacht(); assert.ok(n > 0); n = -1e9;
});

test('een gesprek openen terwijl de lijst er niet is (storing): geen kapot scherm, en opnieuw proberen helpt', async () => {
  const C = await import('../src/features/chat/logic.js'), was = antwoord.gesprekken; antwoord.gesprekken = () => ({ fout: 'stuk' }); C.vergeetChat(); leegToestel();
  B.laadGesprek(G); assert.equal(B.gesprek(G).stand, 'laden'); await wacht(); const s = B.gesprek(G); assert.deepEqual([s.stand, s.info, s.berichten], ['fout', null, []]); assert.ok(s.fout);
  antwoord.gesprekken = was; B.laadGesprek(G, true); assert.equal(B.gesprek(G).stand, 'laden', 'je ziet dat hij bezig is'); await wacht(); assert.equal(B.gesprek(G).stand, 'ok'); assert.equal(B.gesprek(G).info.met.naam, 'Milan');
  await B.laadGesprek('bestaat-niet-meer'); assert.equal(B.gesprek('bestaat-niet-meer').stand, 'weg', 'niet in de lijst en met niemand');
});

test('een verzoek sturen: niets van die persoon of je gesprekken opnieuw; zijn jullie meteen vrienden, dan wel', async () => {
  const echt = antwoord.vraag_vriend; antwoord.vraag_vriend = a => [{ ...mens(a.naam, a.naam === 'isa' ? 'vrienden' : 'verstuurd') }];
  B.laadSamen('vera'); await wacht(30); vragen.length = 0;
  assert.equal((await B.vraag('vera')).persoon.status, 'verstuurd'); await wacht(); assert.equal(keer('gesprekken'), 0); assert.equal(B.samen('vera').stand, 'ok', 'zijn profiel blijft staan');
  await B.vraag('isa'); await wacht(); assert.equal(keer('gesprekken'), 1, 'nu mag je sturen'); antwoord.vraag_vriend = echt;
});

test('een verzoek dat de ander intussen introk: de lijst opnieuw, zodat de knop verdwijnt', async () => {
  const was = [antwoord.accepteer_vriend, antwoord.vrienden]; antwoord.accepteer_vriend = () => ({ fout: 'geen-verzoek' }); antwoord.vrienden = () => [mens('bo', 'vrienden')];
  vragen.length = 0; assert.equal((await B.accepteer('omar')).fout, 'geen-verzoek'); await wacht(); assert.equal(keer('vrienden'), 1); assert.deepEqual(B.verstuurd(), []);
  [antwoord.accepteer_vriend, antwoord.vrienden] = was;
});

// Accepteren en Weigeren bleven op zijn profiel staan: dat was van ervoor (keuring 29 december 2026, nummer 49)
test('introk hij zijn verzoek terwijl je zijn profiel open hebt: daar gaan de knoppen ook weg', async () => {
  const was = [antwoord.profiel_van, antwoord.accepteer_vriend, antwoord.vrienden]; antwoord.profiel_van = a => was[0](a).map(p => ({ ...p, relatie: a.naam === 'koen' ? 'binnen' : p.relatie }));
  antwoord.vrienden = () => [...was[2](), mens('koen', 'binnen')]; B.opnieuw(); B.laadSamen('koen'); await wacht(30); assert.equal(B.persoon('koen').status, 'binnen');
  antwoord.accepteer_vriend = () => ({ fout: 'geen-verzoek' }); antwoord.vrienden = was[2]; antwoord.profiel_van = was[0]; await wacht(5);
  await B.accepteer('koen'); await wacht(); assert.equal(B.persoon('koen').status, null); assert.equal(B.samen('koen').relatie, null); assert.equal(B.samen('koen').stand, 'ok', 'zijn films blijven gewoon staan');
  [antwoord.profiel_van, antwoord.accepteer_vriend, antwoord.vrienden] = was;
});

// 'Vrienden sinds …' en 'Dit profiel bestaat niet (meer).' stonden samen in beeld: hij blokkeerde je net, of heet nu anders
test('bestaat zijn profiel niet meer terwijl de lijst hem een vriend noemt, dan is de lijst oud', async () => {
  const was = [antwoord.profiel_van, antwoord.vrienden], { vergeetProfielVan } = await import('../src/features/vrienden/profielvan-logic.js'); B.opnieuw(); await wacht(); assert.equal(B.persoon('bo').vriend, true);
  antwoord.profiel_van = () => []; antwoord.vrienden = () => was[1]().filter(p => p.gebruikersnaam !== 'bo'); vergeetProfielVan('bo'); vragen.length = 0;
  B.laadSamen('bo'); await wacht(30); B.laadSamen('bo'); await wacht(30);   // het scherm tekent opnieuw, en vraagt er dan weer om
  assert.deepEqual([B.samen('bo').stand, B.samen('bo').sinds, B.persoon('bo').vriend, keer('vrienden')], ['weg', null, false, 1], 'en niet steeds opnieuw');
  [antwoord.profiel_van, antwoord.vrienden] = was; vergeetProfielVan('bo'); B.opnieuw(); await wacht();
});

// De rij 'Lijsten' ontbrak gewoon (nummer 50)
test('lukken alleen zijn lijsten niet: dat zien we, en opnieuw proberen helpt', async () => {
  const was = antwoord.lijsten_van, { vergeetProfielVan } = await import('../src/features/vrienden/profielvan-logic.js'); vergeetProfielVan('bo'); antwoord.lijsten_van = () => ({ fout: 'stuk' });
  B.laadSamen('bo'); await wacht(30); let s = B.samen('bo'); assert.deepEqual([s.stand, s.lijstenStand, s.lijsten.length], ['ok', 'mis', 0]);
  antwoord.lijsten_van = was; B.laadSamen('bo', { opnieuw: true }); assert.equal(B.samen('bo').lijstenStand, 'laadt', 'je ziet dat hij bezig is'); await wacht(30); s = B.samen('bo'); assert.deepEqual([s.lijstenStand, s.lijsten.length], ['', 1]);
  antwoord.lijsten_van = () => ({ fout: 'stuk' }); B.laadSamen('bo', { opnieuw: true }); await wacht(30); s = B.samen('bo'); assert.deepEqual([s.lijstenStand, s.lijsten.length], ['', 1], 'wat we al hadden, blijft staan'); antwoord.lijsten_van = was;
});

test('trek je een verzoek in dat net een vriendschap werd, dan zie je dat ook meteen', async () => {
  const was = [antwoord.verwijder_vriend, antwoord.vrienden]; antwoord.verwijder_vriend = a => (a.verwacht ? { fout: 'al-vrienden' } : true); antwoord.vrienden = () => [mens('bo', 'vrienden'), mens('omar', 'vrienden')];
  vragen.length = 0; assert.equal((await B.intrekken('omar')).fout, 'al-vrienden'); await wacht(); assert.equal(keer('vrienden'), 1); assert.equal(B.persoon('omar').vriend, true);
  assert.equal(keer('gesprekken'), 1, 'je mag hem nu schrijven'); [antwoord.verwijder_vriend, antwoord.vrienden] = was;
});

test('live: een nieuw verzoek staat er meteen, en wie ja zegt hoort meteen bij je vrienden', async () => {
  const C = await import('../src/features/chat/logic.js'), was = antwoord.vrienden, sein = () => C.opSein({ soort: 'vriend', gesprek: null, volgnr: 0 });
  B.opnieuw(); await wacht(); B.laadSamen('omar'); await wacht(30); assert.equal(B.persoon('omar').vriend, false);
  antwoord.vrienden = () => [...was(), mens('vera', 'binnen')]; vragen.length = 0; sein(); await wacht();
  assert.deepEqual(B.verzoeken().map(p => p.id).sort(), ['isa', 'vera']); assert.deepEqual(vragen, ['vrienden'], 'alleen de lijst: aan de rest veranderde niets');
  antwoord.vrienden = () => [...was().filter(p => p.gebruikersnaam !== 'omar'), mens('omar', 'vrienden')]; vragen.length = 0; sein(); await wacht();
  assert.equal(B.persoon('omar').vriend, true); assert.equal(keer('gesprekken'), 1, 'je mag hem nu schrijven'); assert.notEqual(B.samen('omar').stand, 'ok', 'wat je van hem mag zien, haalt hij opnieuw op');
  antwoord.vrienden = was; B.opnieuw(); await wacht();
});

test('live: een seintje terwijl de lijst al onderweg is of net mislukte, telt ook', async () => {
  const C = await import('../src/features/chat/logic.js'), was = antwoord.vrienden, sein = () => C.opSein({ soort: 'vriend', gesprek: null, volgnr: 0 });
  let n = 0; antwoord.vrienden = () => (++n === 1 ? was() : [...was(), mens('vera', 'binnen')]);
  B.opnieuw(); while (!n) await wacht(0); sein(); await wacht(); assert.ok(B.verzoeken().some(p => p.id === 'vera'), 'niet het antwoord van ervoor');
  antwoord.vrienden = () => ({ fout: 'stuk' }); B.opnieuw(); await wacht(); assert.ok(B.toegang().fout);
  antwoord.vrienden = was; sein(); await wacht(); assert.equal(B.toegang().fout, null);
});

test('live viel even weg: de lijst opnieuw als je kijkt, anders pas zodra je weer kijkt', async () => {
  const C = await import('../src/features/chat/logic.js'), { zetKijkt } = await import('../src/features/vrienden/kijkt.js');
  B.vrienden(); await wacht(); zetKijkt(() => false); vragen.length = 0; C.werkBij(null, true); await wacht(); assert.equal(keer('vrienden'), 0);
  zetKijkt(() => true); B.vrienden(); await wacht(); assert.equal(keer('vrienden'), 1); B.vrienden(); await wacht(); assert.equal(keer('vrienden'), 1, 'en niet nog eens');
  C.werkBij(null, true); await wacht(); assert.equal(keer('vrienden'), 2);
});

test('activiteit: alleen van wie nu je vriend is, ook als er van iemand anders nog iets in het geheugen staat', async () => {
  B.opnieuw(); await wacht(); assert.ok(B.activiteiten().items.length > 0 && B.activiteiten().items.every(a => a.wie.id === 'milan'));
  const was = antwoord.vrienden; antwoord.vrienden = () => [mens('bo', 'vrienden')]; B.weerInternet(); B.chatsOpnieuw(); await wacht();
  const L = await import('../src/features/vrienden/echt-logic.js'); L.laadOpnieuw(() => {}); await wacht();   // Milan ontvriendde jou
  assert.deepEqual(B.activiteiten().items, []); antwoord.vrienden = was; L.laadOpnieuw(() => {}); await wacht();
});

test('het internet is terug: wat niet lukte meteen opnieuw, en wat goed was niet', async () => {
  const was = antwoord.activiteit; antwoord.activiteit = () => ({ fout: 'stuk' }); B.opnieuw(); await wacht(); assert.ok(B.activiteiten().fout);
  antwoord.activiteit = was; vragen.length = 0; B.weerInternet(); await wacht(); assert.equal(B.activiteiten().fout, null); assert.equal(keer('activiteit'), 1); assert.equal(keer('vrienden'), 0);
});

test('je kijkt niet naar Vrienden: na een minuut niets ophalen; terug op de tab wel', async t => {
  const { zetKijkt } = await import('../src/features/vrienden/kijkt.js'), echt = Date.now; let extra = 0; t.mock.method(Date, 'now', () => echt() + extra);
  const teken = () => { B.vrienden(); B.activiteiten(); B.gesprekken() }; teken(); await wacht(); extra = 300_000; vragen.length = 0;
  zetKijkt(() => false); teken(); B.terug(); await wacht(); assert.deepEqual(vragen, []);
  zetKijkt(() => true); teken(); await wacht(); assert.deepEqual([...new Set(vragen)].sort(), ['activiteit', 'gesprekken', 'vrienden']);
});

test("jouw eigen id kan nooit een gebruikersnaam zijn", async () => {
  const { JIJ } = await import('../src/features/vrienden/ik.js'), { naamVormGoed } = await import('../src/core/gedeeld/naam.js');
  assert.equal(naamVormGoed(JIJ), false); assert.equal(naamVormGoed(V.WEG), false); assert.equal(naamVormGoed('jij'), true, 'iemand mag gewoon jij heten');
});
