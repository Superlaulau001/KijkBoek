// Importeren vanaf de quizpagina (data-act="lbStart") en vanuit Instellingen: alles in één klein venster over die pagina, en na 'Klaar' sta je daar weer. Een
// bestand waar niets in staat: het venster zegt waarom, en je kunt meteen een ander kiezen. Nep-fetch, geen netwerk; verzonnen films.
import './hulp/browser.js';
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';
import { mem } from './hulp/browser.js';

Object.assign(globalThis, { screen: { width: 390, height: 844 }, window: globalThis, addEventListener() {}, innerWidth: 390, innerHeight: 844 });
const el = s => document.querySelector(s); let kies = null, kiezers = 0; el('#lbfile').addEventListener = (soort, fn) => { kies = fn }; el('#lbfile').click = () => { kiezers++ }; el('#sheet').hidden = true;
const luister = []; document.addEventListener = (soort, fn) => { luister.push([soort, fn]) }; const gebeurt = soort => luister.forEach(([s, fn]) => { if (s === soort) fn({ target: {} }) });
globalThis.matchMedia = vraag => ({ matches: /reduced-motion/.test(vraag) });   // een venster is dan meteen weg
// een klein venster legt de pagina eronder opzij in een tweede vak en haalt haar daarna terug (core/sheets.js, wissel): wat verhuist, is weg waar het stond
const bak = e => {
  let kinderen = []; const zet = (...n) => { for (const k of n) { k.uit?.(); kinderen.push(k); k.uit = () => { kinderen = kinderen.filter(x => x !== k) } } }, leeg = () => { for (const k of [...kinderen]) k.uit() };
  Object.defineProperties(e, { innerHTML: { get: () => kinderen.map(k => k.html).join(''), set: html => { leeg(); if (html) zet({ html }) } }, childNodes: { get: () => [...kinderen] }, firstChild: { get: () => kinderen[0] || null } });
  return Object.assign(e, { append: zet, replaceChildren: (...n) => { leeg(); zet(...n) }, remove() {}, prepend() {} });
};
bak(el('#panel')); el('#sheet').prepend = () => {}; document.createElement = () => bak({});
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, tmdbServer: true, goud: true });
mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok-1' } } }) } });
let houd = null, los = () => {}, storing = false;   // na wachtServer() antwoordt TMDB pas na los(); 'Nergens …' kent TMDB niet
const wachtServer = () => { houd = new Promise(r => { los = r }) }, raak = q => (q.startsWith('Nergens') ? [] : [{ id: +q.slice(5), title: q, release_date: '1999-05-05', poster_path: '/p.jpg' }]);
globalThis.fetch = async (url, opt = {}) => {
  await houd; if (storing) return new Response('{"fout":"druk"}', { status: 503 });
  return new Response(JSON.stringify({ antwoorden: JSON.parse(opt.body || '{"verzoeken":[]}').verzoeken.map(v => (v.params.query ? { status: 200, at: Date.now(), data: { page: 1, results: raak(v.params.query) } } : { status: 404, at: Date.now(), data: {} })) }), { status: 200 });
};
const { store } = await import('../src/core/store/index.js'); await store.init(); await store.wisselNaar('acc-1');
await (async () => { const stop = store.koppelSync(nepServer({ user_id: 'acc-1' })); await store.syncNu(); await stop() })();   // één keer opgehaald, zoals na het inloggen: daarop wacht een import
const V = await import('../src/core/sheets.js'), { registerSheet } = await import('../src/core/router.js'), { dispatch } = await import('../src/core/actions.js'), { t } = await import('../src/core/i18n/index.js');
await import('../src/features/import/index.js'); const { lbDeel } = await import('../src/features/import/screen.js'), { IMPORT } = await import('../src/features/import/logic.js'), { VINGER } = await import('../src/core/vinger.js');
Object.assign(IMPORT, { wacht: 1, pogingen: 2 }); VINGER.na = 5;
for (const k of ['quizpagina', 'instellingen']) registerSheet(k, () => V.openSheet(`<h1>${k}</h1>`, { kaal: true, tabs: true }));
let paginas = 0; V.registerSheetRefresh('quizpagina', () => { paginas++ });

const rij = () => V.stapel().map(d => d.k), kop = () => el('#panel').innerHTML.match(/<h[13][^>]*>([^<]*)/)?.[1], staat = (...a) => el('#panel').innerHTML.includes(t(...a)), stoel = () => /class="zst goud"/.test(el('#panel').innerHTML), wacht = ms => new Promise(r => setTimeout(r, ms));
const tot = async f => { for (let i = 0; i < 400 && !f(); i++) await wacht(5); assert.ok(f(), String(f)) };
const bestand = tekst => kies({ target: { files: [new File([tekst], 'diary.csv', { type: 'text/csv' })] } });
/** dagboek: n films. naam = cijfers die nog geen andere test gebruikte: een film die de app al opzocht komt uit zijn geheugen, en dan wacht de import nergens op. */
const regel = titel => `2024-01-01,${titel},1999,,4,,,2024-02-01`, dagboek = (n, naam = '') => ['Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date', ...Array.from({ length: n }, (_, i) => regel(`Film ${naam}${i + 1}`))].join('\n');
const film = id => ({ key: 'm' + id, id, t: 'F' + id, custom: false, rating: null, watch: false, logs: [{ d: '2024-01-01', r: null, rev: '', at: id }] });
afterEach(() => { los(); storing = false; V.houdVast(false); gebeurt('pointerup') });   // ook na een fout: anders blijft de import wachten
beforeEach(async () => { houd = null; V.closeSheet(); await wacht(5); await store.wisAlles(); el('#toast').textContent = ''; V.show({ k: 'quizpagina' }) });

test('twee keer snel tikken geeft één venster, en sluiten laat de quizpagina staan', () => {
  dispatch('lbStart'); dispatch('lbStart'); assert.deepEqual(rij(), ['quizpagina', 'lbStart']); assert.ok(staat('import.uitleg'));
  assert.ok(!stoel() && !staat('import.goud', { n: 50 }), 'de stoel en de belofte staan al op de quizpagina, vlak naast de knop'); V.sluit(); assert.deepEqual(rij(), ['quizpagina']);
});

for (const [vanaf, open] of [['de quizpagina', () => dispatch('lbStart')], ['Instellingen', () => V.show({ k: 'instellingen' }, { fresh: true })]]) {
  test(`vanaf ${vanaf}, een bestand waar niets in staat: het venster zegt waarom, en je kunt meteen een ander kiezen (eerst was het weg, met alleen een melding)`, async () => {
    open(); const onder = rij()[0]; bestand('a,b\n1,2'); await tot(() => staat('import.geenGegevens')); assert.deepEqual(rij(), [onder, 'lb']);
    assert.ok(staat('import.uitleg') && /role="alert"/.test(el('#panel').innerHTML) && /data-act="lbimport"/.test(el('#panel').innerHTML)); assert.equal(el('#toast').textContent, '', 'het staat er al');
    bestand(dagboek(3)); assert.ok(!staat('import.geenGegevens')); await tot(() => staat('import.klaarTitel')); assert.deepEqual(rij(), [onder, 'lb']); V.sluit(); assert.deepEqual(rij(), [onder], 'terug waar je was');
  });
}

test('bewaren mislukt: ook dat staat in het venster, en wat er al in stond komt er bij het tweede bestand niet dubbel in', async t => {
  t.mock.method(console, 'warn', () => {}); const stuk = t.mock.method(store.films, 'putMany', async () => { throw new Error('opslag vol') });
  dispatch('lbStart'); bestand(dagboek(3)); await tot(() => staat('import.mislukt')); stuk.mock.restore();
  bestand(dagboek(3)); await tot(() => staat('import.klaarTitel')); assert.deepEqual(store.films.all().map(d => d.logs.length), [1, 1, 1]);
});

test('importeren gaat verder in hetzelfde venster; na Klaar sta je weer op de quizpagina', async () => {
  dispatch('lbStart'); bestand(dagboek(50)); await tot(() => rij().at(-1) === 'lb'); assert.deepEqual(rij(), ['quizpagina', 'lb'], 'in de plaats van de uitleg, niet erbovenop');
  await tot(() => staat('import.klaarTitel')); assert.ok(stoel() && staat('import.goudGelukt'));
  V.sluit(); assert.deepEqual(rij(), ['quizpagina']);
});

test('dicht terwijl hij nog loopt: lbStart laat dan de voortgang zien, en aan het eind zegt een melding dat je een gouden stoel hebt', async () => {
  wachtServer(); dispatch('lbStart'); bestand(dagboek(51, 9)); await tot(() => rij().at(-1) === 'lb'); await wacht(20);
  V.sluit(); assert.deepEqual(rij(), ['quizpagina']); dispatch('lbStart'); assert.deepEqual(rij(), ['quizpagina', 'lb'], 'geen tweede import');
  V.sluit(); kiezers = 0; dispatch('lbimport'); assert.deepEqual([rij(), kiezers], [['quizpagina', 'lb'], 0], 'ook de knop in Instellingen: anders koos je een bestand voor niets'); V.sluit();
  const eerst = paginas; los(); await tot(() => el('#toast').textContent === t('import.geimporteerdGoud', { n: 51 })); assert.deepEqual(rij(), ['quizpagina']); assert.ok(paginas > eerst, 'de quizpagina laat je nieuwe films zien');
});

/** Je vinger ligt op het venster en trekt het omlaag, terwijl de import klaar komt. → de html van net daarvoor */
async function halverwege(titels) {
  wachtServer(); dispatch('lbStart'); bestand(titels); await tot(() => rij().at(-1) === 'lb'); await wacht(20);
  gebeurt('pointerdown'); V.houdVast(true); const was = el('#panel').firstChild; los(); await tot(() => store.films.all().length === 3); await wacht(20); return was;
}
test('klaar terwijl je het venster net wegveegt: het wordt niet onder je vinger vervangen (dan bleef het hangen), en daarna zegt een melding het', async () => {
  const was = await halverwege(dagboek(3, 7)); assert.equal(el('#panel').firstChild, was); assert.equal(el('#toast').textContent, '');
  V.sluit(); V.houdVast(false); gebeurt('pointerup'); await tot(() => el('#toast').textContent === t('import.geimporteerd', { n: 3 })); assert.deepEqual(rij(), ['quizpagina']);
});
test('laat je het los en veert het terug, dan staat het eind er; ook als je het langer vasthield dan de app wacht', async t => {
  const hooguit = VINGER.hooguit; VINGER.hooguit = 10; t.after(() => { VINGER.hooguit = hooguit });
  const was = await halverwege(dagboek(3, 6)); assert.equal(el('#panel').firstChild, was); V.houdVast(false); gebeurt('pointerup'); await tot(() => staat('import.klaarTitel')); assert.deepEqual(rij(), ['quizpagina', 'lb']);
});

test('tijdens het importeren komen er filmgegevens binnen: het venster blijft staan zoals het is (anders las VoiceOver steeds opnieuw de titel)', async () => {
  wachtServer(); dispatch('lbStart'); bestand(dagboek(4, 5)); await tot(() => rij().at(-1) === 'lb'); await wacht(20);
  const was = el('#panel').firstChild; V.refreshSheet(); assert.equal(el('#panel').firstChild, was); los(); await tot(() => staat('import.klaarTitel'));
});

test('op pauze, venster dicht, en dan weer op de knop: de pauze staat er, en hij maakt het af', async () => {
  dispatch('lbStart'); storing = true; bestand(dagboek(52, 4)); await tot(() => staat('import.pauzeTitel')); V.sluit(); assert.deepEqual(rij(), ['quizpagina']);
  dispatch('lbStart'); assert.deepEqual(rij(), ['quizpagina', 'lb']); assert.ok(staat('import.pauzeTitel')); storing = false;
  dispatch('lbverder'); assert.ok(staat('import.openLaten'), 'de voortgang, en niet meer de pauze'); dispatch('lbverder');
  await tot(() => staat('import.klaarTitel')); assert.ok(staat('import.goudGelukt')); assert.equal(store.films.all().length, 52);
});

test('te weinig voor een stoel: het getal is dat van de herkende films, niet van alle films in het bestand', async () => {
  V.show({ k: 'instellingen' }, { fresh: true }); bestand([dagboek(30), ...Array.from({ length: 5 }, (_, i) => regel('Nergens ' + i))].join('\n')); await tot(() => staat('import.klaarTitel'));
  assert.ok(staat('import.goudTeWeinig', { n: 30, min: 50 }) && !stoel()); V.sluit(); assert.deepEqual(rij(), ['instellingen']);
});

test('in Instellingen staat wat je krijgt; met genoeg films ook dat een oud bestand telt (dat zegt het venster dan ook); met de stoel niets', async () => {
  const zegt = html => [t('import.goud', { n: 50 }), t('import.goudEerder')].map(z => html.includes(z)), venster = () => { dispatch('lbStart'); const uit = zegt(el('#panel').innerHTML); V.sluit(); return uit };
  assert.deepEqual(zegt(lbDeel()), [true, false]); await store.films.putMany(Array.from({ length: 50 }, (_, i) => film(i + 1))); assert.deepEqual([zegt(lbDeel()), venster()], [[true, true], [true, true]]);
  flags.goud = false; assert.deepEqual([zegt(lbDeel()), venster()], [[false, false], [false, false]]); flags.goud = true;
  await store.prefs.set('import', { films: 60, op: '2026-12-25T10:00:00.000Z' }); assert.deepEqual([zegt(lbDeel()), venster()], [[false, false], [false, false]]);
});

test('alles gewist terwijl er een import loopt: dan gaat ook de pagina eronder dicht', async () => {
  wachtServer(); dispatch('lbStart'); bestand(dagboek(4, 8)); await tot(() => rij().at(-1) === 'lb'); await wacht(20);
  await store.wisAlles(); assert.deepEqual(rij(), []); los(); await wacht(50); assert.equal(store.films.all().length, 0);
});

test('lukt het ophalen van je eigen films niet, dan geeft het venster niet de filmdatabase de schuld (keuring 29 december 2026, nummer 95)', async () => {
  const server = nepServer({ user_id: 'acc-2' }), warn = console.warn; console.warn = () => {}; server.zetOffline(true); await store.wisAccount(); await store.wisselNaar('acc-2'); const stop = store.koppelSync(server);
  try {
    dispatch('lbStart'); bestand(dagboek(3, 55)); await tot(() => staat('import.pauzeTitel')); assert.ok(staat('import.pauzeFilms') && !staat('import.pauze'), el('#panel').innerHTML);
    server.zetOffline(false); storing = true; dispatch('lbverder'); await tot(() => staat('import.pauzeTitel') && !staat('import.pauzeFilms')); assert.ok(staat('import.pauze'), 'nu is het wel de filmdatabase');
    storing = false; dispatch('lbverder'); await tot(() => staat('import.klaarTitel')); assert.equal(store.films.all().length, 3);
  } finally { console.warn = warn; await stop(); await store.wisAccount(); await store.wisselNaar('acc-1'); const s = store.koppelSync(nepServer({ user_id: 'acc-1' })); await store.syncNu(); await s() }
});

// Op een ander toestel 'Alles wissen': de import hier zette de rest van het bestand daarna gewoon weer terug, ook op de server (keuring 29 december 2026, nummer 40)
async function elders(fn, vooruit = 0) {   // vooruit: zoveel ms loopt de klok van de server voor op die van dit toestel
  const server = nepServer({ user_id: 'acc-1', loopt: true, start: Date.now() + vooruit }), stop = store.koppelSync(server); await store.syncNu();
  try { await fn(server) } finally { storing = false; await stop() }
}
test('alles gewist op een ander toestel terwijl de import op pauze staat: hij stopt, en het venster zegt waarom', () => elders(async server => {
  dispatch('lbStart'); storing = true; bestand(dagboek(5, 88)); await tot(() => staat('import.pauzeTitel')); await wacht(5);
  await server.wisAlles(); storing = false; await store.syncNu(); await tot(() => staat('import.gewist')); assert.deepEqual(rij(), ['quizpagina', 'lb']); assert.ok(/data-act="lbimport"/.test(el('#panel').innerHTML), 'je kunt opnieuw beginnen');
  gebeurt('online'); await wacht(50); assert.deepEqual([store.films.all().length, server.tabellen.films.size], [0, 0]);
  bestand(dagboek(5, 88)); await tot(() => staat('import.klaarTitel')); assert.equal(store.films.all().length, 5, 'zelf opnieuw kiezen mag');
}));
test('terwijl hij nog bezig is, met het venster dicht: hij stopt ook, en een melding zegt het', () => elders(async server => {
  wachtServer(); dispatch('lbStart'); bestand(dagboek(4, 77)); await tot(() => rij().at(-1) === 'lb'); await wacht(20); V.sluit();
  await server.wisAlles(); await store.syncNu(); await tot(() => el('#toast').textContent === t('import.gewist')); los(); await wacht(50); assert.deepEqual([store.films.all().length, server.tabellen.films.size, rij()], [0, 0, ['quizpagina']]);
}));
const UUR = 3600e3;
test('de klok van dit toestel loopt een uur achter: alles wissen en meteen opnieuw importeren gaat gewoon', () => elders(async server => {
  await store.films.putMany([film(78)]); await store.syncNu(); await server.wisAlles(); await store.syncNu(); assert.equal(store.films.all().length, 0);
  dispatch('lbStart'); bestand(dagboek(3)); await tot(() => staat('import.klaarTitel') || staat('import.gewist')); assert.deepEqual([staat('import.gewist'), store.films.all().length], [false, 3]);
}, UUR));
test('ook met die klok stopt hij als je ergens anders alles wist terwijl hij bezig is', () => elders(async server => {
  await server.wisAlles(); await store.syncNu(); dispatch('lbStart'); storing = true; bestand(dagboek(5, 66)); await tot(() => staat('import.pauzeTitel')); await wacht(5);
  await server.wisAlles(); storing = false; await store.syncNu(); await tot(() => staat('import.gewist')); assert.equal(store.films.all().length, 0);
}, UUR));
test('was er al gewist vóór je hier begon (dit toestel wist dat nog niet), dan gaat de import gewoon door', () => elders(async server => {
  await store.films.putMany([film(77)]); await store.syncNu(); await server.wisAlles(); await wacht(5);
  dispatch('lbStart'); bestand(dagboek(3)); await tot(() => staat('import.klaarTitel')); assert.deepEqual(store.films.all().map(d => d.id).sort(), [1, 2, 3], 'zonder de film van daarvoor');
}));
