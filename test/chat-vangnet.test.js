// Het vangnet van de chat (features/chat/vangnet.js): een seintje kwam binnen maar het ophalen mislukte, of er bleef iets liggen, terwijl de live verbinding gewoon
// staat. Geen netwerk: een nep-Supabase met een live kanaal dat altijd werkt.
import { leegToestel } from './hulp/toestel.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map([['kb-account', JSON.stringify({ id: 'acc-a' })]]);
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size } };
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, vrienden: true, chat: true });
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js'), { zetLiveUit, liveStand } = await import('../src/core/gedeeld/live.js');
const L = await import('../src/features/chat/logic.js'), { vangnet, VANGNET_MS } = await import('../src/features/chat/vangnet.js');

const G = '11111111-0000-4000-8000-000000000001', wacht = (ms = 5) => new Promise(r => setTimeout(r, ms));
let berichten = [], stuk = null, vragen = [];
const van = (volgnr, wie = 'bob_kijkt') => ({ id: 'b' + volgnr, volgnr, van_mij: wie === 'anna', gebruikersnaam: wie, weergavenaam: wie, tekst: 'bericht ' + volgnr, film_id: null, created_at: new Date(1e12 + volgnr).toISOString(), verwijderd: false });
const doe = {
  berichten: a => berichten.filter(b => b.volgnr > (a.na_volgnr || 0)),
  gesprekken: () => { const b = berichten.at(-1); return [{ id: G, soort: 'twee', gebruikersnaam: 'bob_kijkt', weergavenaam: 'Bob', kan_sturen: true, laatste_volgnr: b.volgnr, laatste_tekst: b.tekst, laatste_moment: b.created_at, ongelezen: 1, gelezen_tot: 0 }] },
  stuur: a => { const b = { ...van(berichten.length + 1, 'anna'), id: a.id, tekst: a.tekst }; berichten.push(b); return [b] }
};
zetClientVoorTest({
  auth: { onAuthStateChange() {} }, realtime: { setAuth: async () => {} }, removeChannel: async () => {},
  channel: () => ({ on() {}, subscribe(f) { setTimeout(() => f('SUBSCRIBED')) } }),
  rpc: async (naam, a) => { vragen.push(naam); const s = stuk?.(naam); if (s) return { data: null, error: s }; return { data: doe[naam]?.(a) ?? true, error: null } }
});
L.SEIN.bundelMs = 1;
const STORING = { code: '503', message: 'storing' }, nummers = () => L.berichtenStand(G).berichten.map(b => b.volgnr), aantal = naam => vragen.filter(v => v === naam).length;
async function begin() { stuk = null; berichten = [van(1), van(2)]; L.vergeetChat(); leegToestel(); await L.startLive({ open: () => G }); await wacht(); await L.laadBerichten(G); await L.laadGesprekken(); await wacht(); vangnet(G); await wacht(); vragen = [] }

test('live werkt en er mist niets: het vangnet vraagt niets', async () => {
  await begin(); assert.equal(liveStand(), 'verbonden'); vangnet(G); vangnet(undefined); await wacht(); assert.deepEqual(vragen, []);
});
test('het ophalen van een nieuw bericht mislukt één keer: het open gesprek krijgt het alsnog, zonder op het volgende bericht te wachten', async () => {
  await begin(); let keer = 0; stuk = n => n === 'berichten' && ++keer === 1 && STORING;
  berichten.push(van(3)); L.opSein({ soort: 'bericht', gesprek: G, volgnr: 3 }); await wacht(20);
  assert.equal(L.gesprekkenStand().lijst[0].laatste.volgnr, 3, 'in de lijst staat het'); assert.deepEqual(nummers(), [1, 2]);
  vangnet(G); await wacht(); assert.deepEqual(nummers(), [1, 2, 3]); vragen = []; vangnet(G); await wacht(); assert.deepEqual(vragen, [], 'en daarna is het klaar');
});
test('de lijst ophalen mislukte, zonder open gesprek: ook dan nog eens, anders klopt het rondje met ongelezen niet', async () => {
  await begin(); let keer = 0; stuk = n => n === 'gesprekken' && ++keer === 1 && STORING;
  berichten.push(van(3)); L.opSein({ soort: 'bericht', gesprek: G, volgnr: 3 }); await wacht(20); assert.equal(L.gesprekkenStand().lijst[0].laatste.volgnr, 2);
  vangnet(undefined); await wacht(); assert.equal(L.gesprekkenStand().lijst[0].laatste.volgnr, 3);
});
test('versturen mislukt door een hapering van de server: het gaat vanzelf alsnog', async () => {
  await begin(); let keer = 0; stuk = n => n === 'stuur' && ++keer === 1 && STORING;
  await L.stuur(G, { tekst: 'Zullen we Flow kijken?' }); assert.equal(L.berichtenStand(G).berichten.at(-1).status, 'mislukt');
  vangnet(undefined); await wacht(); assert.equal(berichten.at(-1).tekst, 'Zullen we Flow kijken?'); assert.equal(L.berichtenStand(G).berichten.at(-1).status, null);
});
test('blijft het misgaan, dan steeds minder vaak; een gesprek waar je niet meer bij mag vraagt niet steeds opnieuw', async t => {
  await begin(); const echt = Date.now; let extra = 0; t.mock.method(Date, 'now', () => echt() + extra);
  const kwartier = async () => { const n = aantal('berichten'); for (let i = 0; i < 60; i++) { extra += VANGNET_MS; vangnet(G); await wacht(1) } return aantal('berichten') - n };
  stuk = n => n === 'berichten' && STORING; await L.laadBerichten(G); const n = await kwartier(); assert.ok(n >= 8 && n <= 12, `${n} keer in een kwartier, niet 60 keer`);
  stuk = null; extra += 3 * 60e3; vangnet(G); await wacht(); vangnet(G); await wacht(); let keer = 0; stuk = x => x === 'berichten' && ++keer === 1 && STORING; await L.laadBerichten(G);
  extra += 1; vangnet(G); await wacht(); assert.equal(L.berichtenStand(G).fout, null, 'na herstel begint het wachten weer kort');
  stuk = x => x === 'berichten' && { code: 'P0001', message: 'niet-gevonden' }; await L.laadBerichten(G); assert.equal(L.berichtenStand(G).fout, 'niet-gevonden'); assert.equal(await kwartier(), 0);
});
test('staat live niet, dan kijkt een open gesprek elke keer zelf', async () => {
  await begin(); await zetLiveUit(); vangnet(undefined); await wacht(); assert.equal(aantal('berichten'), 0);
  for (let i = 0; i < 3; i++) { vangnet(G); await wacht() } assert.equal(aantal('berichten'), 3);
});
