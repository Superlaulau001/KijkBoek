// Je filmpas als je account er is (features/filmpas): hoe hij ervoor staat, wat erop staat, welke films je kunt kiezen, en je naam bovenaan Instellingen. Met een
// nep-Supabase en verzonnen films; geen netwerk. Wat de knoppen doen en hoe het eruitziet, staat in de browserproef (tools/rooktest/filmpas.mjs).
import { mem } from './hulp/browser.js';
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { begin, bezet, client, nep, wat, weg } from './hulp/neppas.js';

Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, BroadcastChannel: undefined, addEventListener() {}, removeEventListener() {} });
document.createElement = () => ({ addEventListener() {}, click() {} }); document.body.append = () => {};   // het bestandsveld van features/profiel/mij-acties.js
const scherm = document.querySelector('#v-profiel'); scherm.querySelector = s => document.querySelector(s);   // de delen van het profiel staan in beeld
globalThis.fetch = async () => { throw new TypeError('geen netwerk in een test') };
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, filmpas: true, vrienden: false });
const { store } = await import('../src/core/store/index.js'), auth = await import('../src/core/auth/supabase.js'), { onthoud, vergeet } = await import('../src/core/auth/index.js'), { laadProfiel, vergeetProfiel } = await import('../src/core/gedeeld/profiel.js');
const { docFor, docOf, saveDoc } = await import('../src/core/films.js'), { _wis } = await import('../src/features/zoeken/titels.js'), { mijnFoto, mijnNaam, zetWoorden } = await import('../src/features/profiel/mij-logic.js');
await import('../src/features/profiel/index.js'); await import('../src/features/mijnprofiel/index.js'); await import('../src/features/filmpas/index.js'); await import('../src/features/account/index.js'); await import('../src/features/instellingen/index.js');
const MP = await import('../src/features/mijnprofiel/logic.js'), { instelKop } = await import('../src/features/profiel/kop.js'), { naamHier, wieBenIk } = await import('../src/features/profiel/logic.js');
const { bewaarPas, maakAf, pasWacht } = await import('../src/features/filmpas/maken.js'), { mijnKaart, nogOpenbaar, pasStand } = await import('../src/features/filmpas/stand.js'), { haalEraf, keuze, plekken, vol, zetErop } = await import('../src/features/filmpas/films.js');
const { pasRegel } = await import('../src/features/filmpas/pagina.js'), { kiestKleur } = await import('../src/features/filmpas/actions.js'), { closeSheet, keepTop, show } = await import('../src/core/sheets.js');

const NOOR = { naam: 'Noor Visser', gebruikersnaam: 'noorvisser', kleur: 4, openbaar: true }, PROFIEL = { gebruikersnaam: 'noorvisser', weergavenaam: 'Noor Visser', openbaar: true, code: 'kx4p7tqm', created_at: '2026-12-31T11:00:00Z' };
const film = async (id, t, extra = {}) => { const d = docFor({ id, t }); Object.assign(d, extra); await saveDoc(d); return d }, gezien = (d, r) => ({ rating: r, logs: [{ d, r }] }), namen = films => films.map(f => f && (f.t ?? f.titel));
const wacht = () => new Promise(r => setTimeout(r, 10)), kaal = html => html.replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, '|').replace(/\s*\|[\s|]*/g, '|').replace(/⁠|&NoBreak;/g, '');
const internet = aan => Object.defineProperty(navigator, 'onLine', { value: aan, configurable: true });
/** Alsof je de app opnieuw opent: wat hij van de server wist is weg, wat op het toestel staat niet. */
const herstart = () => { vergeetProfiel(); MP.vergeetMijnProfiel() };

before(() => store.init());
beforeEach(async () => {
  begin(); auth.zetClientVoorTest(client); onthoud({ id: 'acc-1', email: 'noor@test.invalid' }); herstart(); _wis(); for (const k of [...mem.keys()]) if (/^kb-soc/.test(k)) mem.delete(k);
  await store.films.putMany(store.films.all().map(d => Object.assign(d, { rating: undefined, fav: undefined, watch: false, logs: [] })), { leegWeg: true }); await store.prefs.set('paskleur', null); await zetWoorden({ naam: '' });
});

// ---------- hoe je pas ervoor staat ----------
test('een account van vóór de filmpas heeft er nog geen, en kan er een maken', async () => {
  assert.equal(pasStand(), 'laden', 'dat weet alleen de server'); await laadProfiel(); assert.equal(pasStand(), 'maken');
  assert.deepEqual(await maakAf(NOOR), { ok: true }); assert.equal(pasStand(), 'ok'); assert.deepEqual([nep.profiel.gebruikersnaam, nep.profiel.weergavenaam], ['noorvisser', 'Noor Visser']);
});

test('is je naam bezet, dan kies je eerst een andere. Lukt het door iets anders niet, dan komt je pas vanzelf', async () => {
  nep.stuk = w => (w === 'maak_profiel' ? bezet : null); await maakAf(NOOR); assert.equal(pasStand(), 'naam'); nep.stuk = w => (w === 'maak_profiel' ? weg : null); await maakAf({ ...NOOR, gebruikersnaam: 'noor_v' }); assert.equal(pasStand(), 'wacht');
  nep.stuk = w => (w === 'wijzig' ? weg : null); await maakAf({ ...NOOR, openbaar: false }); assert.deepEqual([pasStand(), nogOpenbaar()], ['ok', true], 'je pas is er, maar iedereen ziet je films nog: dat staat erbij'); nep.stuk = () => null; await maakAf(); assert.equal(nogOpenbaar(), false);
});

test('zonder internet: wie al een pas had, houdt hem. Van wie we niets weten, weten we ook dat niet', async () => {
  nep.stuk = () => weg; await laadProfiel(); MP.laadAlsNodig(() => {}); await wacht(); assert.equal(pasStand(), 'fout');
  nep.stuk = () => null; nep.profiel = { ...PROFIEL }; await laadProfiel(); herstart(); nep.stuk = () => weg; assert.equal(pasStand(), 'ok'); MP.laadAlsNodig(() => {}); await wacht(); assert.equal(pasStand(), 'ok');
  assert.deepEqual(mijnKaart(), { naam: 'Noor Visser', gebruikersnaam: 'noorvisser', kleur: 1, foto: '', open: null, sinds: '', code: '' }, 'je code, sinds wanneer, en wie je films ziet weet alleen de server');
});

test('zonder account, of met de vlag uit, is er geen pas', async () => { vergeet(); assert.equal(pasStand(), ''); onthoud({ id: 'acc-1', email: '' }); flags.filmpas = false; try { assert.equal(pasStand(), '') } finally { flags.filmpas = true } });

test('wat er op je pas staat', async () => {
  nep.profiel = { ...PROFIEL, openbaar: false }; await laadProfiel(); await store.prefs.set('paskleur', { k: 3 }); const k = mijnKaart();
  assert.deepEqual([k.naam, k.gebruikersnaam, k.open, k.sinds, k.code], ['Noor Visser', 'noorvisser', false, '2026-12-31', 'KX4P-7TQM']); assert.equal(k.foto, mijnFoto());
});

test('ging het ophalen mis, dan vraagt de app het niet steeds opnieuw, maar wel als je weer internet hebt', async t => {
  nep.stuk = () => weg; MP.laadAlsNodig(() => {}); await wacht(); assert.deepEqual(wat(), ['lees']); for (let i = 0; i < 5; i++) MP.laadAlsNodig(() => {}); await wacht(); assert.deepEqual(wat(), ['lees'], 'elke keer tekenen vraagt anders opnieuw');
  let klaar = 0; nep.stuk = () => null; nep.profiel = { ...PROFIEL }; MP.herkans(() => klaar++); await wacht(); assert.deepEqual([wat().length, klaar, pasStand()], [2, 1, 'ok']); MP.herkans(() => klaar++); await wacht(); assert.equal(wat().length, 2, 'gelukt is gelukt');
  herstart(); nep.stuk = () => weg; MP.laadAlsNodig(() => {}); await wacht(); const nu = Date.now(); t.mock.method(Date, 'now', () => nu + MP.VERS_MS + 1); MP.laadAlsNodig(() => {}); await wacht(); assert.equal(wat().length, 4);
});

// ---------- je naam ----------
test('je naam is die van je pas. Een oud account houdt zijn eigen naam', async () => {
  await zetWoorden({ naam: 'Noor' }); assert.equal(wieBenIk(() => {}), 'Noor'); await wacht(); assert.deepEqual([wieBenIk(() => {}), naamHier()], ['Noor', true], 'geen pas: je past je naam gewoon hier aan');
  nep.profiel = { ...PROFIEL }; herstart(); await laadProfiel(); assert.deepEqual([wieBenIk(() => {}), naamHier(), mijnNaam()], ['Noor Visser', false, 'Noor'], 'zo zien anderen je ook'); herstart(); nep.stuk = () => weg; assert.deepEqual([wieBenIk(() => {}), naamHier()], ['Noor Visser', false], 'ook zonder internet');
});

test('naam of gebruikersnaam veranderen laat de zin over jezelf met rust, zolang je hem niet ziet', async () => {
  nep.profiel = { ...PROFIEL, bio: 'Kijkt alles' }; await laadProfiel(); const van = MP.beginVan(nep.profiel); nep.gevraagd = [];
  assert.deepEqual(await MP.bewaar({ gebruikersnaam: 'noorvisser', weergavenaam: 'Noor V.', bio: undefined }, van), { ok: true }); assert.deepEqual(nep.gevraagd, [['wijzig', { weergavenaam: 'Noor V.' }]]); assert.equal(nep.profiel.bio, 'Kijkt alles');
  assert.deepEqual(await MP.bewaar({ gebruikersnaam: 'noorvisser', weergavenaam: 'Noor V.', bio: '' }, MP.beginVan(nep.profiel)), { ok: true }); assert.equal(nep.profiel.bio, null, 'met het veld maak je hem leeg');
});

test('bovenaan Instellingen: je naam opent je filmpas, de pen je profiel', async () => {
  nep.profiel = { ...PROFIEL }; await laadProfiel(); let html = instelKop(); assert.match(html, /<button class="inaam" data-instel="filmpas">/); assert.match(html, /<button class="inpen" data-act="mij" aria-label="Profiel aanpassen">/); assert.equal(kaal(html), '|N|Noor Visser|@noorvisser|Je filmpas|');
  nep.profiel = null; herstart(); mem.clear(); onthoud({ id: 'acc-1', email: '' }); await laadProfiel(); assert.equal(kaal(instelKop()), '|Vul je naam in|Maak je filmpas|'); await zetWoorden({ naam: 'Noor' }); assert.equal(kaal(instelKop()), '|N|Noor|Maak je filmpas|');
  nep.stuk = () => weg; await maakAf(NOOR); assert.equal(kaal(instelKop()), '|N|Noor Visser|Je filmpas komt eraan|'); nep.stuk = w => (w === 'maak_profiel' ? bezet : null); await maakAf(NOOR); assert.equal(kaal(instelKop()), '|N|Noor Visser|Maak je filmpas af|');
  flags.filmpas = false; try { html = instelKop(); assert.match(html, /<button class="inaam" data-act="mij">/); assert.doesNotMatch(html, /filmpas/i) } finally { flags.filmpas = true }
});

// ---------- je vier films ----------
test('de vier plekken zijn je favorieten van Profiel, in de volgorde waarin je ze koos', async () => {
  assert.deepEqual(plekken(), [null, null, null, null]); await film(11, 'Maanpost', { fav: 2 }); await film(12, 'De kaasdief', { fav: 1 }); assert.deepEqual(namen(plekken()), ['De kaasdief', 'Maanpost', null, null]); assert.equal(vol(), false);
});

test('een film erop, en er weer af: je sterren blijven, en een film die je niet kende laat niets achter', async () => {
  await film(11, 'Maanpost', gezien('2026-12-01', 80)); assert.equal(await zetErop(11), 'aan'); assert.equal(await zetErop(11), 'aan', 'staat er al: niet per ongeluk weer weg'); assert.deepEqual(namen(plekken()), ['Maanpost', null, null, null]);
  assert.equal(await haalEraf(11), 'Maanpost'); assert.deepEqual([docOf(11).fav, docOf(11).rating, docOf(11).logs.length], [undefined, 80, 1]); assert.equal(await haalEraf(11), '', 'nog een tik doet niets');
  assert.equal(await zetErop(99), 'aan'); assert.ok(docOf(99).fav); await haalEraf(99); assert.equal(docOf(99), undefined, 'je zag hem nooit: weg ermee');
  for (const id of [21, 22, 23, 24]) await zetErop(id); assert.deepEqual([vol(), await zetErop(25), docOf(25)], [true, 'vol', undefined], 'er passen er vier op');
});

test('een eigen film die favoriet is staat er ook op', async () => { const d = docFor({ id: 'c1', t: 'Vakantie 2025', custom: true }); d.fav = 1; await saveDoc(d); assert.deepEqual(plekken()[0], { id: 'c1', titel: 'Vakantie 2025', custom: true }); assert.equal(await haalEraf('c1'), 'Vakantie 2025') });

test('waaruit je kiest: je films met de meeste sterren, zonder wat er al op staat', async () => {
  assert.deepEqual(keuze({}), { stand: 'leeg', films: [] }); await film(12, 'De kaasdief', { logs: [{ d: '2026-12-02' }] }); assert.deepEqual([keuze({}).stand, namen(keuze({ q: ' ' }).films)], ['gezien', ['De kaasdief']], 'nog geen sterren gegeven');
  await film(11, 'Maanpost', gezien('2026-12-01', 80)); await film(13, 'Perron 5a', gezien('2026-11-01', 100)); await film(14, 'Cactusfeest', { ...gezien('2026-10-01', 90), fav: 1 }); const d = docFor({ id: 'c1', t: 'Vakantie 2025', custom: true }); d.rating = 100; await saveDoc(d);
  assert.deepEqual([keuze({}).stand, namen(keuze({}).films)], ['sterren', ['Perron 5a', 'Maanpost']]);
});

test('zoeken: wat er al op staat vind je niet nog eens, en als er niet overal gezocht kon worden staat dat erbij', async () => {
  await film(11, 'Maanpost', gezien('2026-12-01', 80)); assert.equal(keuze({ q: 'bestaat niet' }).stand, 'zoekt', 'de server moet nog antwoorden'); internet(false);
  try {
    let k = keuze({ q: 'maan' }); assert.deepEqual([k.stand, namen(k.films), k.mis], ['gevonden', ['Maanpost'], 'offline'], 'alleen je eigen films'); await zetErop(11); assert.equal(keuze({ q: 'maan' }).stand, 'dubbel');
    k = keuze({ q: 'bestaat niet' }); assert.deepEqual([k.stand, k.films, k.mis], ['niets', [], 'offline']);
  } finally { internet(true) }
});

// ---------- de pagina achter je naam ----------
test('de pagina: maken, wachten, en je pas. Tijdens \'Nu proberen\' springt hij niet te vroeg om', async () => {
  await laadProfiel(); const d = {}; assert.equal(pasRegel.naam(d), 'Maak je filmpas'); assert.match(pasRegel.pagina(d), /<form class="fpvorm" id="fp"/); assert.equal(pasRegel.teZien(), false, 'geen regel in de lijst: je naam bovenaan opent hem');
  nep.stuk = () => weg; await maakAf(NOOR); assert.equal(pasRegel.naam(d), 'Je filmpas'); let html = pasRegel.pagina(d); assert.match(html, /Je filmpas komt eraan/); assert.match(html, /@noorvisser/); assert.match(html, /data-act="pasNu"/);
  d.probeert = true; nep.stuk = () => null; await maakAf(); assert.equal(pasWacht(), null); html = pasRegel.pagina(d); assert.match(html, /aria-busy="true"|Nog even/); assert.match(html, /@noorvisser/); d.probeert = false; html = pasRegel.pagina(d); assert.match(html, /data-act="pasDeel"/); assert.match(html, /data-act="profielBewerken"/); assert.match(html, /<div class="pas vol/);
});

test('een andere kleur past alleen je pas aan, niet de hele pagina. Zet je hem in een ander tabblad of op je andere toestel terug, dan zie je dat hier ook', async () => {
  await maakAf(NOOR); show({ k: 'instelling', id: 'filmpas' }); const p = document.querySelector('#panel'), stond = p.innerHTML; assert.match(stond, /class="pas vol" style="--pas:var\(--pas-4\)/);
  p.innerHTML = 'zoals je tik het achterliet'; await kiestKleur(3); assert.equal(store.prefs.get('paskleur'), 3); assert.equal(p.innerHTML, 'zoals je tik het achterliet', 'er wordt niets opnieuw getekend');
  await store.prefs.set('paskleur', 4); keepTop(); assert.equal(p.innerHTML, stond); closeSheet();
});

test('een geweigerde naam: het formulier staat klaar met wat je al koos', async () => {
  bewaarPas({ ...NOOR, openbaar: false }); nep.stuk = w => (w === 'maak_profiel' ? bezet : null); await maakAf(); const d = {}; assert.equal(pasRegel.naam(d), 'Maak je filmpas af'); const html = pasRegel.pagina(d);
  assert.match(html, /value="Noor Visser"/); assert.match(html, /value="noorvisser"/); assert.match(html, /--pas-4/); assert.match(html, /data-wieziet="vrienden"[^>]*aria-pressed="true"|class="on"[^>]*data-wieziet="vrienden"/);
});
