// De chat zoals de app hem aanzet (features/chat/index.js): wat er gebeurt als je de app wegdoet en weer opent, en welk gesprek dan bijgewerkt wordt. In een grote
// groep, want daar komt het erop aan. Geen netwerk: een nagebootste server (hulp/nepchat.js), en de tijd loopt in de test.
import { leegToestel } from './hulp/toestel.js';
import './hulp/browser.js';
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { nepChat } from './hulp/nepchat.js';

/** Wat er naar het toestel luistert ('visibilitychange', 'online', …), en wat er steeds herhaald wordt. Vóór de app geladen is, want die meldt zich meteen aan. */
const hoort = {}, luister = (soort, fn) => (hoort[soort] ||= []).push(fn), herhaald = [];
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener: luister, ResizeObserver: class { observe() {} } });
document.addEventListener = luister; document.querySelector('#ch-tekst').value = '';
mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse('2026-12-30T19:30:00Z') }); mock.method(globalThis, 'setInterval', (fn, ms) => { herhaald.push([fn, ms]); return 0 });
localStorage.setItem('kb-account', JSON.stringify({ id: 'acc-a' }));

const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, vrienden: true, chat: true, groepen: true });
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js'), { liveStand, zetLiveUit } = await import('../src/core/gedeeld/live.js');
const ID = '33333333-0000-4000-8000-000000000001', UUR = 36e5, STIL = { event: 'niets' }; let sein = STIL;
let server = nepChat({ id: ID, leden: 250, quiz: { id: 'q1', genre: 'horror', maandag: '2026-12-28', open_op: Date.now() - UUR, sluit_op: Date.now() + 24 * UUR }, sein: m => { if (sein !== STIL) setTimeout(() => sein(m), 50) } });
zetClientVoorTest({
  auth: { onAuthStateChange() {} }, realtime: { setAuth: async () => {} }, removeChannel: async () => {}, from: () => ({ select: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
  channel: () => ({ on(a, b, f) { sein = f }, subscribe(f) { setTimeout(() => f('SUBSCRIBED')) } }),
  rpc: (naam, a) => new Promise(klaar => setTimeout(() => klaar(server.rpc(naam, a) || { data: null, error: null }), 40))
});
const C = await import('../src/features/chat/logic.js'), { show, back, topS, closeSheet } = await import('../src/core/sheets.js');
await import('../src/features/chat/index.js');

async function verder(ms) { for (let t = 0; t < ms; t += 10) { mock.timers.tick(10); await new Promise(r => setImmediate(r)) } }
/** De app gaat naar de achtergrond, of komt weer voorop. */
const zien = aan => { document.visibilityState = aan ? 'visible' : 'hidden'; hoort.visibilitychange.forEach(f => f()) };
const schrijf = n => { for (let i = 0; i < n; i++) server.schrijf('femke', { tekst: 'Wie had vraag drie goed?' }) }, nummers = () => C.berichtenStand(ID).berichten.map(b => b.volgnr), laatste = () => server.berichten.at(-1).volgnr;

test('de app gaat weg en komt terug: wat je las gaat mee, en het open gesprek is weer bij. Blader je terug, dan blijft staan wat er staat', async () => {
  schrijf(5); await verder(1400); assert.equal(liveStand(), 'uit', 'eerst rustig opstarten'); await verder(400); assert.equal(liveStand(), 'verbonden');
  show({ k: 'gesprek', id: ID }); await verder(20_000); assert.equal(server.gelezenTot(), laatste());
  schrijf(1); await verder(6000); schrijf(3); await verder(3400); assert.equal(nummers().at(-1), laatste()); assert.ok(server.gelezenTot() < laatste(), "'gelezen' wacht in een grote groep"); zien(false); await verder(200); assert.equal(server.gelezenTot(), laatste(), 'maar niet als je weggaat');

  const echt = sein; sein = () => {}; schrijf(130); await verder(200); server.vragen.berichten = 0; topS().volgt = true; zien(true); await verder(300); assert.deepEqual([server.vragen.berichten, nummers().length, nummers().at(-1)], [1, 50, laatste()]);
  const eerste = nummers()[0]; topS().volgt = false; zien(false); schrijf(130); zien(true); await verder(600); assert.deepEqual([nummers()[0], nummers().length, nummers().at(-1)], [eerste, 180, laatste()]);

  // en elke 15 seconden het vangnet, voor het open gesprek
  const [vangnet, ms] = herhaald.find(([, m]) => m === 15_000); assert.equal(ms, 15_000); await verder(65_000); schrijf(2); await verder(100); assert.notEqual(nummers().at(-1), laatste()); vangnet(); await verder(600); assert.equal(nummers().at(-1), laatste());
  sein = echt; closeSheet(); await verder(400); await zetLiveUit(); C.vergeetChat(); leegToestel();
});

test('je bladerde terug en opende daar een film: ga je weer naar het gesprek, dan sta je waar je was, ook als de app intussen even weg was', async () => {
  for (const leden of [8, 250]) {
    server = nepChat({ id: ID, soort: 'groep', naam: 'Filmclub', leden, sein: m => C.opSein({ soort: m.event, gesprek: m.payload.g, volgnr: m.payload.v }) });
    schrijf(120); C.laadGesprekken({ opnieuw: true }); await verder(300); show({ k: 'gesprek', id: ID }); await verder(300); C.meerBerichten(ID); await verder(200);
    const d = topS(), eerste = nummers()[0]; assert.equal(nummers().length, 100); d.volgt = false; show({ k: 'filmKies' });
    zien(false); zien(true); await verder(300); schrijf(1); await verder(4000); back(); await verder(300);
    assert.deepEqual([topS() === d, nummers()[0], nummers().length, nummers().at(-1)], [true, eerste, 101, laatste()], `een groep van ${leden}`); closeSheet(); await verder(400); C.vergeetChat(); leegToestel();
  }
});
