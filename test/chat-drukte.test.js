// Een groep van 250 mensen waarin iedereen tegelijk schrijft (features/chat/drukte.js): alles komt binnen, niets staat er dubbel, en de server heeft het rustig.
// Eén telefoon tegen een nagebootste server (hulp/nepchat.js), met verzoeken en seintjes die onderweg tijd kosten. De tijd is nagebootst, dus een avond duurt
// hier een tel; het toeval loopt elke keer hetzelfde.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { nepChat, NAMEN } from './hulp/nepchat.js';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size } };
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, vrienden: true, chat: true, groepen: true });
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js'), { zetLiveUit } = await import('../src/core/gedeeld/live.js');
const C = await import('../src/features/chat/logic.js'), { vangnet, VANGNET_MS } = await import('../src/features/chat/vangnet.js'), { DRUK, isDruk } = await import('../src/features/chat/drukte.js');
const Q = await import('../src/features/quiz/echt.js');

const ID = '33333333-0000-4000-8000-000000000001', UUR = 36e5, MENSEN = 250;
let server, luister, verbind, open, kwijt, stuk, volgendVangnet, getekend = 0;
function loting(a) { return () => (a = (a * 1664525 + 1013904223) % 4294967296) / 4294967296 }
const tussen = (van, tot) => van + Math.random() * (tot - van), account = id => mem.set('kb-account', JSON.stringify({ id }));
/** De tijd vooruit in stapjes van 10 ms, met elke 15 seconden het vangnet (zoals index.js). bij(): na elk stapje. */
async function verder(ms, bij) {
  for (let t = 0; t < ms; t += 10) {
    mock.timers.tick(10); if (Date.now() >= volgendVangnet) { volgendVangnet += VANGNET_MS; vangnet(open) }
    await new Promise(r => setImmediate(r)); bij?.();
  }
}
zetClientVoorTest({
  auth: { onAuthStateChange() {} }, realtime: { setAuth: async () => {} }, removeChannel: async () => {},
  channel: () => ({ on(a, b, f) { luister = f }, subscribe(f) { verbind = f; setTimeout(() => f('SUBSCRIBED')) } }),
  rpc: (naam, a) => new Promise(klaar => setTimeout(() => {   // heen, en weer terug
    const uit = server.rpc(naam, a), mis = stuk?.(naam); setTimeout(() => klaar(mis ? { data: null, error: { code: '503', message: 'storing' } } : uit || { data: null, error: null }), tussen(20, 150));
  }, tussen(20, 150)))
});
const gesprek = () => C.berichtenStand(ID), rij = () => C.gesprekkenStand().lijst.find(x => x.id === ID);
const nummers = () => gesprek().berichten.map(b => b.volgnr), klopt = () => assert.deepEqual(nummers(), server.berichten.map(b => b.volgnr), 'alles, één keer, op volgorde');
const schrijf = (n = 1) => { for (let i = 0; i < n; i++) server.schrijf(NAMEN[Math.floor(Math.random() * NAMEN.length)], { tekst: 'Wie had vraag drie goed?' }) };

/** Zoals gesprek-actions.js: staat het gesprek open, dan is wat binnenkomt gelezen. */
const opende = () => { open = ID; return C.laadBerichten(ID) };
async function begin({ leden = MENSEN, soort = 'quiz', staat = true, sluit = 24 * UUR } = {}) {
  await zetLiveUit(); C.vergeetChat(); Q.vergeet(); C.opWijziging(() => { getekend++; if (open) C.markeerGelezen(open) });   // Q.vergeet: ook de quizklok loopt nu met de nagebootste tijd mee
  server = nepChat({ id: ID, leden, soort, naam: 'Filmclub', quiz: soort === 'quiz' ? { id: 'q1', genre: 'horror', maandag: '2026-12-28', open_op: Date.now() - UUR, sluit_op: Date.now() + sluit } : null,
    sein: m => { if (Math.random() >= kwijt) setTimeout(() => luister?.(m), tussen(20, 400)) } });
  schrijf(5); open = null; C.startLive({ open: () => open }); C.laadGesprekken(); await verder(500);
  if (staat) { opende(); await verder(20_000) } Object.keys(server.vragen).forEach(k => delete server.vragen[k]);   // 20 seconden stil: wat bij het openen hoort is klaar
}
/** duur ms lang schrijven anderen, gemiddeld perSec berichten per seconde. */
async function avond(duur, perSec, bij) {
  const wacht = () => -Math.log(1 - Math.random()) * 1000 / perSec, eind = Date.now() + duur; let volgende = Date.now() + wacht();
  while (Date.now() < eind) await verder(10, () => { while (volgende <= Date.now()) { schrijf(); volgende += wacht() } bij?.() });
}
const gevraagd = () => Object.values(server.vragen).reduce((a, b) => a + b, 0);

beforeEach(() => { account('acc-a'); kwijt = 0; stuk = null; mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse('2026-12-30T19:04:00Z') }); mock.method(Math, 'random', loting(7)); volgendVangnet = Date.now() + VANGNET_MS });
afterEach(() => { mock.timers.reset(); mock.restoreAll() });

test('groot is een groep met meer dan 30 mensen, gewoon of van de quiz; een vriend en Fillem nooit', () => {
  assert.deepEqual([['groep', 30], ['groep', 31], ['quiz', 250], ['quiz', 4], ['twee', 0], ['fillem', 0]].map(([soort, leden]) => isDruk({ soort, leden })), [false, true, true, false, false, false]);
  assert.equal(isDruk(undefined), false); assert.equal(isDruk(null), false);
});

test('250 mensen en 2 berichten per seconde: zoveel verzoeken per seconde krijgt de server, zoals een kleine groep het doet (zo deed elke groep het) en nu', async t => {
  const meet = async (leden, hoe) => {
    await begin({ leden, staat: hoe !== 'nooit' }); if (hoe === 'dicht') { open = null; await verder(100) }
    const n = server.berichten.length; await avond(120_000, 2); const keer = k => Math.round((server.vragen[k] || 0) * MENSEN / 120);
    t.diagnostic(`${hoe}, ${leden > DRUK.vanaf ? 'nu' : 'eerst'}: ${keer('berichten')} berichten + ${keer('gelezen')} gelezen + ${keer('gesprekken')} lijst = ${Math.round(gevraagd() * MENSEN / 120)} per seconde (${(gevraagd() / (server.berichten.length - n)).toFixed(2)} per bericht per telefoon)`);
    return { samen: gevraagd() * MENSEN / 120, lijst: server.vragen.gesprekken || 0, gelezen: server.vragen.gelezen || 0, berichten: server.vragen.berichten || 0 };
  };
  const open1 = await meet(20, 'open'), open2 = await meet(MENSEN, 'open'), dicht1 = await meet(20, 'dicht'), dicht2 = await meet(MENSEN, 'dicht'), nooit2 = await meet(MENSEN, 'nooit');
  assert.ok(open1.samen > 1000 && open2.samen < 180, `${open1.samen} werd ${open2.samen}`); assert.ok(dicht1.samen > 500 && dicht2.samen < 30, `${dicht1.samen} werd ${dicht2.samen}`);
  for (const m of [open2, dicht2, nooit2]) assert.ok(m.lijst <= 13 && m.gelezen <= 13, 'de lijst en gelezen hooguit eens per 10 seconden'); assert.equal(dicht2.berichten + nooit2.berichten, 0, 'niet open: alleen de lijst');
});

test('100 berichten in een halve minuut: niets gemist, niets dubbel, en op een laptop klopt de rij ernaast de hele tijd', async () => {
  await begin(); let ergst = 0;
  await avond(30_000, 100 / 30, () => { const r = rij(), hier = nummers(); assert.equal(r.ongelezen, 0); assert.ok(r.laatste.volgnr >= hier.at(-1), 'de rij loopt niet achter op het gesprek'); assert.equal(new Set(hier).size, hier.length); ergst = Math.max(ergst, server.berichten.length - hier.length) });
  assert.ok(server.berichten.length > 80); assert.ok(ergst < 20, `hooguit ${ergst} berichten achter`); await verder(4000); klopt();
  await verder(16_000); assert.equal(server.gelezenTot(), server.berichten.at(-1).volgnr, 'en de server weet dat je alles las'); assert.equal(rij().laatste.volgnr, server.berichten.at(-1).volgnr);
  const n = gevraagd(); await verder(40_000); assert.ok(gevraagd() - n <= 1, 'is het stil, dan is de telefoon dat ook');
});

test('seintjes raken weg, ook het laatste: binnen een minuut staat alles er toch', async () => {
  await begin(); kwijt = 0.3; await avond(30_000, 3); kwijt = 1; schrijf(3); await verder(63_000); klopt(); assert.equal(rij().ongelezen, 0);
});

test('niet open: de lijst telt mee, en bij het openen komt alles wat je miste', async () => {
  await begin(); open = null; await avond(60_000, 2); await verder(16_000); assert.equal(server.vragen.berichten || 0, 0);
  const r = rij(), nieuw = server.berichten.filter(b => b.volgnr > server.gelezenTot()).length; assert.equal(r.ongelezen, nieuw); assert.ok(nieuw > 80); assert.equal(r.laatste.volgnr, server.berichten.at(-1).volgnr);
  opende(); await verder(1500); klopt(); assert.equal(rij().ongelezen, 0);
});

test('je eigen bericht staat er meteen, en wat nog klaarstond komt er direct boven', async () => {
  await begin(); schrijf(3); await verder(450); assert.equal(nummers().length, 5, 'de andere drie wachten nog even');
  const klaar = C.stuur(ID, { tekst: 'Ik had er twaalf!' }); assert.equal(gesprek().berichten.at(-1).tekst, 'Ik had er twaalf!'); await verder(700); assert.equal((await klaar).ok, true); klopt(); assert.equal(rij().laatste.vanMij, true);
  await avond(5000, 4); await verder(4000); klopt();
});

test('in een kleine groep en bij een vriend blijft het zo snel als het was', async () => {
  const wanneer = async opt => { await begin(opt); const n = nummers().length, op = Date.now(); schrijf(); for (let i = 0; i < 500 && nummers().length === n; i++) await verder(10); return Date.now() - op };
  assert.ok(await wanneer({ leden: 12, soort: 'groep' }) < 750); assert.ok(await wanneer({ leden: 30, soort: 'groep' }) < 750); const groot = await wanneer({ leden: 200, soort: 'groep' }); assert.ok(groot > 1000 && groot < 3800, `een grote gewone groep: ${groot} ms`);
});

test('live viel bij iedereen tegelijk weg en is er weer: niet allemaal op dezelfde tel naar de server, en toch binnen een paar seconden', async () => {
  await begin(); verbind('CHANNEL_ERROR'); kwijt = 1; schrijf(4); await verder(3000); kwijt = 0; verbind('SUBSCRIBED'); await verder(900); assert.equal(gevraagd(), 0); await verder(2700); klopt();
  assert.equal(server.vragen.gesprekken, 1); open = null; verbind('CHANNEL_ERROR'); await verder(500); verbind('SUBSCRIBED'); await verder(900); assert.equal(server.vragen.gesprekken, 1); await verder(2700); assert.equal(server.vragen.gesprekken, 2, 'ook als hij niet open staat');
});

test('een vriend schrijft terwijl de lijst voor de grote groep nog wacht: zijn bericht staat er meteen in', async () => {
  await begin(); open = null; schrijf(1); await verder(300); const n = server.vragen.gesprekken || 0; await verder(200); assert.equal(server.vragen.gesprekken || 0, n);
  luister({ event: 'bericht', payload: { g: '44444444-0000-4000-8000-000000000001', v: 9 } }); await verder(560); assert.equal(server.vragen.gesprekken, n + 1); await verder(9000); assert.equal(server.vragen.gesprekken, n + 1, 'en dan is hij voor de groep ook weer vers');
});

test('de server hapert: niet harder gaan trekken, en daarna staat alles er', async () => {
  await begin(); stuk = () => true; await avond(60_000, 2); const n = gevraagd(); assert.ok(n < 60, `${n} verzoeken in een minuut dat alles misging`);
  stuk = null; await avond(10_000, 2); await verder(2 * 60_000); klopt(); await verder(16_000); assert.equal(server.gelezenTot(), server.berichten.at(-1).volgnr);
});

test('naar de achtergrond: wat je las gaat meteen mee, ook al was het nog geen tijd', async () => {
  await begin(); await avond(8000, 2); const tot = nummers().at(-1); assert.ok(server.gelezenTot() < tot); C.meldGelezen(); await verder(200); assert.equal(server.gelezenTot(), tot);
  const n = server.vragen.gelezen; C.meldGelezen(); await verder(200); assert.equal(server.vragen.gelezen, n, 'niet nog eens');
});

test('een bericht dat iemand weghaalt is meteen leeg, ook in de lijst', async () => {
  await begin(); schrijf(1); await verder(4000); const b = server.berichten.at(-1), n = getekend; b.weg = true; luister({ event: 'verwijderd', payload: { g: ID, v: b.volgnr } });
  for (const l of [gesprek().berichten.at(-1), rij().laatste]) assert.deepEqual([l.volgnr, l.tekst, l.verwijderd], [b.volgnr, '', true]); assert.ok(getekend > n, 'en meteen opnieuw getekend');
});

test('het eerste bericht in de quizgroep die net openging: niet iedereen vraagt op dezelfde tel de lijst; een nieuw gesprek met een vriend staat er wel meteen', async () => {
  const tijden = async quiz => {
    const uit = [];
    for (let i = 0; i < 15; i++) {
      await begin({ staat: false }); const echt = server.rpc; let op = false; const stand = { nu: new Date().toISOString(), aan: true, mij: {}, quiz: { id: 'q1', genre: 'horror', maandag: '2026-12-28', bezet: 250, meedoen: true, gesprek: ID } };
      server.rpc = (n, a) => (n === 'quiz_stand' ? { data: stand, error: null } : n === 'gesprekken' && !op ? { data: [], error: null } : echt(n, a));
      C.vergeetChat(); C.laadGesprekken(); if (quiz) Q.ververs(); await verder(500); assert.equal(rij(), undefined, 'hij is nog niet open');
      op = true; const van = Date.now(), had = server.vragen.gesprekken; schrijf(1); while (server.vragen.gesprekken === had) await verder(10); uit.push(Date.now() - van); await verder(200); assert.ok(rij());
    }
    return uit;
  };
  const quiz = await tijden(true), vriend = await tijden(false); assert.ok(Math.min(...quiz) >= 1000 && Math.max(...quiz) <= 3700, quiz.join(' ')); assert.ok(Math.max(...quiz) - Math.min(...quiz) > 1000, 'uitgesmeerd: ' + quiz.join(' '));
  assert.ok(Math.max(...vriend) <= 1000, vriend.join(' '));
});

test('de groep gaat dicht terwijl het druk is: dan is het stil', async () => {
  await begin({ sluit: 60_000 }); await avond(4000, 3);
  await avond(36_500, 3); assert.equal(rij(), undefined); await verder(1000); const n = gevraagd(); schrijf(20); await verder(30_000); assert.equal(gevraagd() - n <= 1, true, 'hooguit één keer de lijst, die al klaarstond'); assert.equal(C.misteIets(ID), false);
});

test('je sluit het gesprek terwijl er iets klaarstaat: dat halen we niet meer op, en bij het openen staat het er', async () => {
  await begin(); schrijf(2); await verder(450); open = null; await verder(9000); assert.equal(server.vragen.berichten || 0, 0); opende(); await verder(700); klopt();
});

test('mensen komen erbij of gaan weg: in een grote groep niet bij elk seintje en niet allemaal tegelijk, in een kleine meteen', async () => {
  const hoeVaak = async leden => { await begin({ leden, soort: 'groep' }); let n = 0; C.opGroep(id => { assert.equal(id, ID); n++ }); for (let i = 0; i < 5; i++) { luister({ event: 'groep', payload: { g: ID, v: 0 } }); await verder(100) } const meteen = n; await verder(3000); C.opGroep(() => {}); return [meteen, n] };
  assert.deepEqual(await hoeVaak(20), [5, 5]); assert.deepEqual(await hoeVaak(200), [0, 1]);
});

test('twee accounts in dezelfde groep: wat voor het ene klaarstond, houdt het andere niet tegen', async () => {
  await begin(); schrijf(1); await verder(450); account('acc-b'); C.laadGesprekken(); await verder(400); opende(); await verder(400); klopt(); schrijf(1); await verder(3600); klopt();
});

test('van account wisselen terwijl er iets klaarstaat: niets van dit gesprek onder het andere account', async () => {
  await begin(); schrijf(5); await verder(450); account('acc-b'); open = null; const voor = { ...server.vragen }; await verder(20_000);
  assert.equal(server.vragen.berichten || 0, voor.berichten || 0); assert.equal(server.vragen.gelezen || 0, voor.gelezen || 0); assert.equal(gesprek().stand, 'laden');
});
