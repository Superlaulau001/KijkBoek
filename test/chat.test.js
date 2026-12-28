// Fase 2, blok S7: chat 1-op-1 (core/gedeeld/chat.js, core/gedeeld/live.js en features/chat/logic.js): versturen staat
// meteen in beeld, opnieuw versturen na een storing geeft geen dubbel bericht, fouten van de server worden niet
// eindeloos herhaald, terugbladeren en bijwerken zonder dubbele, gelezen zonder lus, seintjes, per account.
// Geen netwerk: een nep-Supabase die de serverfuncties van migratie 13 nadoet.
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
function opnieuw(opts) { const s = nepServer(opts); zetClientVoorTest(s.client); L.vergeetChat(); leegToestel(); wijzigingen = 0; return s }
/** Het eerstvolgende antwoord op `naam` blijft hangen tot los(); klaar = de server heeft geantwoord (met hoe het er toen uitzag). */
function houdVast(s, naam) {
  const echt = s.client.rpc; let los, gevraagd;
  const poort = new Promise(r => { los = r }), klaar = new Promise(r => { gevraagd = r });
  s.client.rpc = async (n, a) => { const r = await echt(n, a); if (n === naam && gevraagd) { gevraagd(); gevraagd = null; await poort } return r };
  return { los, klaar };
}
const nummers = () => L.berichtenStand(G).berichten.map(b => b.volgnr);
const sein = (volgnr, soort = 'bericht') => L.opSein({ soort, gesprek: G, volgnr });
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

// ---------- de grote controle van december 2026 ----------
test('tegelijk typen: het bericht van de ander van vlak vóór dat van jou valt niet weg, en wordt niet ongezien gelezen', async () => {
  const s = opnieuw({ aantal: 3 });
  await L.laadBerichten(G);
  s.nieuw('n4', false, 'van Bob, net eerder');   // nummer 4: het seintje is nog onderweg
  await L.stuur(G, { tekst: 'van mij' });         // nummer 5
  assert.deepEqual(nummers(), [1, 2, 3, 5]);
  await L.markeerGelezen(G);
  assert.equal(s.db.gelezen, 3, 'gelezen tot wat je echt hebt, niet tot je eigen bericht');
  sein(4); await wacht(10);
  assert.deepEqual(nummers(), [1, 2, 3, 4, 5]);
  await L.markeerGelezen(G); assert.equal(s.db.gelezen, 5);
});

test('seintjes in omgekeerde volgorde: allebei de berichten staan er', async () => {
  const s = opnieuw({ aantal: 3 });
  await L.laadBerichten(G);
  s.nieuw('n4', false, 'vier'); const vier = s.db.berichten.pop(); s.nieuw('n5', false, 'vijf');   // 5 is op de server eerder klaar dan 4
  sein(5); await wacht(10); assert.deepEqual(nummers(), [1, 2, 3, 5]);
  s.db.berichten.splice(3, 0, vier); sein(4); await wacht(10);
  assert.deepEqual(nummers(), [1, 2, 3, 4, 5]);
});

test('een seintje tijdens de allereerste lading: ook dat bericht komt erbij, en wie wacht krijgt alles', async () => {
  const s = opnieuw({ aantal: 3 }), vast = houdVast(s, 'berichten'), bezig = L.laadBerichten(G);
  await vast.klaar; s.nieuw('n4', false, 'net te laat'); sein(4);
  assert.equal(L.berichtenStand(G).stand, 'laden');
  vast.los(); await bezig;
  assert.deepEqual(nummers(), [1, 2, 3, 4]); assert.equal(L.berichtenStand(G).laadt, false, 'klaar: nu mag de streep erbij');
});

test('je bericht komt aan terwijl er nog een ouder antwoord onderweg is, waar het niet in staat: het blijft gewoon staan', async () => {
  const s = opnieuw({ aantal: 3 }); await L.laadBerichten(G); const v = houdVast(s, 'berichten'), klaar = L.laadBerichten(G); await v.klaar;
  assert.equal((await L.stuur(G, { tekst: 'Hoi' })).ok, true); v.los(); await klaar; assert.deepEqual(nummers(), [1, 2, 3, 4]); await L.laadBerichten(G); assert.deepEqual(nummers(), [1, 2, 3, 4]);
});

test('terug in de app: wat intussen verwijderd is staat er niet meer, het nieuwste staat er meteen, en er zit nooit een gat in het gesprek', async () => {
  const s = opnieuw({ aantal: 10 });
  await L.laadBerichten(G);
  s.db.berichten[8].verwijderd = true;
  L.werkBij(G); await wacht(10);
  const b = L.berichtenStand(G).berichten.find(x => x.volgnr === 9); assert.deepEqual([b.verwijderd, b.tekst], [true, '']);
  const n = 10 + 2 * C.PER_PAGINA + 5; for (let i = 11; i <= n; i++) s.nieuw('x' + i, false, 'x' + i);   // meer dan twee pagina's gemist
  const reeks = (van, tot) => Array.from({ length: tot - van + 1 }, (_, i) => van + i);
  L.werkBij(G); await wacht(20); assert.deepEqual(nummers(), reeks(n - C.PER_PAGINA + 1, n), 'opnieuw vanaf het nieuwste');
  while (L.berichtenStand(G).meer) await L.meerBerichten(G);
  assert.deepEqual(nummers(), reeks(1, n), 'en wat ervoor kwam sluit daarop aan');
});

test('de server is teruggezet naar een backup terwijl het gesprek openstaat: wat er niet meer is verdwijnt, en nieuwe berichten zie je gewoon', async () => {
  const teksten = () => L.berichtenStand(G).berichten.map(b => (b.volgnr ?? '-') + ':' + b.tekst), terug = (s, n) => { s.db.berichten = s.db.berichten.slice(0, n); s.db.volgnr = n; s.db.gelezen = Math.min(s.db.gelezen, n) };
  const s = opnieuw({ aantal: 10 }); await L.laadGesprekken(); await L.laadBerichten(G); await L.markeerGelezen(G); assert.equal(s.db.gelezen, 10);
  s.db.storing = 1; await L.stuur(G, { tekst: 'nog niet weg' });   // staat klaar om te versturen
  terug(s, 5); L.werkBij(G); await wacht(10); assert.deepEqual(teksten(), ['1:bericht 1', '2:bericht 2', '3:bericht 3', '4:bericht 4', '5:bericht 5', '-:nog niet weg']);
  s.nieuw('n6', false, 'nieuw na de backup'); L.opSein({ soort: 'bericht', gesprek: G, volgnr: 6 }); await wacht(10);
  assert.ok(teksten().includes('6:nieuw na de backup')); await L.markeerGelezen(G); assert.equal(s.db.gelezen, 6, 'en als gelezen gemeld');
  terug(s, 4); for (const i of [5, 6, 7]) s.nieuw('t' + i, false, 'anders ' + i);   // er kwam meteen weer evenveel bij: dezelfde nummers, andere berichten
  L.werkBij(G); await wacht(10); assert.deepEqual(teksten().slice(3, 7), ['4:bericht 4', '5:anders 5', '6:anders 6', '7:anders 7']);
});

test('verwijderd terwijl het gesprek nog laadt: de tekst die al onderweg was, blijft niet staan', async () => {
  const s = opnieuw({ aantal: 3 }), vast = houdVast(s, 'berichten'), bezig = L.laadBerichten(G); await vast.klaar;
  s.db.berichten[2].verwijderd = true; sein(3, 'verwijderd'); vast.los(); await bezig;
  const b = L.berichtenStand(G).berichten[2]; assert.deepEqual([b.verwijderd, b.tekst], [true, '']);
});

test('drie berichten in de tunnel: ze gaan in de volgorde waarin je ze typte, en een nieuw bericht gaat niet voor', async () => {
  const s = opnieuw(); await L.laadBerichten(G);
  s.db.storing = 3; await Promise.all(['een', 'twee', 'drie'].map(tekst => L.stuur(G, { tekst })));
  assert.ok(L.berichtenStand(G).berichten.every(b => b.status === 'mislukt'));
  s.db.storing = 0; assert.deepEqual(await L.stuur(G, { tekst: 'vier' }), { ok: true });
  assert.deepEqual(s.db.berichten.map(b => b.tekst), ['een', 'twee', 'drie', 'vier']);
  assert.deepEqual(L.berichtenStand(G).berichten.map(b => b.tekst), ['een', 'twee', 'drie', 'vier']);
});

test('een bericht dat steeds strandt, houdt de rest niet voor altijd tegen', async () => {
  const s = opnieuw(); await L.laadBerichten(G); const echt = s.client.rpc;
  s.client.rpc = async (n, a) => { if (n === 'stuur' && a.tekst === 'stuk') throw new TypeError('Load failed'); return echt(n, a) };
  for (const tekst of ['stuk', 'a', 'b', 'c']) await L.stuur(G, { tekst });
  assert.deepEqual(s.db.berichten.map(b => b.tekst), ['a', 'b', 'c']);
});

test('uitgelogd of een ander account terwijl er een bericht wacht: het gaat nooit onder die naam weg', async () => {
  const s = opnieuw(); await L.laadBerichten(G);
  const vast = houdVast(s, 'stuur'), een = L.stuur(G, { tekst: 'een' }), twee = L.stuur(G, { tekst: 'twee' }); await vast.klaar;
  mem.set('kb-account', JSON.stringify({ id: 'acc-b' })); vast.los(); await een; await twee;
  assert.deepEqual(s.db.berichten.map(b => b.tekst), ['een']); assert.equal(L.berichtenStand(G).stand, 'laden', 'het andere account begint leeg');
  mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));
});

test('een bericht dat niet verstuurd leek weghalen: ook op de server, want het kan toch zijn aangekomen', async () => {
  const s = opnieuw(); await L.laadBerichten(G); const echt = s.client.rpc;
  s.client.rpc = async (n, a) => { const r = await echt(n, a); if (n === 'stuur') throw new TypeError('Load failed'); return r };   // aangekomen, antwoord kwijt
  await L.stuur(G, { tekst: 'toch niet' }); s.client.rpc = echt;
  const b = L.berichtenStand(G).berichten[0]; assert.equal(b.status, 'mislukt');
  assert.deepEqual(await L.verwijder(G, b.id), { ok: true }); await wacht();
  assert.equal(L.berichtenStand(G).berichten.length, 0); assert.equal(s.db.berichten[0].verwijderd, true);
});

test('haal je het offline weg, dan gaat dat weghalen ook mee zodra het internet terug is, en komt de tekst intussen niet terug', async () => {
  const s = opnieuw({ aantal: 1 }); await L.laadBerichten(G); await L.laadGesprekken(); const echt = s.client.rpc; let net = false;
  s.client.rpc = async (n, a) => { if (n === 'stuur') await echt(n, a); if (!net) throw new TypeError('Load failed'); return echt(n, a) };   // het bericht komt aan, het antwoord niet
  await L.stuur(G, { tekst: 'Oeps, verkeerde persoon' }); const b = L.berichtenStand(G).berichten.at(-1);
  assert.deepEqual(await L.verwijder(G, b.id), { ok: true }); await wacht(); assert.equal(s.db.berichten.at(-1).verwijderd, false, 'nog bij de ander');
  assert.equal(L.misteIets(), true, 'het vangnet probeert het ook'); net = true;
  const vast = houdVast(s, 'verwijder_bericht'); L.werkBij(G); L.verstuurWachtende(); await wacht(20);
  assert.deepEqual(L.berichtenStand(G).berichten.map(x => [x.volgnr, x.tekst, x.verwijderd]), [[1, 'bericht 1', false], [2, '', true]], 'het antwoord van de server kan nog van vóór het weghalen zijn');
  vast.los(); await wacht(); assert.equal(s.db.berichten.at(-1).verwijderd, true); assert.equal(L.misteIets(), false);
  const n = aantalAanroepen(s, 'verwijder_bericht'); L.verstuurWachtende(); await wacht(); assert.equal(aantalAanroepen(s, 'verwijder_bericht'), n, 'één keer is genoeg');
  const m = aantalAanroepen(s, 'gesprekken'); await L.laadGesprekken(); assert.equal(aantalAanroepen(s, 'gesprekken'), m + 1, 'de lijst met gesprekken kan de tekst nog hebben');
});

test("een 'gelezen' die niet aankwam, gaat alsnog zodra het internet terug is", async () => {
  const s = opnieuw({ aantal: 3 }); await L.laadGesprekken(); await L.laadBerichten(G);
  s.db.storing = 1; await L.markeerGelezen(G); assert.equal(s.db.gelezen, 0);
  L.verstuurWachtende(); await wacht(); assert.equal(s.db.gelezen, 3);
});

test('geen internet: niet bij elke keer tekenen opnieuw vragen, wel als je erom vraagt', async () => {
  const s = opnieuw({ aantal: 2 }); s.db.storing = 1;
  await L.laadGesprekken(); assert.equal(L.gesprekkenStand().stand, 'fout');
  await L.laadGesprekken(); await L.laadGesprekken({ eerste: true }); assert.equal(aantalAanroepen(s, 'gesprekken'), 1);
  await L.laadGesprekken({ opnieuw: true }); assert.equal(L.gesprekkenStand().stand, 'ok');
});

test('wat je nog niet stuurde blijft per gesprek staan; een zin erbij komt erachter, en niet twee keer', async () => {
  const K = await import('../src/features/chat/concept.js');
  K.zetConcept('g1', 'Zullen we'); assert.equal(K.conceptVan('g1'), 'Zullen we'); assert.equal(K.conceptVan('g2'), '');
  assert.equal(K.voegConceptToe('g1', 'Flow kijken?'), 'Zullen we Flow kijken?'); assert.equal(K.voegConceptToe('g1', 'Flow kijken?'), 'Zullen we Flow kijken?');
  K.zetConcept('g1', ''); assert.equal(K.conceptVan('g1'), ''); K.zetConcept('g2', 'x'); K.vergeetConcepten(); assert.equal(K.conceptVan('g2'), '');
});
