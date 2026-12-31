// Wat er van de chat en Vrienden op het toestel blijft (core/gedeeld/bewaard.js): een bericht dat nog weg moest, en de laatst bekende lijsten. 'Herstart' is hier:
// het geheugen leeg, maar het toestel niet.
import { mem } from './hulp/browser.js';
import { leegToestel } from './hulp/toestel.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { flags } from '../src/flags.js';
import { zetClientVoorTest } from '../src/core/auth/supabase.js';
import * as Bew from '../src/core/gedeeld/bewaard.js';
import { bekendeVrienden, laadVrienden, vergeetVrienden } from '../src/core/gedeeld/vrienden.js';
import { isMijnNaam, laadProfiel, vergeetProfiel } from '../src/core/gedeeld/profiel.js';
import * as C from '../src/features/chat/logic.js';
import * as L from '../src/features/vrienden/echt-logic.js';
import * as A from '../src/features/vrienden/activiteit-logic.js';
import * as B from '../src/features/vrienden/echt-bron.js';
import * as wachten from '../src/core/wachten.js';

flags.accounts = flags.vrienden = flags.chat = true;
const G = '11111111-0000-4000-8000-000000000001', T = Date.parse('2026-12-28T12:00:00Z'), iso = ms => new Date(ms).toISOString();
let server, stuk, kwijt, vragen;   // stuk: geen internet; kwijt: het komt aan, maar het antwoord niet
const rij = b => ({ id: b.id, volgnr: b.nr, van_mij: true, gebruikersnaam: 'anna', weergavenaam: 'Anna', tekst: b.weg ? '' : b.tekst, film_id: null, created_at: iso(T), verwijderd: !!b.weg });
const doe = {
  stuur(a) { let b = server.find(x => x.id === a.id); if (!b) server.push(b = { id: a.id, tekst: a.tekst, nr: server.length + 1 }); return [{ volgnr: b.nr, created_at: iso(T) }] },
  verwijder_bericht(a) { const b = server.find(x => x.id === a.id); if (b) b.weg = true; return !!b },
  berichten: () => server.map(rij),
  gesprekken: () => [{ id: G, soort: 'twee', gebruikersnaam: 'bob', weergavenaam: 'Bob', kan_sturen: true, laatste_volgnr: 9, laatste_tekst: 'Hoi', laatste_moment: iso(T), ongelezen: 3, gelezen_tot: 6, ander_gelezen_tot: 0 }],
  vrienden: () => [{ gebruikersnaam: 'bob', weergavenaam: 'Bob', status: 'vrienden', sinds: iso(T) }],
  activiteit: () => [{ soort: 'kijkbeurt', id: 'k1', gebruikersnaam: 'bob', weergavenaam: 'Bob', moment: iso(T), film_key: 'm1', film_id: 1, custom: false, r: 80, d: '2026-12-27' }],
  mijn_groepen: () => [], gelezen: () => true
};
const geenNet = () => { throw new TypeError('Load failed') };
zetClientVoorTest({
  rpc: async (naam, a) => { vragen.push(naam); if (stuk) geenNet(); const data = doe[naam](a); if (kwijt) geenNet(); return { data, error: null } },
  from: () => ({ select: () => ({ maybeSingle: async () => { if (stuk) geenNet(); return { data: { gebruikersnaam: 'anna', weergavenaam: 'Anna' }, error: null } } }) })
});
const wacht = (ms = 5) => new Promise(r => setTimeout(r, ms));
const account = id => (id ? mem.set('kb-account', JSON.stringify({ id })) : mem.delete('kb-account'));
const herstart = () => { C.vergeetChat(); vergeetVrienden(); vergeetProfiel(); L.vergeetEcht(); A.vergeetActiviteit() };
const mijne = () => C.berichtenStand(G).berichten.map(b => [b.tekst, b.status, b.fout]);
const sleutels = () => [...mem.keys()].filter(k => /^kb-(post|soc)-/.test(k)).sort();
beforeEach(() => { account('acc-a'); herstart(); leegToestel(); server = []; stuk = kwijt = false; vragen = [] });

test('geen internet en de app gaat dicht: het bericht staat er nog, en gaat daarna alsnog weg', async () => {
  stuk = true; assert.equal((await C.stuur(G, { tekst: 'Vanavond film?' })).fout, 'server'); await C.stuur(G, { tekst: 'Of morgen' });
  herstart(); assert.deepEqual(mijne().map(b => b[0]), ['Vanavond film?', 'Of morgen']); assert.equal(C.nogTeVersturen(), 2); assert.equal(C.misteIets(null), true, 'het vangnet probeert het ook');
  stuk = false; await C.verstuurWachtende(); assert.deepEqual(server.map(b => b.tekst), ['Vanavond film?', 'Of morgen'], 'in de volgorde waarin je ze typte');
  assert.equal(C.nogTeVersturen(), 0); assert.deepEqual(sleutels(), []); herstart(); assert.deepEqual(mijne(), []);
});

test('de app gaat dicht terwijl het bericht onderweg is: het blijft bewaard tot de server ja zegt', async () => {
  const p = C.stuur(G, { tekst: 'Hoi' }); assert.equal(Bew.post().length, 1); await p; assert.equal(Bew.post().length, 0);
});

test('het kwam aan, maar het antwoord niet: na een herstart geen dubbel, ook niet als je het gesprek alleen opent', async () => {
  kwijt = true; await C.stuur(G, { tekst: 'Hoi' }); assert.equal(server.length, 1); kwijt = false;
  herstart(); await C.laadBerichten(G); assert.deepEqual(mijne().map(b => b[0]), ['Hoi']); assert.deepEqual(Bew.post(), [], 'de server had het al');
  await C.verstuurWachtende(); assert.equal(server.length, 1);
});

test('een bericht van gisteren gaat niet vanzelf alsnog weg: daar kies je zelf voor', async t => {
  stuk = true; await C.stuur(G, { tekst: 'Ben er over tien minuten' }); stuk = false;
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 864e5 + 1000 }); herstart(); assert.deepEqual(mijne(), [['Ben er over tien minuten', 'mislukt', 'te-oud']]);
  await C.verstuurWachtende(); assert.equal(server.length, 0); assert.equal(C.nogTeVersturen(), 1, 'log je uit, dan is het wel weg: dat moet je weten');
  assert.equal((await C.opnieuw(G, C.berichtenStand(G).berichten[0].id)).ok, true); assert.equal(server.length, 1); assert.deepEqual(Bew.post(), []);
});

// ---------- wat niet verstuurd is, moet je kunnen zien (keuring 29 december 2026, nummers 11 en 12) ----------
const NIEUW = '22222222-0000-4000-8000-000000000002', inLijst = () => B.gesprekken().lijst.map(l => [l.met.naam, l.mislukt?.tekst || '', l.laatste?.tekst || '']);
/** Een eerste bericht aan Noor dat niet aankomt, en de app die een dag later weer opengaat. */
async function strandBijNoor(t, tekst = 'Ik heb kaartjes voor vrijdag') {
  await laadProfiel(); await laadVrienden(); await C.laadGesprekken(); doe.open_gesprek = () => NIEUW;
  assert.deepEqual(await B.openMet('noor'), { ok: true, id: NIEUW }); const niet = doe.stuur; doe.stuur = geenNet; await B.stuur(NIEUW, { tekst }); doe.stuur = niet;
  if (t) { t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 25 * 36e5 }); herstart(); await laadProfiel(); await laadVrienden(); await C.laadGesprekken(); await C.verstuurWachtende() }
}

test('een eerste bericht dat niet aankwam: het gesprek staat in de lijst, ook een dag later en na een herstart', async t => {
  await strandBijNoor(); assert.deepEqual(inLijst(), [['noor', 'Ik heb kaartjes voor vrijdag', ''], ['Bob', '', 'Hoi']], 'meteen al');
  await strandBijNoor(t); assert.equal(server.length, 0, 'na een dag niet meer vanzelf: dat is zo gekozen');
  assert.equal(inLijst()[0][0], 'noor', 'je weet nog aan wie'); assert.equal(inLijst()[0][1], 'Ik heb kaartjes voor vrijdag');
  assert.deepEqual([B.gesprek(NIEUW).stand, B.gesprek(NIEUW).info.met.naam, B.gesprek(NIEUW).kanSturen], ['laden', 'noor', true], 'en je kunt erheen');
  for (const b of C.berichtenStand(NIEUW).berichten) await C.opnieuw(NIEUW, b.id); assert.ok(server.length >= 1); assert.deepEqual(inLijst().find(r => r[0] === 'noor'), ['noor', '', 'Ik heb kaartjes voor vrijdag'], 'verstuurd, en de rij verdwijnt niet tot de server hem noemt');
});

test('ook in een gesprek dat er al was zegt de lijst dat er iets niet verstuurd is, tot het weg is', async () => {
  await laadProfiel(); await laadVrienden(); await C.laadGesprekken(); assert.deepEqual(inLijst(), [['Bob', '', 'Hoi']]);
  stuk = true; await C.stuur(G, { tekst: 'Vanavond film?' }); assert.deepEqual(inLijst(), [['Bob', 'Vanavond film?', 'Hoi']]); assert.equal(C.ongelezenTotaal(), 3, 'en wat ongelezen is blijft tellen');
  stuk = false; await C.verstuurWachtende(); assert.deepEqual(inLijst(), [['Bob', '', 'Vanavond film?']]);
  stuk = true; await C.stuur(G, { tekst: 'Oeps' }); await C.verwijder(G, C.berichtenStand(G).berichten.at(-1).id); assert.deepEqual(inLijst(), [['Bob', '', 'Vanavond film?']], 'weggehaald: dan ook niet meer in de lijst');
});

test('uitloggen: ook een bericht van een dag oud en iets dat nog weggehaald moet worden tellen mee; wat nooit meer kan niet', async t => {
  await C.laadGesprekken(); kwijt = true; await C.stuur(G, { tekst: 'dit had ik niet moeten sturen' }); kwijt = false; stuk = true; await C.verwijder(G, C.berichtenStand(G).berichten.at(-1).id); await wacht();
  assert.equal(C.nogTeVersturen(), 1, 'de ander houdt anders een bericht dat jij weg dacht'); assert.equal(C.moetZelf(), false, 'dat gaat vanzelf zodra er internet is'); stuk = false; await C.verstuurWachtende(); await wacht(); assert.equal(C.nogTeVersturen(), 0);
  stuk = true; await C.stuur(G, { tekst: 'Ben er over tien minuten' }); stuk = false; t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 25 * 36e5 }); herstart(); await C.laadGesprekken();
  assert.equal(C.nogTeVersturen(), 1); assert.equal(C.moetZelf(), true, 'hier moet je zelf iets doen: dan zegt de app wat'); await C.verwijder(G, C.berichtenStand(G).berichten.at(-1).id); await wacht(); assert.equal(C.nogTeVersturen(), 0);
  const was = doe.stuur; doe.stuur = () => { throw Object.assign(new Error('kan-niet-sturen'), { code: 'P0001' }) }; await C.stuur(G, { tekst: 'Hoi' }); doe.stuur = was; assert.equal(C.nogTeVersturen(), 0, 'dit kan niet meer verstuurd worden');
});

test('na dertig dagen is het van het toestel', t => {
  Bew.bewaarPost(G, { id: 'x', tekst: 'oud', moment: Date.now() }); Bew.bewaar('vrienden', [1]);
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 31 * 864e5 }); assert.deepEqual(Bew.post(), []); assert.equal(Bew.bewaard('vrienden'), undefined); assert.deepEqual(sleutels(), []);
});

test('de server wil het niet: dan staat het er na een herstart nog, maar gaat het niet steeds opnieuw', async () => {
  const was = doe.stuur; doe.stuur = () => { throw Object.assign(new Error('te-snel'), { code: 'P0001' }) };
  await C.stuur(G, { tekst: 'Hoi' }); doe.stuur = was; const fout = mijne()[0][2]; assert.ok(fout);
  herstart(); assert.deepEqual(mijne(), [['Hoi', 'mislukt', fout]]);
});

test('weggehaald zonder internet, en de app dicht: stond het toch al op de server, dan gaat het daar alsnog weg', async () => {
  kwijt = true; await C.stuur(G, { tekst: 'Oeps' }); kwijt = false; stuk = true; await C.verwijder(G, C.berichtenStand(G).berichten[0].id); await wacht();
  herstart(); assert.deepEqual(mijne(), []); stuk = false; await C.verstuurWachtende(); await wacht(); assert.equal(server[0].weg, true); assert.deepEqual(sleutels(), []);
});

test('zonder verbinding zie je de lijsten van de vorige keer, met de fout erbij; en ze worden altijd opnieuw opgehaald', async () => {
  await laadProfiel(); await laadVrienden(); await C.laadGesprekken(); A.laadActiviteit(() => {}); await wacht();
  herstart(); stuk = true; vragen = [];
  assert.deepEqual(B.vrienden().lijst.map(p => p.naam), ['Bob']); assert.equal(isMijnNaam('anna'), true); assert.equal(isMijnNaam('bob'), false);
  assert.deepEqual([B.activiteiten().items.length, B.gesprekken().lijst.length], [1, 1]); await wacht();
  assert.ok(vragen.includes('gesprekken') && vragen.includes('activiteit'), 'wat er staat geldt nooit als vers'); assert.deepEqual([L.tabStand().stand, L.tabStand().fout], ['ok', 'server']);
  stuk = false; L.laadOpnieuw(() => {}); await wacht(); assert.deepEqual([L.tabStand().stand, L.tabStand().fout], ['ok', null]);
});

test('een lijst van de vorige keer bewijst niets: een gesprek dat er niet in staat is niet weg, en tot waar je las weten we nog niet', async () => {
  await C.laadGesprekken(); herstart(); assert.equal(C.gesprekkenStand().oud, true);
  assert.deepEqual([B.gesprek(G).info.las, B.gesprek(G).info.ongelezen], [null, null]); await C.laadBerichten('nieuw'); assert.equal(B.gesprek('nieuw').stand, 'laden');
  await C.laadGesprekken(); assert.equal(C.gesprekkenStand().oud, false); assert.equal(B.gesprek('nieuw').stand, 'weg'); assert.deepEqual([B.gesprek(G).info.las, B.gesprek(G).info.ongelezen], [6, 3]);
});

test('uitgelogd: alles weg. Een ander account ziet niets, en kan niets van jou versturen', async () => {
  await laadProfiel(); await laadVrienden(); await C.laadGesprekken(); stuk = true; await C.stuur(G, { tekst: 'Van Anna' }); stuk = false; assert.equal(sleutels().length, 5, 'vrienden, gesprekken, je gebruikersnaam, je naam en het bericht dat nog weg moet');
  account('acc-b'); assert.deepEqual([bekendeVrienden(), C.gesprekkenStand().lijst, mijne()], [undefined, [], []]); await C.verstuurWachtende(); assert.equal(server.length, 0);
  Bew.wisBewaardVanAnderen('acc-b'); assert.deepEqual(sleutels(), ['kb-post-acc-a'], 'jouw lijsten weg; een bericht dat nog weg moet blijft, net als films die nog niet verstuurd zijn');
  account('acc-a'); assert.deepEqual(mijne().map(b => b[0]), ['Van Anna']); Bew.wisBewaard('acc-a'); assert.deepEqual(sleutels(), []);
  account(null); Bew.bewaar('vrienden', [1]); Bew.bewaarPost(G, { id: 'x', moment: Date.now() }); assert.deepEqual(sleutels(), [], 'zonder account blijft er niets op het toestel');
});

test('uitloggen met een bericht dat nog weg moet: dat telt mee in de waarschuwing', async () => {
  wachten.bijWachten({ tel: C.nogTeVersturen, stuur: C.verstuurWachtende }); const was = wachten.nietVerstuurd();
  stuk = true; await C.stuur(G, { tekst: 'Hoi' }); assert.equal(wachten.nietVerstuurd(), was + 1); stuk = false; await wachten.stuurWachtend(); assert.equal(wachten.nietVerstuurd(), was); assert.equal(server.length, 1);
});
