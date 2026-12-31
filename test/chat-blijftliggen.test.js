// Berichten die bleven liggen, en gesprekken waar je (weer) in mag schrijven: features/chat/versturen.js en logic.js. Geen netwerk: een nagebootste server met twee mensen.
import { leegToestel } from './hulp/toestel.js';
import './hulp/browser.js';
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

localStorage.setItem('kb-account', JSON.stringify({ id: 'acc-anna' }));
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, vrienden: true, chat: true });
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const C = await import('../src/features/chat/logic.js'); C.SEIN.bundelMs = 1;

const ID = '11111111-0000-4000-8000-000000000001', DAG = 864e5, echt = Date.now;
let rijen, nr, vriend, weg, kwijt, gestuurd;   // weg = functies die de server niet bereiken; kwijt = hij doet het wel, maar het antwoord komt niet aan
const iso = ms => new Date(ms).toISOString(), nee = message => ({ data: null, error: { code: 'P0001', message } }), geenNet = () => { throw new TypeError('Load failed') };
const schrijf = (van, tekst, id = crypto.randomUUID()) => { rijen.push({ id, volgnr: nr += 1, van, tekst, op: iso(Date.now() + nr) }); return rijen.at(-1) };
const rij = b => ({ id: b.id, volgnr: b.volgnr, van_mij: b.van === 'anna', gebruikersnaam: b.van, weergavenaam: b.van, tekst: b.tekst, film_id: null, created_at: b.op, verwijderd: false });
const server = {
  open_gesprek: () => ({ data: ID, error: null }), vrienden: () => ({ data: [], error: null }), gelezen: () => ({ data: true, error: null }),
  stuur({ id, tekst }) {
    let b = rijen.find(x => x.id === id); if (!b && !vriend) return nee('kan-niet-sturen');
    b ||= schrijf('anna', tekst, id); gestuurd.push(b.tekst); return { data: [{ volgnr: b.volgnr, created_at: b.op }], error: null };
  },
  berichten: ({ voor_volgnr: voor, na_volgnr: na, aantal }) => ({ data: (na != null ? rijen.filter(b => b.volgnr > na).slice(0, aantal) : rijen.filter(b => voor == null || b.volgnr < voor).slice(-aantal)).map(rij), error: null }),
  gesprekken: () => ({ data: rijen.slice(-1).map(b => ({ id: ID, soort: 'twee', gebruikersnaam: 'bob', weergavenaam: 'Bob', kan_sturen: vriend, ongelezen: 0, gelezen_tot: 0, ander_gelezen_tot: 0,
    laatste_volgnr: b.volgnr, laatste_van_mij: b.van === 'anna', laatste_tekst: b.tekst, laatste_verwijderd: false, laatste_moment: b.op })), error: null })
};
zetClientVoorTest({ rpc: async (wat, a = {}) => { if (weg.has(wat)) geenNet(); const r = server[wat]?.(a) || { data: null, error: { code: 'PGRST202' } }; if (kwijt.has(wat)) geenNet(); return r } });
const later = ms => { const nu = Date.now(); Date.now = () => nu + ms }, wacht = () => new Promise(r => setTimeout(r, 20)), stand = () => C.berichtenStand(ID);
/** Wat er van jou nog ligt: [tekst, waarom]. */
const ligt = () => stand().berichten.filter(b => b.volgnr == null).map(b => [b.tekst, b.fout]);
beforeEach(() => { C.vergeetChat(); leegToestel(); rijen = []; nr = 0; vriend = true; weg = new Set(); kwijt = new Set(); gestuurd = [] });
afterEach(() => { Date.now = echt });

test('de app bleef open staan zonder bereik: na een dag gaat een bericht niet meer vanzelf weg, met Opnieuw sturen wel', async () => {
  await C.openMet('bob', 'Bob'); weg.add('stuur'); await C.stuur(ID, { tekst: 'Ik ben er over tien minuten' });
  later(3 * DAG); weg.clear(); await C.verstuurWachtende();
  assert.deepEqual([gestuurd, ligt()], [[], [['Ik ben er over tien minuten', 'te-oud']]]);
  assert.deepEqual([C.misteIets(ID), C.nogTeVersturen()], [false, 1], 'het vangnet blijft niet proberen, en bij uitloggen hoor je dat het er nog ligt');

  await C.stuur(ID, { tekst: 'Hoi' }); assert.deepEqual(gestuurd, ['Hoi'], 'een nieuw bericht neemt het oude niet mee');

  // zelf opnieuw sturen, maar er is weer geen bereik: dat vroeg je net, dus dat gaat daarna wel vanzelf. Ook als je de app intussen sloot
  weg.add('stuur'); await C.opnieuw(ID, stand().berichten.at(-1).id); assert.deepEqual(ligt(), [['Ik ben er over tien minuten', 'server']]);
  C.vergeetChat(); assert.deepEqual(ligt(), [['Ik ben er over tien minuten', 'offline']]);
  weg.clear(); await C.verstuurWachtende(); assert.deepEqual([gestuurd, ligt()], [['Hoi', 'Ik ben er over tien minuten'], []]);
});

test('ook na een herstart blijft een te oud bericht liggen tot je er zelf op tikt', async () => {
  await C.openMet('bob', 'Bob'); weg.add('stuur'); await C.stuur(ID, { tekst: 'Tot zo' }); later(DAG + 1); await C.verstuurWachtende();
  C.vergeetChat(); weg.clear(); await C.verstuurWachtende(); assert.deepEqual([gestuurd, ligt()], [[], [['Tot zo', 'te-oud']]]);
});

test('je bericht was toch aangekomen, en daarna kwam er meer dan een pagina bij: er valt niets tussenuit', async () => {
  await C.openMet('bob', 'Bob'); await C.laadBerichten(ID); kwijt.add('stuur'); await C.stuur(ID, { tekst: 'ik ben onderweg' }); kwijt.clear();
  for (let i = 1; i <= 55; i++) schrijf('bob', 'bob ' + i);
  await C.laadGesprekken({ opnieuw: true }); C.werkBij(ID); await wacht(); await C.verstuurWachtende(); await wacht();
  const teksten = () => stand().berichten.map(b => b.tekst);
  assert.deepEqual([teksten()[0], teksten().length, stand().meer, ligt()], ['bob 6', 50, true, []], 'geen gat: wat ervoor komt staat onder Oudere berichten');
  assert.equal(C.gesprekkenStand().lijst[0].laatste.tekst, 'bob 55', 'in de lijst staat het nieuwste bericht');
  await C.meerBerichten(ID); assert.deepEqual(teksten(), ['ik ben onderweg', ...Array.from({ length: 55 }, (_, i) => 'bob ' + (i + 1))]);
});

test('een leeg gesprek terwijl jullie geen vrienden waren: open je het weer als vriend, dan kun je schrijven', async () => {
  await C.openMet('bob', 'Bob'); await C.laadBerichten(ID); vriend = false;
  assert.equal((await C.stuur(ID, { tekst: 'hoi' })).fout, 'kan-niet-sturen'); assert.equal(C.infoVan(ID).kanSturen, false);
  vriend = true; await C.laadGesprekken({ opnieuw: true }); await C.openMet('bob', 'Bob'); assert.equal(C.infoVan(ID).kanSturen, true);

  // staat het gesprek wel in de lijst, dan weet de server het beter
  schrijf('bob', 'hoi'); vriend = false; await C.laadGesprekken({ opnieuw: true }); await C.openMet('bob', 'Bob'); assert.equal(C.infoVan(ID).kanSturen, false);
});
