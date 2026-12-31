// Fase 2, blok S2: vriendschappen en blokkades. De serverlaag (core/gedeeld/vrienden.js) met een nep-Supabase die zich
// gedraagt als de functies van migratie 9, en de logica achter de Vrienden-tab (features/vrienden/echt-logic.js).
// Geen netwerk.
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
flags.accounts = true; flags.vrienden = true;
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const P = await import('../src/core/gedeeld/profiel.js');
const V = await import('../src/core/gedeeld/vrienden.js');
const L = await import('../src/features/vrienden/echt-logic.js');

// ---------- nep-Supabase: ik ben film_fan; zoals de server (migratie 9) ----------
const serverFout = message => ({ data: null, error: { code: 'P0001', message } });
function nepClient({ profiel = true } = {}) {
  const mensen = { bob_kijkt: 'Bob', carla_c: 'Carla', dirk_d: 'Dirk', anna_b: 'Anna' };
  const codes = { dddd2222: 'dirk_d' };
  const db = {
    aanroepen: [], args: [],
    rel: new Map([['carla_c', 'binnen'], ['bob_kijkt', 'vrienden']]),   // naam → status vanuit mij gezien
    blok: new Set()
  };
  const rij = (n, status) => ({ gebruikersnaam: n, weergavenaam: mensen[n], status, sinds: '2026-12-01T10:00:00Z' });
  const c = {
    db,
    from: () => ({ select: () => ({ maybeSingle: async () => ({ data: profiel ? { gebruikersnaam: 'film_fan', code: 'aaaa2222' } : null, error: null }) }) }),
    rpc: async (naam, args = {}) => {
      db.aanroepen.push(naam); db.args.push(args);
      if (naam === 'vrienden') return { data: [...db.rel].map(([n, s]) => rij(n, s)), error: null };
      if (naam === 'zoek_profiel') return { data: Object.keys(mensen).filter(n => n.startsWith(args.tekst) && !db.blok.has(n)).map(n => ({ gebruikersnaam: n, weergavenaam: mensen[n] })), error: null };
      if (naam === 'vraag_vriend') {
        if ('naam' in args === 'code' in args) return serverFout('naam-of-code');
        const n = args.code !== undefined ? codes[args.code] : args.naam;
        if (n === 'film_fan') return serverFout('jezelf');
        if (!mensen[n]) return serverFout('niet-gevonden');
        if (db.blok.has(n)) return serverFout('geblokkeerd');
        const status = db.rel.get(n) === 'binnen' || db.rel.get(n) === 'vrienden' ? 'vrienden' : 'verstuurd';
        db.rel.set(n, status);
        return { data: [{ gebruikersnaam: n, weergavenaam: mensen[n], status }], error: null };
      }
      if (naam === 'accepteer_vriend') {
        if (db.rel.get(args.naam) !== 'binnen') return serverFout('geen-verzoek');
        db.rel.set(args.naam, 'vrienden'); return { data: true, error: null };
      }
      if (naam === 'verwijder_vriend') {   // verwacht: wat de app op het scherm had staan (migratie 51)
        const nu = db.rel.get(args.naam);
        if (args.verwacht && nu && nu !== args.verwacht) return serverFout(nu === 'vrienden' ? 'al-vrienden' : 'geen-verzoek');
        return { data: db.rel.delete(args.naam), error: null };
      }
      if (naam === 'blokkeer') { db.blok.add(args.naam); db.rel.delete(args.naam); return { data: true, error: null } }
      if (naam === 'deblokkeer') return { data: db.blok.delete(args.naam), error: null };
      if (naam === 'geblokkeerden') return { data: [...db.blok].map(n => ({ gebruikersnaam: n, weergavenaam: mensen[n], sinds: '2026-12-12T10:00:00Z' })), error: null };
      return { data: null, error: { code: 'PGRST202', message: 'bestaat niet' } };
    }
  };
  return c;
}
const opnieuw = c => { zetClientVoorTest(c); V.vergeetVrienden(); leegToestel(); P.vergeetProfiel(); L.wisZoek() };
const wacht = ms => new Promise(r => setTimeout(r, ms));

test('lijst ophalen: verzoeken eerst, dan verstuurd, dan vrienden', async () => {
  const c = nepClient(); opnieuw(c);
  assert.equal(V.bekendeVrienden(), undefined);
  c.db.rel.set('dirk_d', 'verstuurd');
  const r = await V.laadVrienden();
  assert.deepEqual(r.lijst.map(p => p.gebruikersnaam + ':' + p.status), ['carla_c:binnen', 'dirk_d:verstuurd', 'bob_kijkt:vrienden']);
  assert.equal(V.relatieMet('@Bob_Kijkt').status, 'vrienden', 'relatie op naam, met @ en hoofdletters');
});

test('verzoek op naam of code: de server krijgt precies één van de twee, netjes gemaakt', async () => {
  const c = nepClient(); opnieuw(c); await V.laadVrienden();
  const r = await V.vraagVriend({ naam: ' @Anna_B ' });
  assert.equal(r.persoon.status, 'verstuurd');
  assert.deepEqual(c.db.args.at(-1), { naam: 'anna_b' });
  assert.equal(V.relatieMet('anna_b').status, 'verstuurd', 'meteen in de lijst');
  const k = await V.vraagVriend({ code: 'dddd-2222' });
  assert.deepEqual(c.db.args.at(-1), { code: 'dddd2222' });
  assert.equal(k.persoon.weergavenaam, 'Dirk', 'bij een code zie je aan wie je het stuurde');
  assert.deepEqual(await V.vraagVriend({ naam: 'film_fan' }), { fout: 'jezelf' });
  assert.deepEqual(await V.vraagVriend({ naam: 'niemand' }), { fout: 'niet-gevonden' });
});

test('wederzijds: wie jou al vroeg, terugvragen = meteen vrienden', async () => {
  const c = nepClient(); opnieuw(c); await V.laadVrienden();
  const r = await V.vraagVriend({ naam: 'carla_c' });
  assert.equal(r.persoon.status, 'vrienden');
  assert.deepEqual(L.groepen(V.bekendeVrienden()).binnen, [], 'geen open verzoek meer');
});

test('accepteren, weigeren en ontvrienden werken de lijst meteen bij', async () => {
  const c = nepClient(); opnieuw(c); await V.laadVrienden();
  assert.ok((await V.accepteerVriend('carla_c')).ok);
  assert.equal(V.relatieMet('carla_c').status, 'vrienden');
  assert.deepEqual(await V.accepteerVriend('bob_kijkt'), { fout: 'geen-verzoek' }, 'al vrienden: geen verzoek');
  assert.ok((await V.verwijderVriend('bob_kijkt')).ok);
  assert.equal(V.relatieMet('bob_kijkt'), undefined);
});

test('intrekken of weigeren terwijl jullie net vrienden werden: de vriendschap blijft', async () => {
  const c = nepClient(); c.db.rel.set('dirk_d', 'verstuurd'); opnieuw(c); await V.laadVrienden();
  c.db.rel.set('dirk_d', 'vrienden'); c.db.rel.set('carla_c', 'vrienden');   // Dirk zei net ja, en Carla accepteerde je op je andere toestel
  assert.deepEqual(await L.trekIn('dirk_d'), { fout: 'al-vrienden' }); assert.deepEqual(c.db.args.at(-1), { naam: 'dirk_d', verwacht: 'verstuurd' });
  assert.deepEqual(await L.weiger('carla_c'), { fout: 'al-vrienden' }); assert.deepEqual(c.db.args.at(-1), { naam: 'carla_c', verwacht: 'binnen' });
  assert.deepEqual([c.db.rel.get('dirk_d'), c.db.rel.get('carla_c')], ['vrienden', 'vrienden']);
  assert.ok((await L.ontvriend('dirk_d')).ok, 'ontvrienden bedoel je wel'); assert.deepEqual(c.db.args.at(-1), { naam: 'dirk_d' }); assert.equal(c.db.rel.has('dirk_d'), false);
  c.db.rel.set('anna_b', 'verstuurd'); assert.ok((await L.trekIn('anna_b')).ok, 'een verzoek dat er nog is'); assert.equal(c.db.rel.has('anna_b'), false);
});

test('de server deed niets (onze lijst loopt achter): dan zeggen we ook niet dat het gelukt is', async () => {
  const c = nepClient(); opnieuw(c); await V.laadVrienden(); await V.laadGeblokkeerden(); c.db.blok.add('dirk_d'); await V.laadGeblokkeerden();
  c.db.rel.clear(); c.db.blok.clear();   // op je andere toestel deed je dit al, of ze heten intussen anders
  assert.deepEqual(await L.ontvriend('bob_kijkt'), { fout: 'lijst-oud' }); assert.deepEqual(await V.deblokkeer('dirk_d'), { fout: 'lijst-oud' });
  assert.deepEqual([V.relatieMet('bob_kijkt').status, V.bekendeGeblokkeerden().length], ['vrienden', 1], 'wat er nu echt is, moet de lijst zeggen');
  assert.deepEqual(await L.weiger('carla_c'), { fout: 'geen-verzoek' }); assert.deepEqual(await L.trekIn('carla_c'), { fout: 'geen-verzoek' });
});

test('de lijst vertelt wie er vriend werd, en wie niet meer', async () => {
  const c = nepClient(); c.db.rel.set('dirk_d', 'verstuurd'); opnieuw(c);
  assert.deepEqual((await V.laadVrienden()).anders, [], 'de eerste keer valt er niets te vergelijken');
  c.db.rel.set('dirk_d', 'vrienden'); c.db.rel.delete('bob_kijkt'); c.db.rel.set('anna_b', 'binnen');
  assert.deepEqual((await V.laadVrienden()).anders.sort(), ['bob_kijkt', 'dirk_d'], 'een nieuw verzoek telt niet: daardoor mag je niets anders zien');
  assert.deepEqual((await V.laadVrienden()).anders, []);
});

test('blokkeren haalt iemand uit de lijst en zet hem bij de geblokkeerden; deblokkeren weer weg', async () => {
  const c = nepClient(); opnieuw(c); await V.laadVrienden(); await V.laadGeblokkeerden();
  assert.deepEqual(V.bekendeGeblokkeerden(), []);
  assert.ok((await V.blokkeer('bob_kijkt', 'Bob')).ok);
  assert.equal(V.relatieMet('bob_kijkt'), undefined, 'vriendschap weg');
  assert.deepEqual(V.bekendeGeblokkeerden().map(p => p.weergavenaam), ['Bob']);
  assert.equal(L.persoon('bob_kijkt').weergavenaam, 'Bob', 'naam ook bekend uit de geblokkeerden (melding bij deblokkeren)');
  assert.deepEqual(await V.vraagVriend({ naam: 'bob_kijkt' }), { fout: 'geblokkeerd' });
  assert.ok((await V.deblokkeer('bob_kijkt')).ok);
  assert.deepEqual(V.bekendeGeblokkeerden(), []);
  assert.equal(V.relatieMet('bob_kijkt'), undefined, 'na deblokkeren geen vrienden meer');
});

test('fouten: offline en een server zonder migratie 9', async () => {
  zetClientVoorTest({ rpc: async () => { throw new TypeError('Load failed') } }); V.vergeetVrienden(); leegToestel();
  const offline = { client: { rpc: async () => { throw new TypeError('Load failed') } }, foutSoort: () => 'offline' };
  assert.deepEqual(await V.laadVrienden(offline), { fout: 'offline' });
  const oud = { client: { rpc: async () => ({ data: null, error: { code: 'PGRST202' } }) } };
  assert.deepEqual(await V.laadVrienden(oud), { fout: 'niet-beschikbaar' });
});

test('het geheugen hoort bij het account', async () => {
  opnieuw(nepClient()); await V.laadVrienden();
  assert.ok(V.bekendeVrienden());
  mem.set('kb-account', JSON.stringify({ id: 'acc-b' }));
  assert.equal(V.bekendeVrienden(), undefined, 'ander account: niet de vrienden van A tonen');
  mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));
});

test('tab: laden → ok in drie groepen; zonder profiel geen eindeloos laden', async () => {
  const c = nepClient(); opnieuw(c);
  assert.equal(L.tabStand().stand, 'laden');
  let klaar = 0; L.laadAlsNodig(() => klaar++); await wacht(5);
  const s = L.tabStand();
  assert.equal(s.stand, 'ok'); assert.equal(klaar, 1);
  assert.deepEqual([s.binnen.length, s.verstuurd.length, s.vrienden.length], [1, 0, 1]);
  L.laadAlsNodig(() => klaar++); await wacht(5);
  assert.equal(klaar, 1, 'net opgehaald: niet nog eens');

  const z = nepClient({ profiel: false }); opnieuw(z);
  L.laadAlsNodig(() => klaar++); await wacht(5);
  assert.equal(L.tabStand().stand, 'geen-profiel');
  const voor = z.db.aanroepen.length;
  for (let i = 0; i < 3; i++) { L.laadAlsNodig(() => klaar++); await wacht(2) }
  assert.equal(z.db.aanroepen.length, voor, 'geen profiel: niet steeds opnieuw vragen');
  assert.ok(!z.db.aanroepen.includes('vrienden'), 'zonder profiel de lijst niet ophalen');
});

test('Vrienden en Profiel vragen tegelijk: één keer ophalen, en allebei horen ze het. Ook als er bij de eerste iets misgaat', async t => {
  const c = nepClient(); opnieuw(c); L.vergeetEcht(); t.mock.method(console, 'error', () => {}); const gehoord = [];
  const tab = () => gehoord.push('tab'), stuk = () => { gehoord.push('stuk'); throw new Error('tekenen mislukt') };
  L.laadAlsNodig(stuk); L.laadAlsNodig(tab); L.laadAlsNodig(tab); assert.deepEqual(gehoord, []); await wacht(5);
  assert.deepEqual(gehoord, ['stuk', 'tab'], 'dezelfde functie één keer'); assert.equal(c.db.aanroepen.filter(a => a === 'vrienden').length, 1);
  L.laadBlok(stuk); L.laadBlok(tab); await wacht(5); assert.deepEqual(gehoord.slice(2), ['stuk', 'tab']);
  L.laadAlsNodig(tab); await wacht(5); assert.equal(gehoord.length, 4, 'er was niets nodig: dan ook geen seintje');
});

test('tab: zoeken tijdens het typen (alleen het laatste antwoord telt), met de relatie erbij', async () => {
  const c = nepClient(); opnieuw(c); await V.laadVrienden();
  const gezien = [];
  L.zoek('', z => gezien.push(z.stand));
  L.zoek('b', z => gezien.push(z.stand));
  L.zoek('bo', z => gezien.push(z.stand), { wacht: 5 });
  L.zoek('@bob', z => gezien.push(z.lijst ? z.stand + ':' + z.lijst.map(p => p.status).join() : z.stand), { wacht: 5 });
  await wacht(30);
  assert.deepEqual(gezien, ['leeg', 'kort', 'bezig', 'bezig', 'ok:vrienden']);
  assert.equal(c.db.aanroepen.filter(a => a === 'zoek_profiel').length, 1, 'één vraag naar de server, niet per letter');
  assert.equal(L.persoon('bob_kijkt').weergavenaam, 'Bob');
  L.zoek('an', () => {}, { wacht: 1 }); await wacht(10);
  assert.deepEqual(L.persoon('anna_b'), { gebruikersnaam: 'anna_b', weergavenaam: 'Anna', status: null }, 'uit de zoekresultaten');
  await V.vraagVriend({ naam: 'anna_b' });
  assert.equal(L.zoekStand().lijst[0].status, 'verstuurd', 'zoekresultaat volgt de lijst');
  L.zoek('bo', () => {}, { wacht: 1 }); await wacht(10);
  assert.ok(L.zoekStand().lijst.some(p => p.gebruikersnaam === 'bob_kijkt'));
  const verder = q => { const uit = []; L.zoek(q, z => uit.push([z.stand, (z.lijst || []).map(p => p.gebruikersnaam)]), { wacht: 1 }); return uit };
  const bob = verder('@BOB'); assert.deepEqual(bob, [['bezig', ['bob_kijkt']]], 'wie nog past, blijft staan tot het antwoord er is'); await wacht(10); assert.equal(bob.at(-1)[0], 'ok'); assert.deepEqual(verder('bobx'), [['bezig', []]], 'wie niet meer past, is meteen weg');
  L.zoek('bo', () => {}, { wacht: 1 }); await wacht(10);
  await L.blokkeerPersoon('bob_kijkt', 'Bob');
  assert.ok(!L.zoekStand().lijst.some(p => p.gebruikersnaam === 'bob_kijkt'), 'geblokkeerd: weg uit de zoekresultaten');
});

test('code invullen: eerst zelf de vorm controleren', async () => {
  const c = nepClient(); opnieuw(c);
  assert.deepEqual(await L.vraagMetCode('abc'), { fout: 'code-vorm' });
  assert.equal(c.db.aanroepen.length, 0, 'niets naar de server bij een fout die de app zelf ziet');
  assert.equal((await L.vraagMetCode(' DDDD-2222 ')).persoon.gebruikersnaam, 'dirk_d');
});

test('echt aan alleen met de vlag en een account', () => {
  flags.vrienden = false; assert.equal(L.echtAan(), false);
  flags.vrienden = true; assert.equal(L.echtAan(), true);
  mem.delete('kb-account'); assert.equal(L.echtAan(), false);
  mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));
});

// ---------- de grote controle van december 2026 ----------
/** Het eerstvolgende antwoord op `fn` blijft hangen tot los(), met hoe het er toen uitzag. */
function houdVast(c, fn) {
  const echt = c.rpc; let los, gevraagd; const poort = new Promise(r => { los = r }), klaar = new Promise(r => { gevraagd = r });
  c.rpc = async (n, a) => { const r = await echt(n, a); if (n === fn && gevraagd) { gevraagd(); gevraagd = null; await poort } return r };
  return { los, klaar };
}
test('accepteer of blokkeer je iemand terwijl de lijst nog onderweg is, dan wint wat jij deed', async () => {
  const c = nepClient(); opnieuw(c); await V.laadVrienden();
  let vast = houdVast(c, 'vrienden'), bezig = V.laadVrienden(); await vast.klaar;
  await V.accepteerVriend('carla_c'); vast.los(); await bezig;
  assert.equal(V.relatieMet('carla_c').status, 'vrienden', 'niet terug naar een open verzoek');
  vast = houdVast(c, 'vrienden'); bezig = V.laadVrienden(); await vast.klaar;
  await V.blokkeer('bob_kijkt', 'Bob'); vast.los(); await bezig; assert.equal(V.relatieMet('bob_kijkt'), undefined, 'geblokkeerd blijft weg');
  await V.laadGeblokkeerden(); vast = houdVast(c, 'geblokkeerden'); bezig = V.laadGeblokkeerden(); await vast.klaar;
  await V.deblokkeer('bob_kijkt'); vast.los(); await bezig; assert.deepEqual(V.bekendeGeblokkeerden(), []);
});

test('uitgelogd en een ander ingelogd terwijl er iets onderweg is: niets van de vorige onthouden', async () => {
  const c = nepClient(); opnieuw(c);
  for (const [fn, doe, lees] of [['vrienden', V.laadVrienden, V.bekendeVrienden], ['geblokkeerden', V.laadGeblokkeerden, V.bekendeGeblokkeerden]]) {
    const vast = houdVast(c, fn), bezig = doe(); await vast.klaar;
    mem.set('kb-account', JSON.stringify({ id: 'acc-b' })); vast.los(); assert.deepEqual((await bezig).lijst, []);
    assert.equal(lees(), undefined, fn); mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));
  }
});

test('profiel op een ander toestel gemaakt: ook zonder profiel kijkt de tab na een minuut weer', async t => {
  const c = nepClient({ profiel: false }); opnieuw(c); L.vergeetEcht();
  const echt = Date.now; let extra = 0; t.mock.method(Date, 'now', () => echt() + extra);
  L.laadAlsNodig(() => {}); await wacht(5); assert.equal(L.tabStand().stand, 'geen-profiel');
  zetClientVoorTest(nepClient()); L.laadAlsNodig(() => {}); await wacht(5); assert.equal(L.tabStand().stand, 'geen-profiel', 'niet bij elke keer tekenen');
  extra = L.VERS_MS + 1000; L.laadAlsNodig(() => {}); await wacht(5); assert.equal(L.tabStand().stand, 'ok');
});

test('lukte het ophalen niet, dan probeert de app het vanzelf nog eens: anders bleef een scherm dat je niet opnieuw opent zo staan', async t => {
  const c = nepClient(), was = c.from; opnieuw(c); L.vergeetEcht(); t.mock.timers.enable({ apis: ['setTimeout', 'Date'] }); const rust = async () => { for (let i = 0; i < 20; i++) await null };
  let n = 0, keer = 0; c.from = () => { keer++; throw new TypeError('Load failed') }; L.opAlsnog(() => n++);
  L.laadAlsNodig(() => n++); await rust(); assert.deepEqual([L.tabStand().stand, n, keer], ['fout', 1, 1]);
  t.mock.timers.tick(L.VERS_MS * 1.5 + 1); await rust(); assert.deepEqual([L.tabStand().stand, n, keer], ['fout', 2, 2]); t.mock.timers.tick(L.VERS_MS); await rust(); assert.equal(keer, 2, 'steeds minder vaak');
  c.from = was; t.mock.timers.tick(L.VERS_MS * 3); await rust(); assert.deepEqual([L.tabStand().stand, n], ['ok', 3]); t.mock.timers.tick(L.VERS_MS * 20); await rust(); assert.equal(n, 3, 'gelukt: klaar');
});
