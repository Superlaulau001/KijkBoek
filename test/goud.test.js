// De gouden stoel (features/import/goud.js): hoeveel herkende films er in je grootste import stonden. De app onthoudt dat getal, de server beslist
// (migratie 37). Nep-fetch en nep-Supabase, geen netwerk; de filmgegevens zijn verzonnen.
import './hulp/browser.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { nepServer } from './hulp/nepserver.js';
import { mem } from './hulp/browser.js';

const { flags } = await import('../src/flags.js');
Object.assign(flags, { accounts: true, tmdbServer: true, goud: true });
mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok-1' } } }) } });

let storing = false;
/** Elke titel is een eigen film bij TMDB. 'Nergens…' bestaat daar niet, en 'Kopie van X' is dezelfde film als X. */
const idVan = titel => 1000 + [...titel.replace('Kopie van ', '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9000000, 7);
globalThis.fetch = async (url, opt = {}) => {
  if (!opt.body) return new Response('nee', { status: 404 });
  if (storing) return new Response('{"fout":"druk"}', { status: 503 });
  return new Response(JSON.stringify({ antwoorden: JSON.parse(opt.body).verzoeken.map(v => {
    const q = v.params.query || '';
    return { status: 200, at: Date.now(), data: { page: 1, results: q.startsWith('Nergens') ? [] : [{ id: idVan(q), title: q, original_title: q, release_date: '1999-05-05', poster_path: '/p.jpg' }] } };
  }) }), { status: 200 });
};

const { store } = await import('../src/core/store/index.js');
await store.init(); await store.wisselNaar('acc-1');
const server = nepServer({ user_id: 'acc-1' }), eersteKeer = async () => { const stop = store.koppelSync(server); await store.syncNu(); await stop() };
await eersteKeer();   // één keer opgehaald, zoals na het inloggen; daarna alleen als een test erom vraagt
const { importeer, nieuweImport, IMPORT, collectFilms } = await import('../src/features/import/logic.js');
const { GOUD_MIN, heeftGoud, goudVooraf, onthoudImport, telHerkend } = await import('../src/features/import/goud.js');
const { ikPersoon } = await import('../src/features/vrienden/ik.js'), { goudenStoel } = await import('../src/features/groepen/zaal.js'), { mijnStoel } = await import('../src/features/quiz/zaal.js');
const { addTexts } = await import('../src/core/i18n/index.js');
for (const n of ['groepen', 'vrienden']) addTexts('nl', (await import(`../src/features/${n}/nl.json`, { with: { type: 'json' } })).default, n);
const demo = await import('../src/features/vrienden/demo/bron.js'), { zaalHtml } = await import('../src/features/groepen/zaal.js'), { zaaltje } = await import('../src/features/groepen/kaart-screen.js'), { zetNieuweGroep } = await import('../src/features/groepen/nieuw-screen.js');
Object.assign(IMPORT, { wacht: 1, pogingen: 2, deel: 20, ophalen: 2500 });   // ruim: ook als de computer het druk heeft, komt wat er moet komen op tijd

const films = (n, naam = 'Film') => Array.from({ length: n }, (_, i) => `${naam} ${i + 1}`);
const dagboek = titels => 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n' + titels.map((t, i) => `2024-01-01,${t},1999,,4,,,2024-0${i % 9 + 1}-01`).join('\n');
const kijklijst = titels => 'Date,Name,Year,Letterboxd URI\n' + titels.map(t => `2024-01-01,${t},1999,`).join('\n');
/** Blijft een import hangen, dan is dat een fout, en geen test die nooit klaar is. */
const doe = bestanden => { let t; return Promise.race([importeer(nieuweImport(collectFilms(bestanden)), () => {}), new Promise((_, mis) => { t = setTimeout(mis, 3000, new Error('de import bleef hangen')) })]).finally(() => clearTimeout(t)) };
const bewaard = () => store.prefs.get('import', null);
/** Tot ook het nasturen klaar is (het aantal gaat nog een keer, zodra de films verstuurd zijn). */
const klaar = async () => { let was; do { was = bewaard()?.op; await store.syncNu(); await new Promise(r => setTimeout(r, 5)) } while (was !== bewaard()?.op) };

beforeEach(async () => { flags.goud = true; storing = false; await store.wisAlles(); });

test('de app en de database kennen dezelfde grens (intern.goud_min in de nieuwste migratie die hem zet)', () => {
  const map = new URL('../supabase/migrations/', import.meta.url);
  const gezet = readdirSync(map).sort().map(f => readFileSync(new URL(f, map), 'utf8').match(/function intern\.goud_min\(\)[^$]*\$\$ select (\d+) \$\$/)?.[1]).filter(Boolean);
  assert.equal(GOUD_MIN, Number(gezet.at(-1)));
});

test('precies 50 herkende films in één bestand: een gouden stoel, en het aantal is onthouden', async () => {
  const r = await doe({ 'diary.csv': dagboek(films(GOUD_MIN)) });
  assert.deepEqual([r.films, r.herkend, r.goud], [50, 50, 'gelukt']); assert.equal(heeftGoud(), true);
  assert.equal(bewaard().films, 50); assert.ok(Math.abs(Date.parse(bewaard().op) - Date.now()) < 60e3);
});

test('49 is er één te weinig: geen goud, en dat getal onthouden we ook niet', async () => {
  const r = await doe({ 'diary.csv': dagboek(films(49)) });
  assert.deepEqual([r.herkend, r.goud, heeftGoud(), bewaard()], [49, 'te-weinig', false, null]);
});

test('elke film telt één keer: vaker gezien, in twee bestanden, of twee titels die bij TMDB dezelfde film zijn', async () => {
  const r = await doe({ 'diary.csv': dagboek([...films(49), 'Film 1', 'Film 2']), 'watched.csv': kijklijst(films(49)), 'ratings.csv': kijklijst(['Kopie van Film 3']) });
  assert.deepEqual([r.herkend, r.goud], [49, 'te-weinig']); assert.ok(r.logs > 49);
});

test('niet gevonden films en films op je kijklijst tellen niet mee', async () => {
  const r = await doe({ 'diary.csv': dagboek([...films(48), ...films(5, 'Nergens')]), 'watchlist.csv': kijklijst(films(30, 'Later')) });
  assert.deepEqual([r.films, r.herkend, r.own, r.watch, r.goud], [53, 48, 5, 30, 'te-weinig']);
  const w = await doe({ 'watchlist.csv': kijklijst(films(60, 'Ooit')) });
  assert.deepEqual([w.herkend, w.watch, w.goud, bewaard()], [0, 60, '', null], 'alleen een kijklijst: daar valt niets over te zeggen');
});

test('films die al in Fillem stonden tellen mee: wie eerder importeerde, leest het bestand nog een keer in', async () => {
  flags.goud = false; const bestand = { 'diary.csv': dagboek(films(60)) };
  const eerst = await doe(bestand); assert.equal(eerst.goud, ''); assert.equal(bewaard(), null, 'zonder de vlag weigert de server deze voorkeur: niet bewaren');
  flags.goud = true; assert.deepEqual([heeftGoud(), goudVooraf()], [false, 'eerder']);
  const n = store.films.all().length, r = await doe(bestand);
  assert.deepEqual([r.goud, bewaard().films, heeftGoud(), goudVooraf()], ['gelukt', 60, true, '']);
  assert.equal(store.films.all().length, n); assert.ok(store.films.all().every(d => d.logs.length === 1), 'er kwam niets dubbel in');
});

test('een kleiner bestand daarna haalt je stoel niet weg, een groter bestand hoogt het aantal op', async () => {
  await doe({ 'diary.csv': dagboek(films(60)) }); await klaar(); const eerst = bewaard();
  const klein = await doe({ 'diary.csv': dagboek(films(3)) }); assert.deepEqual([klein.herkend, klein.goud], [3, '']); assert.deepEqual(bewaard(), eerst);
  const minder = await doe({ 'diary.csv': dagboek(films(55)) }); assert.deepEqual([minder.goud, bewaard().films], ['gelukt', 60], 'het hoogste aantal blijft staan');
  assert.ok(bewaard().op > eerst.op, 'en het gaat nog eens naar de server: ging de app de vorige keer te vroeg dicht, dan komt je stoel nu alsnog');
  await doe({ 'diary.csv': dagboek(films(70)) }); assert.equal(bewaard().films, 70);
});

test('halverwege geen verbinding: nog niets onthouden, en na de pauze telt het hele bestand', async () => {
  const imp = nieuweImport(collectFilms({ 'diary.csv': dagboek(films(55, 'Pauze')) })); let n = 0;   // titels die nog niet in de cache zitten
  await assert.rejects(importeer(imp, () => { if (++n === 40) storing = true }), e => e.onderbroken);
  assert.equal(imp.klaar, 40); assert.equal(bewaard(), null);
  storing = false; const r = await importeer(imp, () => {});
  assert.deepEqual([r.herkend, r.goud, bewaard().films], [55, 'gelukt', 55]);
});

test('uitgelogd terwijl het laatste deel bewaard werd: het aantal komt nergens terecht', async () => {
  const imp = nieuweImport(collectFilms({ 'diary.csv': dagboek(films(60)) })), stop = store.subscribe(e => { if (e.type === 'films' && store.films.all().length === 60) imp.stop = true });
  assert.equal(await importeer(imp, () => {}), null); stop(); assert.equal(bewaard(), null);
});

test('lukt het onthouden niet, dan beloven we ook geen stoel', async t => {
  t.mock.method(console, 'warn', () => {}); t.mock.method(store.prefs, 'set', async () => { throw new Error('opslag vol') });
  const r = await doe({ 'diary.csv': dagboek(films(60)) }); assert.deepEqual([r.films, r.goud, heeftGoud()], [60, '', false]);
});

// Keuring 29 december 2026, nummer 118. De server haalt een stoel alleen weg als je alles wist (migratie 37), dus anderen bleven hem zien
test('haal je na het importeren films weg, dan blijft je stoel goud; pas als je alles wist is hij weg', async () => {
  await doe({ 'diary.csv': dagboek(films(60)) }); for (const d of store.films.all().slice(0, 45)) await store.films.remove(d.key);
  assert.equal(store.films.all().length, 15); assert.deepEqual([heeftGoud(), goudVooraf(), ikPersoon().goud], [true, '', true]);
  assert.match(goudenStoel() + mijnStoel(), /zst goud.*qst licht goud/s); await store.wisAlles(); assert.deepEqual([heeftGoud(), ikPersoon().goud], [false, false]);
});
test('het aantal telt alleen films die er ook staan, gezien en niet zelf toegevoegd', async () => {
  const film = (id, o = {}) => ({ key: 'm' + id, id, t: 'F' + id, custom: false, rating: null, watch: false, logs: [{ d: '2024-01-01', r: null, rev: '', at: id }], ...o });
  await store.films.putMany([...films(49).map((_, i) => film(i + 1)), film(900, { custom: true }), film(901, { logs: [], watch: true })]);
  assert.equal(telHerkend(['m1', 'm1', 'm2', 'm900', 'm901', 'm999']), 2); assert.equal(goudVooraf(), 'vooraf', 'een te weinig'); await store.films.put(film(50)); assert.equal(goudVooraf(), 'eerder');
});

test('vooraf: wat je ervoor krijgt, en pas met genoeg films ook dat je een oud bestand nog eens kunt inlezen', async () => {
  assert.equal(goudVooraf(), 'vooraf'); await doe({ 'diary.csv': dagboek(films(12)) }); assert.equal(goudVooraf(), 'vooraf', 'met 12 films helpt nog een keer inlezen niet');
  flags.goud = false; assert.equal(goudVooraf(), '');
});
test('zijn er geen groepen, dan beloven we geen stoel; het aantal blijft wel bewaard', async t => {
  const was = { ...flags }; t.after(() => Object.assign(flags, was)); Object.assign(flags, { vriendenDemo: false, vrienden: true, chat: true, groepen: false });
  assert.equal(goudVooraf(), ''); assert.equal((await doe({ 'diary.csv': dagboek(films(60)) })).goud, ''); assert.equal(heeftGoud(), true, 'gaan de groepen later aan, dan is hij er');
  flags.groepen = true; assert.equal(await onthoudImport(60), 'gelukt');
});

/** Zoveel films kan de server tellen op het moment dat het aantal binnenkomt, elke keer dat dat gebeurt (de trigger van migratie 37 kijkt alleen dan). */
function geteld(vooraf = () => {}) {
  const uit = [], daar = () => { const f = new Set([...server.tabellen.films.values()].map(r => r.key)); return new Set([...server.tabellen.kijkbeurten.values()].map(k => k.film_key).filter(k => f.has(k))).size };
  server.voorStuur(async (tabel, rijen) => { await vooraf(tabel); if (rijen.some(r => r.name === 'import')) uit.push(daar()) }); return uit;
}

const opServer = () => [...server.tabellen.voorkeuren.values()].find(r => r.name === 'import')?.value;

test('het aantal komt na de films bij de server: die telt ze alleen op dat moment', async () => {
  await server.wisAlles(); const stop = store.koppelSync(server), uit = geteld(); await doe({ 'diary.csv': dagboek(films(60)) }); await klaar();
  assert.equal(uit.at(-1), 60); assert.equal(opServer().films, 60); assert.equal(store.status().nietVerstuurd, 0); await stop();
});

test('liep er net een sync toen de import klaar was, dan kwam het aantal vóór de films: daarna gaat het nog een keer', async t => {
  await server.wisAlles(); const stop = store.koppelSync(server); await store.syncNu();
  let los, bezig; const vast = new Promise(r => { los = r }), begonnen = new Promise(r => { bezig = r }), uit = geteld(tabel => { if (tabel === 'films') { bezig(); return vast } }); t.after(() => los());
  await store.films.put({ key: 'm7', id: 7, t: 'Los', custom: false, rating: 80, watch: false, logs: [{ d: '2024-01-01', r: 80, rev: '', at: 7 }] });
  store.syncNu(); await begonnen;   // deze ronde stuurt alleen die ene film, en is voorbij de films als de import klaar is
  await doe({ 'diary.csv': dagboek(films(60)) }); los(); await klaar();
  assert.ok(uit[0] < GOUD_MIN, 'eerst te vroeg'); assert.equal(uit.at(-1), 61, 'en daarna goed'); await stop();
});

/** Hetzelfde bestand, op een ander toestel geïmporteerd: de films, de kijkbeurten en het aantal staan ineens op de server. */
async function andersWaar(titels) {
  const nieuw = o => ({ id: crypto.randomUUID(), created_at: server.nu(), deleted_at: null, ...o }), lijst = collectFilms({ 'diary.csv': dagboek(titels) }), key = x => 'm' + idVan(x.name);
  await server.stuur('films', lijst.map(x => nieuw({ key: key(x), film_id: idVan(x.name), title: null, custom: false, rating: 80, watch: false })));
  await server.stuur('kijkbeurten', lijst.map(x => nieuw({ film_key: key(x), date: x.logs[0].d, rating: 80, review: '', at: x.logs[0].at })));
  await server.stuur('voorkeuren', [nieuw({ name: 'import', value: { films: titels.length, op: server.nu() } })]);
}

test('je telefoon importeerde net 214 films en je laptop weet dat nog niet: een kleiner bestand haalt je stoel niet weg, en er komt niets dubbel in', async () => {
  await server.wisAlles(); const stop = store.koppelSync(server); await store.syncNu(); await andersWaar(films(214)); assert.equal(store.films.all().length, 0);
  const r = await doe({ 'diary.csv': dagboek(films(30)) }); assert.deepEqual([r.goud, heeftGoud()], ['', true], 'niet: te weinig voor een gouden stoel'); await klaar();
  assert.equal(opServer().films, 214); assert.equal(server.tabellen.kijkbeurten.size, 214); assert.ok(store.films.all().every(d => d.logs.length === 1)); await stop();
});

test('een trage server houdt de import niet tegen, en ook dan blijft de stoel van je telefoon staan', async t => {
  await server.wisAlles(); const stop = store.koppelSync(server); await store.syncNu(); await andersWaar(films(214));
  const { stand, overzicht } = server; let los; const vast = new Promise(r => { los = r }), weer = () => { Object.assign(server, { stand, overzicht }); los() };
  server.stand = async () => { await vast; return stand() }; server.overzicht = async () => { await vast; return overzicht() }; t.after(weer);
  IMPORT.ophalen = 40; const r = await doe({ 'diary.csv': dagboek(films(30, 'Laptop')) }); IMPORT.ophalen = 2500; assert.deepEqual([r.herkend, store.films.all().length], [30, 30], 'van je telefoon is er nog niets binnen');
  weer(); await klaar(); assert.deepEqual([opServer().films, heeftGoud(), store.films.all().length], [214, true, 244]); await stop();
});

test('uitgelogd terwijl het aantal nog verstuurd wordt: de volgende op dit toestel krijgt het niet', async t => {
  await server.wisAlles(); const wakker = setInterval(() => {}, 1000), stop = store.koppelSync(server); await store.syncNu();
  let los, bezig; const vast = new Promise(r => { los = r }), begonnen = new Promise(r => { bezig = r }); server.voorStuur(() => { bezig(); return vast });
  t.after(async () => { clearInterval(wakker); los(); server.voorStuur(null); await store.wisselNaar('acc-1'); await server.wisAlles(); await eersteKeer() });
  await onthoudImport(60); await begonnen; await stop(0); await store.wisAccount(); await store.wisselNaar('acc-2'); los(); await new Promise(r => setTimeout(r, 60));
  assert.equal(bewaard(), null);
});

// ---------- de stoel ----------
/** De klassen van elke stoel in de zaal: {id: 'goud dicht'}. */
const stoelen = html => Object.fromEntries([...html.matchAll(/<button class="zst([^"]*)" data-stoel="([^"]+)" aria-pressed="(\w+)">(.*?)<\/button>/g)].map(([, k, id, op, binnen]) => [id, { klas: k.trim(), op, hoor: binnen.replace(/<span class="av.*?<\/span>/, '').replace(/<[^>]+>/g, '') }]));

test('een gouden stoel is ook goud als het profiel dicht is, en VoiceOver hoort het na de naam', () => {
  const wie = (id, o = {}) => ({ wie: { id, naam: id, ...o }, prive: !!o.prive, film: null }), z = stoelen(zaalHtml([wie('Milan', { goud: true }), wie('Wout', { goud: true, prive: true }), wie('Vera', { prive: true }), wie('Bo')], 'Milan', 'Club'));
  assert.deepEqual(z, { Milan: { klas: 'goud', op: 'true', hoor: 'Milan, gouden stoel' }, Wout: { klas: 'goud dicht', op: 'false', hoor: 'Wout, gouden stoel' }, Vera: { klas: 'dicht', op: 'false', hoor: 'Vera' }, Bo: { klas: '', op: 'false', hoor: 'Bo' } });
  assert.deepEqual([...zaaltje([{ id: 'a', naam: 'A', goud: true }, { id: 'b', naam: 'B' }], null, 1).matchAll(/class="(gstoel(?: [^"]*)?)"/g)].map(m => m[1]), ['gstoel goud', 'gstoel', 'gstoel']);
});

test('het voorbeeld: een paar mensen op goud, in elke groep minstens één, en jij alleen als je er echt genoeg importeerde', async () => {
  const goud = () => Object.fromEntries(demo.groepen().lijst.map(g => [g.naam, g.leden.filter(p => p.goud).map(p => p.naam)])), eerst = goud();
  assert.ok(Object.values(eerst).every(l => l.length >= 1) && eerst.Filmclub.length <= 5, JSON.stringify(eerst)); assert.ok(!Object.values(eerst).flat().includes('Jij'));
  const nieuweGroep = () => { zetNieuweGroep({ leden: [demo.vrienden().lijst[0].id] }); return [...document.querySelector('#g-nieuwzaal').innerHTML.matchAll(/class="(nst[^"]*)"/g)].map(m => m[1]) };
  assert.deepEqual(nieuweGroep(), ['nst', 'nst']);
  await doe({ 'diary.csv': dagboek(films(60)) }); assert.ok(Object.values(goud()).every(l => l.includes('Jij')));
  assert.deepEqual(nieuweGroep(), ['nst goud', 'nst'], 'ook als je een nieuwe groep maakt zit je zelf op goud');
});
test('de quizgroep is ook een groep: daar zit je op dezelfde gouden stoel, en een lege stoel is gewoon rood', async () => {
  const { voorsteRij } = await import('../src/features/quiz/zaal.js'), { rij } = await import('../src/features/quiz/pagina-screen.js');
  const mijn = h => [...h.matchAll(/class="qst ([^"]*)"/g)].map(m => m[1]).filter(k => k !== 'uit'), op = ik => rij({ ik, vol: false, buren: 0 });
  assert.deepEqual([mijn(voorsteRij()), mijn(op(true))], [['licht'], ['licht']]); await doe({ 'diary.csv': dagboek(films(60)) });
  assert.deepEqual([mijn(voorsteRij()), mijn(op(true)), mijn(op(false))], [['licht goud'], ['licht goud'], ['licht']], 'zolang je niet meedoet is het jouw stoel nog niet');
});
