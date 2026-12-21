// Fase 2, blok S7: chat 1-op-1 (core/gedeeld/chat.js, core/gedeeld/live.js en features/chat/logic.js): versturen staat
// meteen in beeld, opnieuw versturen na een storing geeft geen dubbel bericht, fouten van de server worden niet
// eindeloos herhaald, terugbladeren en bijwerken zonder dubbele, gelezen zonder lus, seintjes, per account.
// Geen netwerk: een nep-Supabase die de serverfuncties van migratie 13 nadoet.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));

const { flags } = await import('../src/flags.js');
flags.accounts = true; flags.vrienden = true; flags.chat = true;
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const C = await import('../src/core/gedeeld/chat.js');
const { leesSein } = await import('../src/core/gedeeld/live.js');
const L = await import('../src/features/chat/logic.js');

const G = '11111111-0000-4000-8000-000000000001';
/** Nep-server: één gesprek met bob, berichten met volgnr; storing = de volgende n verzoeken mislukken door het netwerk. */
function nepServer({ aantal = 0 } = {}) {
  const db = { berichten: [], volgnr: 0, gelezen: 0, aanroepen: [], storing: 0, serverFout: null };
  const nieuw = (id, vanMij, tekst, film_id = null) => {
    db.volgnr += 1;
    db.berichten.push({ id, volgnr: db.volgnr, afzender: vanMij ? 'acc-a' : 'bob', tekst, film_id, created_at: new Date(Date.UTC(2026, 11, 13, 12, 0, db.volgnr)).toISOString(), verwijderd: false });
  };
  for (let i = 1; i <= aantal; i++) nieuw(`00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, i % 2 === 0, 'bericht ' + i);
  const rij = b => ({ id: b.id, volgnr: b.volgnr, van_mij: b.afzender === 'acc-a', gebruikersnaam: b.afzender === 'acc-a' ? 'anna' : 'bob_kijkt',
    weergavenaam: b.afzender === 'acc-a' ? 'Anna' : 'Bob', tekst: b.verwijderd ? null : b.tekst, film_id: b.verwijderd ? null : b.film_id, created_at: b.created_at, verwijderd: b.verwijderd });
  const rpc = async (naam, a) => {
    db.aanroepen.push([naam, a]);
    if (db.storing > 0) { db.storing -= 1; throw new TypeError('Load failed') }
    if (naam === 'open_gesprek') return { data: G, error: null };
    if (naam === 'stuur') {
      if (db.serverFout) return { data: null, error: { code: 'P0001', message: db.serverFout } };
      if (!db.berichten.some(b => b.id === a.id)) nieuw(a.id, true, a.tekst, a.film_id);
      const b = db.berichten.find(x => x.id === a.id);
      return { data: [{ volgnr: b.volgnr, created_at: b.created_at }], error: null };
    }
    if (naam === 'berichten') {
      let lijst = db.berichten.slice();
      if (a.na_volgnr != null) lijst = lijst.filter(b => b.volgnr > a.na_volgnr).slice(0, a.aantal);
      else { if (a.voor_volgnr != null) lijst = lijst.filter(b => b.volgnr < a.voor_volgnr); lijst = lijst.slice(-a.aantal) }
      return { data: lijst.map(rij), error: null };
    }
    if (naam === 'gesprekken') {
      const laatste = db.berichten[db.berichten.length - 1];
      if (!laatste) return { data: [], error: null };
      const ongelezen = db.berichten.filter(b => b.volgnr > db.gelezen && b.afzender !== 'acc-a' && !b.verwijderd).length;
      return { data: [{ id: G, soort: 'twee', gebruikersnaam: 'bob_kijkt', weergavenaam: 'Bob', kan_sturen: true, laatste_volgnr: laatste.volgnr,
        laatste_van_mij: laatste.afzender === 'acc-a', laatste_tekst: laatste.tekst, laatste_film_id: laatste.film_id, laatste_verwijderd: laatste.verwijderd,
        laatste_moment: laatste.created_at, ongelezen, gelezen_tot: db.gelezen, ander_gelezen_tot: 0 }], error: null };
    }
    if (naam === 'gelezen') { db.gelezen = Math.max(db.gelezen, a.volgnr); return { data: true, error: null } }
    if (naam === 'verwijder_bericht') { const b = db.berichten.find(x => x.id === a.id); if (b) b.verwijderd = true; return { data: !!b, error: null } }
    return { data: null, error: { code: 'PGRST202' } };
  };
  return { db, nieuw, client: { rpc } };
}
const wacht = (ms = 5) => new Promise(r => setTimeout(r, ms));
L.SEIN.bundelMs = 1;   // in de tests niet echt wachten
let wijzigingen = 0;
L.opWijziging(() => { wijzigingen += 1 });
function opnieuw(opts) { const s = nepServer(opts); zetClientVoorTest(s.client); L.vergeetChat(); wijzigingen = 0; return s }
const aantalAanroepen = (s, naam) => s.db.aanroepen.filter(x => x[0] === naam).length;

test('rijen van de server → berichten en gesprekken voor de app', () => {
  const b = C.naarBericht({ id: 'x', volgnr: '7', van_mij: true, tekst: null, film_id: '550', created_at: '2026-12-13T12:00:00Z', verwijderd: false });
  assert.deepEqual([b.volgnr, b.vanMij, b.tekst, b.filmId, b.moment], [7, true, '', 550, Date.parse('2026-12-13T12:00:00Z')]);
  const g = C.naarGesprek({ id: G, soort: 'twee', gebruikersnaam: null, kan_sturen: false, ongelezen: 2, laatste_volgnr: 3, laatste_moment: '2026-12-13T12:00:00Z' });
  assert.equal(g.gebruikersnaam, null, 'verwijderd account: geen naam');
  assert.deepEqual([g.kanSturen, g.ongelezen, g.laatste.volgnr], [false, 2, 3]);
});

test('tekst controleren: spaties weg, leeg en te lang niet', () => {
  assert.deepEqual(L.controleer('  hoi  '), { tekst: 'hoi' });
  assert.deepEqual(L.controleer(' \n '), { fout: 'leeg' });
  assert.deepEqual(L.controleer('x'.repeat(2000)), { tekst: 'x'.repeat(2000) });
  assert.deepEqual(L.controleer('x'.repeat(2001)), { fout: 'te-lang' });
  assert.deepEqual(L.controleer('😀'.repeat(2000)).tekst?.length, 4000, 'emoji tellen als één teken');
});

test('versturen: meteen in beeld als "wordt verstuurd", daarna met volgnummer', async () => {
  const s = opnieuw();
  await L.laadBerichten(G);
  const bezig = L.stuur(G, { tekst: ' Hoi Bob ' });
  const b = L.berichtenStand(G).berichten.find(x => x.tekst === 'Hoi Bob');
  assert.equal(b.status, 'bezig', 'meteen in beeld, nog niet aangekomen');
  assert.deepEqual(await bezig, { ok: true });
  assert.equal(b.status, null); assert.equal(b.volgnr, 1);
  assert.equal(s.db.berichten.length, 1);
  assert.ok(wijzigingen >= 2, 'het scherm hoort het');
});

test('versturen terwijl het gesprek nog laadt: het bericht van de server vervangt het wachtende (zelfde id, niet dubbel)', async () => {
  const s = opnieuw();
  const bezig = L.stuur(G, { tekst: 'snel' });
  await bezig;
  await L.laadBerichten(G);
  const st = L.berichtenStand(G);
  assert.equal(st.berichten.filter(x => x.tekst === 'snel').length, 1);
  assert.ok(!st.berichten[0].status, 'niet meer "wordt verstuurd"');
  assert.equal(s.db.berichten.length, 1);
});

test('storing: "niet verstuurd", en zodra het internet terug is opnieuw met hetzelfde id (nooit dubbel)', async () => {
  const s = opnieuw();
  await L.laadBerichten(G);
  s.db.storing = 1;
  const r = await L.stuur(G, { tekst: 'door de tunnel' });
  assert.ok(r.fout);
  const b = L.berichtenStand(G).berichten.find(x => x.tekst === 'door de tunnel');
  assert.equal(b.status, 'mislukt');
  L.verstuurWachtende(); await wacht();
  assert.equal(b.status, null, 'nu verstuurd');
  L.verstuurWachtende(); await wacht();
  const ids = s.db.aanroepen.filter(x => x[0] === 'stuur').map(x => x[1].id);
  assert.ok(ids.length >= 2 && ids.every(id => id === b.id), 'altijd hetzelfde id');
  assert.equal(s.db.berichten.length, 1, 'geen dubbel bericht');
});

test('fout van de server (geen vriend meer, te snel): niet vanzelf opnieuw', async () => {
  const s = opnieuw();
  await L.laadBerichten(G);
  s.db.serverFout = 'kan-niet-sturen';
  assert.deepEqual(await L.stuur(G, { tekst: 'hallo?' }), { fout: 'kan-niet-sturen' });
  assert.equal(L.infoVan(G).kanSturen, false, 'het invoerveld gaat dicht');
  const voor = aantalAanroepen(s, 'stuur');
  L.verstuurWachtende(); await wacht();
  assert.equal(aantalAanroepen(s, 'stuur'), voor, 'geen nieuwe poging');
  s.db.serverFout = null;
  const b = L.berichtenStand(G).berichten.find(x => x.tekst === 'hallo?');
  assert.deepEqual(await L.opnieuw(G, b.id), { ok: true }, 'met de knop kan het wel');
});

test('terugbladeren en bijwerken: alles één keer, op volgorde', async () => {
  const s = opnieuw({ aantal: 120 });
  await L.laadBerichten(G);
  let st = L.berichtenStand(G);
  assert.equal(st.berichten.length, C.PER_PAGINA); assert.equal(st.meer, true);
  await L.meerBerichten(G); await L.meerBerichten(G); await L.meerBerichten(G);
  st = L.berichtenStand(G);
  assert.equal(st.berichten.length, 120); assert.equal(st.meer, false);
  assert.deepEqual(st.berichten.map(b => b.volgnr), Array.from({ length: 120 }, (_, i) => i + 1));
  s.nieuw('n1', false, 'nieuw van bob'); s.nieuw('n2', false, 'en nog een');
  L.opSein({ soort: 'bericht', gesprek: G, volgnr: 122 }); await wacht();
  st = L.berichtenStand(G);
  assert.equal(st.berichten.length, 122);
  assert.equal(new Set(st.berichten.map(b => b.id)).size, 122, 'niets dubbel');
  assert.equal(s.db.aanroepen.filter(x => x[0] === 'berichten').at(-1)[1].na_volgnr, 120, 'alleen wat na het laatste kwam');
});

test('seintje terwijl het gesprek nog laadt: daarna nog één ronde, het tweede bericht valt niet weg', async () => {
  const s = opnieuw({ aantal: 3 });
  await L.laadBerichten(G);
  s.nieuw('n1', false, 'eerste snelle');
  const bezig = L.laadBerichten(G);            // haalt nu 'eerste snelle' op
  s.nieuw('n2', false, 'tweede snelle');        // komt binnen terwijl dat nog loopt
  L.opSein({ soort: 'bericht', gesprek: G, volgnr: 5 });
  await bezig; await wacht(10);
  assert.deepEqual(L.berichtenStand(G).berichten.map(b => b.tekst).slice(-2), ['eerste snelle', 'tweede snelle']);
});

test('seintjes vlak na elkaar: de gesprekkenlijst één keer ophalen; tijdens het laden onthouden', async () => {
  const s = opnieuw({ aantal: 2 });
  L.SEIN.bundelMs = 15;
  L.opSein({ soort: 'bericht', gesprek: G, volgnr: 3 }); L.opSein({ soort: 'gelezen', gesprek: G, volgnr: 2 }); L.opSein({ soort: 'gelezen', gesprek: G, volgnr: 3 });
  await wacht(40);
  assert.equal(aantalAanroepen(s, 'gesprekken'), 1, 'drie seintjes, één keer de lijst');
  L.SEIN.bundelMs = 1;
  const bezig = L.laadGesprekken({ opnieuw: true });
  L.laadGesprekken({ opnieuw: true });          // tijdens het laden: niet kwijt, daarna nog één keer
  await bezig; await wacht(10);
  assert.equal(aantalAanroepen(s, 'gesprekken'), 3);
});

test('gelezen: één keer doorgeven, geen lus; ongelezen naar 0', async () => {
  const s = opnieuw({ aantal: 3 });
  await L.laadGesprekken({ opnieuw: true });
  assert.equal(L.ongelezenTotaal(), 2);
  await L.laadBerichten(G);
  await L.markeerGelezen(G); await L.markeerGelezen(G); await L.markeerGelezen(G);
  assert.equal(aantalAanroepen(s, 'gelezen'), 1);
  assert.equal(s.db.gelezen, 3);
  assert.equal(L.ongelezenTotaal(), 0);
});

test('verwijderen: eigen bericht wordt leeg; seintje van een ander verwijdert ook in beeld', async () => {
  const s = opnieuw({ aantal: 4 });
  await L.laadBerichten(G);
  const eigen = L.berichtenStand(G).berichten.find(b => b.vanMij);
  const vanBob = L.berichtenStand(G).berichten.find(b => !b.vanMij);
  assert.deepEqual(await L.verwijder(G, vanBob.id), { fout: 'ongeldig' }, 'niet van een ander');
  assert.deepEqual(await L.verwijder(G, eigen.id), { ok: true });
  assert.equal(eigen.verwijderd, true); assert.equal(eigen.tekst, '');
  L.opSein({ soort: 'verwijderd', gesprek: G, volgnr: vanBob.volgnr });
  assert.equal(vanBob.verwijderd, true);
  assert.equal(s.db.berichten.find(b => b.id === eigen.id).verwijderd, true);
});

test('seintjes lezen: alleen geldige vorm', () => {
  assert.deepEqual(leesSein({ event: 'bericht', payload: { g: G, v: 5, id: 'x' } }), { soort: 'bericht', gesprek: G, volgnr: 5 });
  assert.equal(leesSein({ event: 'iets', payload: { g: G, v: 5 } }), null);
  assert.equal(leesSein({ event: 'bericht', payload: { g: 5, v: 5 } }), null);
  assert.equal(leesSein({ event: 'gelezen', payload: { g: G } }), null);
  assert.equal(leesSein(null), null);
});

test('per account: een ander account begint leeg; chat alleen met de vlaggen en een account', async () => {
  opnieuw({ aantal: 2 });
  await L.laadBerichten(G);
  assert.equal(L.berichtenStand(G).berichten.length, 2);
  mem.set('kb-account', JSON.stringify({ id: 'acc-b' }));
  assert.equal(L.berichtenStand(G).stand, 'laden', 'niet de berichten van A');
  mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));
  assert.equal(L.chatAan(), true);
  flags.chat = false; assert.equal(L.chatAan(), false);
  flags.chat = true; mem.delete('kb-account'); assert.equal(L.chatAan(), false);
  mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));
});
