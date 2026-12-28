// Een groep van 250 mensen waarin iedereen tegelijk schrijft (features/chat/drukte.js): alles komt binnen, niets staat er dubbel, en de server heeft het rustig.
// Eén telefoon tegen een nagebootste server (hulp/nepchat.js), met verzoeken en seintjes die onderweg tijd kosten. De tijd is nagebootst, dus een avond duurt
// hier een tel; het toeval loopt elke keer hetzelfde.
import { leegToestel } from './hulp/toestel.js';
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
let server, luister, verbind, open, terug, kwijt, stuk, traag, volgendVangnet, getekend = 0;   // terug: je bladert terug in het open gesprek. traag(functie): zo lang is het antwoord onderweg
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
    const uit = server.rpc(naam, a), mis = stuk?.(naam); setTimeout(() => klaar(mis ? { data: null, error: { code: '503', message: 'storing' } } : uit || { data: null, error: null }), traag?.(naam) || tussen(20, 150));
  }, tussen(20, 150)))
});
const gesprek = () => C.berichtenStand(ID), rij = () => C.gesprekkenStand().lijst.find(x => x.id === ID);
const nummers = () => gesprek().berichten.map(b => b.volgnr), klopt = () => assert.deepEqual(nummers(), server.berichten.map(b => b.volgnr), 'alles, één keer, op volgorde');
/** Wat er staat, is alles van de server vanaf een zeker bericht. Is er meer, dan staat dat onder 'Oudere berichten'. → zoveel berichten staan er */
const sluitAan = () => { const hier = nummers(), daar = server.berichten.map(b => b.volgnr), i = daar.indexOf(hier[0]); assert.deepEqual(hier, daar.slice(i), 'geen gat, niets dubbel'); assert.equal(gesprek().meer, i > 0); return hier.length };
/** 'Oudere berichten' tot er niets meer is: dan staat alles er. */
const blader = async () => { for (let i = 0; gesprek().meer && i < 50; i++) { C.meerBerichten(ID); await verder(400); sluitAan() } klopt() };
const schrijf = (n = 1) => { for (let i = 0; i < n; i++) server.schrijf(NAMEN[Math.floor(Math.random() * NAMEN.length)], { tekst: 'Wie had vraag drie goed?' }) };

/** Zoals gesprek-actions.js: staat het gesprek open, dan is wat binnenkomt gelezen. */
const opende = () => { open = ID; return C.laadBerichten(ID) };
async function begin({ leden = MENSEN, soort = 'quiz', staat = true, sluit = 24 * UUR } = {}) {
  await zetLiveUit(); C.vergeetChat(); leegToestel(); Q.vergeet(); C.opWijziging(() => { getekend++; if (open) C.markeerGelezen(open) });   // Q.vergeet: ook de quizklok loopt nu met de nagebootste tijd mee
  server = nepChat({ id: ID, leden, soort, naam: 'Filmclub', quiz: soort === 'quiz' ? { id: 'q1', genre: 'horror', maandag: '2026-12-28', open_op: Date.now() - UUR, sluit_op: Date.now() + sluit } : null,
    sein: m => { if (Math.random() >= kwijt) setTimeout(() => luister?.(m), tussen(20, 400)) } });
  schrijf(5); open = null; C.startLive({ open: () => open, terug: id => terug && id === open }); C.laadGesprekken(); await verder(500);
  if (staat) { opende(); await verder(20_000) } Object.keys(server.vragen).forEach(k => delete server.vragen[k]);   // 20 seconden stil: wat bij het openen hoort is klaar
}
/** duur ms lang schrijven anderen, gemiddeld perSec berichten per seconde. */
async function avond(duur, perSec, bij) {
  const wacht = () => -Math.log(1 - Math.random()) * 1000 / perSec, eind = Date.now() + duur; let volgende = Date.now() + wacht();
  while (Date.now() < eind) await verder(10, () => { while (volgende <= Date.now()) { schrijf(); volgende += wacht() } bij?.() });
}
const gevraagd = () => Object.values(server.vragen).reduce((a, b) => a + b, 0);

beforeEach(() => { account('acc-a'); kwijt = 0; stuk = traag = null; terug = false; mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse('2026-12-30T19:04:00Z') }); mock.method(Math, 'random', loting(7)); volgendVangnet = Date.now() + VANGNET_MS });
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
  // het was al even stil, dus er staat niets meer klaar dat het toevallig meeneemt: dit kan alleen het vangnet
  kwijt = 0; await begin(); kwijt = 1; schrijf(3); await verder(15_000); assert.equal(nummers().length, 5); await verder(48_000); klopt(); assert.equal(rij().ongelezen, 0);
});

test('de quiz wordt verzet, of jij bent eruit gezet: dat staat na een paar tellen ook in de chat, zonder dat iemand iets schrijft', async () => {
  for (const wie of [ID, null]) { await begin(); open = wie; assert.equal(rij().kanSturen, true); server.zetKan(false); luister({ event: 'quiz', payload: { g: ID, v: 0 } }); await verder(3600); assert.equal(rij().kanSturen, false); assert.equal(server.vragen.gesprekken, 1) }
});

test('niet open: de lijst telt mee, en bij het openen staat het nieuwste er meteen, hoeveel je ook miste', async () => {
  await begin(); open = null; await avond(60_000, 2); await verder(16_000); assert.equal(server.vragen.berichten || 0, 0);
  const r = rij(), nieuw = server.berichten.filter(b => b.volgnr > server.gelezenTot()).length; assert.equal(r.ongelezen, nieuw); assert.ok(nieuw > 80); assert.equal(r.laatste.volgnr, server.berichten.at(-1).volgnr);
  schrijf(600); await verder(500); opende(); await verder(350); assert.equal(server.vragen.berichten, 1, 'één verzoek, en niet alles pagina voor pagina'); assert.equal(sluitAan(), 50); assert.equal(nummers().at(-1), server.berichten.at(-1).volgnr);
  await verder(20_000); assert.equal(rij().ongelezen, 0); assert.equal(server.gelezenTot(), server.berichten.at(-1).volgnr); await blader();
});

test('de app was even weg: onderaan staat meteen het nieuwste; blader je terug, dan blijft staan wat er staat en komt de rest eronder', async () => {
  for (const hoeveel of [30, 90, 400]) {
    await begin(); schrijf(150); await verder(4000); await blader(); kwijt = 1; schrijf(hoeveel); await verder(500); delete server.vragen.berichten;
    C.werkBij(ID); await verder(350); assert.deepEqual([server.vragen.berichten, sluitAan()], [1, 50], 'onderaan'); await blader();
    const eerste = nummers()[0]; terug = true; schrijf(hoeveel); C.werkBij(ID); await verder(300 * 8); klopt(); assert.equal(nummers()[0], eerste); terug = false; kwijt = 0;
  }
  await begin(); terug = true; kwijt = 1; schrijf(1300); C.werkBij(ID); await verder(4000); assert.equal(sluitAan(), 50, 'meer dan duizend berichten halen we niet in: dan begint het ook hier opnieuw');
});

test('heel ver teruggebladerd: ook dan blijft je plek staan als de app even weg was. We kijken hooguit de laatste duizend berichten na', async () => {
  for (const opt of [{}, { leden: 8, soort: 'groep' }]) {
    await begin(opt); kwijt = 1; schrijf(1400); C.werkBij(ID); await verder(400); await blader(); const eerste = nummers()[0], net = haalStilWeg(900); assert.ok(net());
    terug = true; schrijf(30); delete server.vragen.berichten; C.werkBij(ID); await verder(4000); klopt(); assert.equal(nummers()[0], eerste); assert.equal(net(), ''); assert.ok(server.vragen.berichten <= 12, `${server.vragen.berichten} verzoeken`);
    terug = false; C.werkBij(ID); await verder(400); assert.equal(sluitAan(), 50, 'weer onderaan: opnieuw bij de nieuwste'); kwijt = 0;
  }
});

test('een druk moment terwijl het gesprek open staat: komen er in één keer honderden binnen, dan staat het nieuwste er na één ronde', async () => {
  await begin(); schrijf(90); await verder(3600); assert.equal(server.vragen.berichten, 1); klopt(); schrijf(260); await verder(3900); assert.equal(sluitAan(), 50); await blader();
  terug = true; const n = nummers().length; schrijf(260); await verder(3900); klopt(); assert.equal(nummers().length, n + 260, 'blader je terug, dan komt alles erbij');
});

test('sturen voordat de berichten er staan, terwijl er veel binnenkomt: er blijft geen gat achter', async () => {
  await begin({ staat: false }); open = ID; stuk = n => n === 'berichten'; opende(); await verder(300); assert.equal(gesprek().stand, 'fout'); stuk = null;
  const klaar = C.stuur(ID, { tekst: 'Hallo allemaal' }); await verder(400); assert.equal((await klaar).ok, true); schrijf(80); await verder(30_000); assert.ok(nummers().length >= 50); await blader();
});

test('iemand haalt iets weg terwijl jij weg bent, ook al is het lang geleden: het is nergens meer te lezen', async () => {
  for (const erna of [10, 60]) {
    await begin(); schrijf(70); await verder(4000); await blader(); const b = server.berichten[20], leest = () => gesprek().berichten.find(x => x.volgnr === b.volgnr)?.tekst || ''; assert.ok(leest());
    kwijt = 1; b.weg = true; schrijf(erna); C.werkBij(ID); await verder(400); assert.equal(leest(), ''); await blader(); assert.equal(leest(), '');
    const c = server.berichten[30], ook = () => gesprek().berichten.find(x => x.volgnr === c.volgnr).tekst; terug = true; c.weg = true; assert.ok(ook()); C.werkBij(ID); await verder(1500); assert.equal(ook(), '', 'ook als je terugbladert'); terug = false; kwijt = 0;
  }
});

test('het seintje dat iemand iets weghaalde raakt weg terwijl je kijkt: binnen een goede minuut is het toch weg, of het nu druk is of stil', async () => {
  for (const perSec of [2, 0]) {
    await begin(); schrijf(20); await verder(4000); const b = server.berichten[15], leest = () => gesprek().berichten.find(x => x.volgnr === b.volgnr)?.tekst || ''; assert.ok(leest());
    b.weg = true; const n = server.vragen.berichten; if (perSec) await avond(70_000, perSec); else await verder(70_000); assert.equal(leest(), '', perSec ? 'druk' : 'stil'); await verder(4000); sluitAan(); if (!perSec) assert.ok(server.vragen.berichten - n <= 2, 'zonder te blijven vragen');
  }
});

/** Iemand haalt bericht nr weg, en het seintje daarvan raakt weg. → de tekst zoals die er dan staat */
const haalStilWeg = nr => { const b = server.berichten[nr]; b.weg = true; return () => gesprek().berichten.find(x => x.volgnr === b.volgnr)?.tekst || '' };
test('ook als het net na het openen is, of terwijl de groep dicht was', async () => {
  await begin(); const een = haalStilWeg(4); assert.ok(een()); await verder(41_000); assert.equal(een(), '', 'net open: na 45 seconden stilte kijken we alles na');
  await begin(); open = null; schrijf(3); await verder(400); const twee = haalStilWeg(4); opende(); await verder(400); assert.equal(twee(), '', 'was de groep dicht, dan bij het openen');
});
test('ook als het nakijken net even niet lukte: dan gaat het mee met het volgende bericht, ook in een kleine groep', async () => {
  await begin({ leden: 12, soort: 'groep' }); const leest = haalStilWeg(4); stuk = n => n === 'berichten'; C.werkBij(ID); await verder(400); assert.ok(gesprek().fout); assert.ok(leest()); stuk = null; schrijf(1); await verder(800); assert.equal(leest(), ''); klopt();
});

test('de lijst weet van een bericht waarvan het seintje wegraakte: dan komt het ook in het open gesprek, zonder te wachten op het vangnet', async () => {
  await begin(); kwijt = 1; schrijf(1); kwijt = 0; luister({ event: 'groep', payload: { g: ID, v: 0 } }); await verder(7000); klopt();
});

test('de lijst was al onderweg toen je het nieuwste las: ook dan weet zijn rij tot waar je las, anders staat er straks een streep boven wat je al zag', async () => {
  await begin(); traag = n => (n === 'gesprekken' ? 5000 : 0); C.laadGesprekken({ opnieuw: true }); await verder(400); schrijf(1); await verder(3600); klopt(); await verder(1400);
  assert.deepEqual([rij().gelezenTot, rij().ongelezen, rij().laatste.volgnr], [server.berichten.at(-1).volgnr, 0, server.berichten.at(-1).volgnr]);
  // andersom: op je laptop las je al iets wat hier nog moet komen
  stuk = n => n === 'berichten'; traag = null; schrijf(1); const nieuwste = server.berichten.at(-1).volgnr; server.rpc('gelezen', { gesprek: ID, volgnr: nieuwste }); C.laadGesprekken({ opnieuw: true }); await verder(400);
  assert.ok(!nummers().includes(nieuwste)); assert.equal(rij().gelezenTot, nieuwste);
});

test('alles wat er staat verdwijnt op de server terwijl je terugbladert: dan begint het gesprek opnieuw bij wat er nog is', async () => {
  await begin({ staat: false }); schrijf(80); await verder(500); opende(); await verder(500); assert.equal(sluitAan(), 50); terug = true; server.berichten.splice(-60); C.werkBij(ID); await verder(900); assert.equal(sluitAan(), 25);
});

test('oudere berichten zijn onderweg terwijl het gesprek opnieuw begint: die sluiten dan niet meer aan', async () => {
  await begin(); schrijf(120); await verder(4000); C.werkBij(ID); await verder(400); const n = nummers().length; schrijf(200); C.meerBerichten(ID); C.werkBij(ID); await verder(700); sluitAan(); assert.ok(n >= 50); await blader();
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

test('de server hapert: niet harder gaan trekken, en daarna klopt alles weer', async () => {
  await begin(); stuk = () => true; await avond(60_000, 2); const n = gevraagd(); assert.ok(n < 25, `${n} verzoeken in een minuut dat alles misging`);
  stuk = null; await avond(10_000, 2); await verder(2 * 60_000); await blader(); await verder(16_000); assert.equal(server.gelezenTot(), server.berichten.at(-1).volgnr);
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
      C.vergeetChat(); leegToestel(); C.laadGesprekken(); if (quiz) Q.ververs(); await verder(500); assert.equal(rij(), undefined, 'hij is nog niet open');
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

test('dicht is dicht: ook wat je nog niet las of nog niet had, vraagt dan niets meer', async () => {
  await begin({ staat: false, sluit: 40_000 }); schrijf(90); await verder(500); C.opWijziging(() => {}); opende(); await verder(20_000); assert.equal(gesprek().meer, true); assert.ok(rij().ongelezen > 0, 'nog niet gelezen');
  await verder(20_000); assert.equal(rij(), undefined); const n = gevraagd(); C.markeerGelezen(ID); C.meerBerichten(ID); C.laadBerichten(ID); C.meldGelezen(); await verder(20_000); assert.equal(gevraagd(), n);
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
