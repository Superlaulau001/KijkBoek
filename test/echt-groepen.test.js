// De echte bron van groepen (features/groepen/echt-bron.js): rijen zoals migratie 24 ze geeft worden dezelfde vormen als het
// voorbeeld. Geen netwerk: een nep-Supabase.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));
const { flags } = await import('../src/flags.js');
Object.assign(flags, { accounts: true, vrienden: true, chat: true, groepen: true });
const { addTexts } = await import('../src/core/i18n/index.js');
const json = async f => (await import(f, { with: { type: 'json' } })).default;
const { setSetting } = await import('../src/core/settings.js'); setSetting('taal', 'nl');
for (const n of ['chat', 'vrienden', 'groepen']) addTexts('nl', await json(`../src/features/${n}/nl.json`), n);
const { META } = await import('../src/core/tmdb/meta.js');
META.set(1, { t: 'Paddington 2' }); META.set(2, { t: 'Flow' });
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const { laadProfiel } = await import('../src/core/gedeeld/profiel.js');
const { leesSein } = await import('../src/core/gedeeld/live.js');
const C = await import('../src/features/chat/logic.js');
const B = await import('../src/features/vrienden/echt-bron.js');
const { vergeetGroepen, naFout } = await import('../src/features/groepen/echt-bron.js');
const { ledenTekst } = await import('../src/features/groepen/leden.js');
const { JIJ } = await import('../src/features/vrienden/ik.js');
const { store } = await import('../src/core/store/index.js');

const G = '22222222-0000-4000-8000-000000000001', LEEG = '22222222-0000-4000-8000-000000000002', dag = n => `2026-12-${String(n).padStart(2, '0')}T10:00:00.000000+00:00`;
const goud = new Set(['milan']);   // wie er volgens de server een gouden stoel heeft (migratie 37)
const m = n => ({ gebruikersnaam: n, weergavenaam: n[0].toUpperCase() + n.slice(1) }), gezicht = ['anna', 'milan', 'wout', 'vera'].map(n => ({ ...m(n), goud: goud.has(n) }));
const lid = (n, relatie, films_zichtbaar = true, rol = 'lid') => ({ ...m(n), rol, relatie, films_zichtbaar, goud: goud.has(n) });
const basis = { soort: 'groep', gebruikersnaam: null, weergavenaam: null, kan_sturen: true, ongelezen: 0, gelezen_tot: 0, ander_gelezen_tot: null, laatste_volgnr: null, laatste_van_mij: null, laatste_tekst: null, laatste_film_id: null,
  laatste_verwijderd: null, laatste_verborgen: null, laatste_van: null, laatste_van_naam: null, leden: 4, gezichten: gezicht, gedempt: false };
const kijk = (id, wie, n, film = 1, uit = {}) => ({ soort: 'kijkbeurt', id, ...m(wie), moment: dag(n), film_key: 'm' + film, film_id: film, custom: false, t: null, r: 80, d: '2026-12-01', rev: null, ...uit });
let lijst = [{ ...basis, id: G, naam: 'Filmclub', ongelezen: 2, laatste_volgnr: 9, laatste_van_mij: false, laatste_tekst: 'Hoi', laatste_verwijderd: false, laatste_verborgen: false, laatste_van: 'milan', laatste_van_naam: 'Milan', laatste_moment: dag(20) },
  { ...basis, id: LEEG, naam: 'Nieuw', leden: 2, gezichten: gezicht.slice(0, 2), laatste_moment: dag(19) }];
let kent = true, stuk = null; const vragen = [];
const gedaan = [kijk('k2', 'milan', 12, 2), { ...kijk('w1', 'anna', 11), soort: 'kijklijst' }, kijk('k1', 'anna', 10), ...Array.from({ length: 27 }, (_, i) => kijk('v' + i, 'vera', 5)), 
  { ...kijk('nieuw', 'milan', 3), soort: 'festival' }, kijk('oud', 'vera', 2)];   // festival: van een nieuwere versie van de app, die slaan we over
const antwoord = {
  gesprekken: () => lijst, vrienden: () => [{ ...m('milan'), status: 'vrienden', sinds: dag(1) }],
  mijn_groepen: () => (kent ? [] : { code: 'PGRST202', fout: 'onbekend' }),
  groep_leden: a => (a.gesprek === G ? [lid('anna', 'jezelf', true, 'beheerder'), lid('milan', 'vrienden'), lid('wout', null, false), lid('vera', null)] : [lid('anna', 'jezelf'), lid('milan', 'vrienden', true, 'beheerder')]),
  groep_zaal: a => (a.gesprek === G ? [kijk('k1', 'anna', 10), kijk('k2', 'milan', 12, 2, { rev: 'Mooi' })] : []),
  groep_activiteit: a => { if (a.gesprek !== G) return []; const na = a.voor_id ? gedaan.findIndex(x => x.id === a.voor_id) + 1 : 0; return gedaan.slice(na, na + a.aantal) },
  berichten: () => [{ id: 'b1', volgnr: 7, van_mij: true, ...m('anna'), tekst: 'ik', film_id: null, created_at: dag(19), verwijderd: false, verborgen: false }, { id: 'b2', volgnr: 8, van_mij: false, gebruikersnaam: null, weergavenaam: null, tekst: null, film_id: null, created_at: dag(19), verwijderd: false, verborgen: true },
    { id: 'b3', volgnr: 9, van_mij: false, ...m('vera'), tekst: 'Hoi', film_id: null, created_at: dag(20), verwijderd: false, verborgen: false }],
  maak_groep: a => a.id, voeg_toe: () => 1, hernoem_groep: () => true, demp: () => true, verlaat_groep: () => true, gelezen: () => true
};
zetClientVoorTest({
  rpc: async (naam, a = {}) => { vragen.push([naam, a]); const r = stuk?.[naam] ? { fout: stuk[naam] } : antwoord[naam]?.(a) ?? null; return r?.fout ? { data: null, error: { code: r.code || 'P0001', message: r.fout } } : { data: r, error: null } },
  from: () => ({ select: () => ({ maybeSingle: async () => ({ data: { gebruikersnaam: 'anna', weergavenaam: 'Anna', openbaar: true }, error: null }) }) })
});
const wacht = (ms = 15) => new Promise(r => setTimeout(r, ms));
await laadProfiel(); B.vrienden(); await wacht();

test('groepen: naam, aantal, gezichten en de laatste film; een groep zonder bericht hoort erbij', async () => {
  assert.equal(B.groepen().stand, 'laden'); await wacht(); B.groepen(); await wacht();
  const [club, nieuw] = B.groepen().lijst;
  assert.deepEqual([club.naam, club.aantal, club.ongelezen, club.gesprek], ['Filmclub', 4, 2, G]);
  assert.deepEqual(club.leden.map(p => p.id), [JIJ, 'milan', 'wout', 'vera']);
  assert.deepEqual([club.laatste.titel, club.laatste.wie.naam, club.laatste.citaat], ['Flow', 'Milan', 'Mooi'], 'de nieuwste kijkbeurt');
  assert.equal(nieuw.laatste, null); assert.equal(ledenTekst(nieuw.leden, nieuw.aantal), 'Milan en jij');
  assert.deepEqual(club.leden.map(p => p.goud), [false, true, false, false], 'de gouden stoel staat al bij de gezichten, voordat je de groep opent');
});

test('de lijst met gesprekken: van wie het laatste bericht is, en een lege groep op het moment dat jij erbij kwam', () => {
  const [club, nieuw] = B.gesprekken().lijst;
  assert.equal(club.soort, 'groep'); assert.equal(club.met, null); assert.equal(club.laatste.van.naam, 'Milan'); assert.equal(club.laatste.tekst, 'Hoi');
  assert.equal(nieuw.laatste, null); assert.equal(nieuw.moment, Date.parse(dag(19)));
});

test('één groep: de zaal op volgorde, privé achteraan, en van jezelf alleen wat je zag', async () => {
  assert.equal(B.groep(G).stand, 'laden'); await wacht();
  const g = B.groep(G); assert.equal(g.stand, 'ok');
  assert.deepEqual(g.zaal.map(s => [s.wie.id, s.prive, s.film?.titel ?? null]), [['milan', false, 'Flow'], [JIJ, false, 'Paddington 2'], ['vera', false, null], ['wout', true, null]]);
  assert.deepEqual(g.zaal.filter(s => s.wie.goud).map(s => s.wie.id), ['milan']);
  assert.equal(g.groep.beheerder, true); assert.equal(g.zaal[0].wie.vriend, true); assert.equal(g.zaal[2].wie.vriend, false);
  assert.equal(g.items.some(a => a.id === 'w1'), false); assert.equal(g.items.length, 29); assert.equal(g.meer, true);
  await B.meerGroep(G, 40); const na = B.groep(G); assert.equal(na.items.length, 30); assert.equal(na.meer, false);
  assert.deepEqual(vragen.filter(([n, a]) => n === 'groep_activiteit' && a.voor_id).map(([, a]) => [a.voor_id, a.voor_moment]), [['v26', dag(5)]]);
});

test('jouw eigen gouden stoel: als de server het zegt, en ook meteen na je import, als de ledenlijst nog van daarvoor is', async t => {
  const jij = () => [B.groep(G).zaal.find(s => s.wie.jij).wie.goud, B.groepen().lijst[1].leden.find(p => p.jij).goud];
  assert.deepEqual(jij(), [false, false]);
  t.mock.method(store.prefs, 'get', () => ({ films: 60 })); for (let i = 1; i <= 50; i++) store.films.cache.set('m' + i, { key: 'm' + i, id: i, custom: false, logs: [{ d: '' }] });
  assert.deepEqual(jij(), [true, true]); assert.equal(B.groep(G).groep.beheerder, true); store.films.cache.clear(); assert.deepEqual(jij(), [false, false]);
  goud.add('anna'); await B.laadGroep(G); assert.equal(jij()[0], true, 'op een ander toestel geïmporteerd'); goud.delete('anna'); await B.laadGroep(G);
});

test('de groepschat: elk bericht van wie het stuurde; iemand die je niet mag zien heet geen verwijderd account', async () => {
  await B.laadGesprek(G); const s = B.gesprek(G);
  assert.deepEqual(s.berichten.map(b => b.van.naam), ['Anna', 'Iemand', 'Vera']); assert.equal(s.berichten[1].verborgen, true);
  assert.equal(s.kanSturen, true); assert.equal(s.info.groep.naam, 'Filmclub');
});

test('doen: maken met een eigen id, dempen, een fout van de server, en verlaten', async () => {
  const r = await B.maakGroep({ id: 'vast', naam: ' Club ', leden: ['milan'] });
  assert.deepEqual(r, { ok: true, id: 'vast' }); assert.deepEqual(vragen.find(([n]) => n === 'maak_groep')[1], { id: 'vast', naam: 'Club', leden: ['milan'] });
  await B.demp(G, true); assert.equal(B.groep(G).groep.gedempt, true); assert.equal(B.gesprekken().lijst.find(x => x.id === G).gedempt, true);
  stuk = { voeg_toe: 'niet-samen', hernoem_groep: 'iets-raars' };
  assert.deepEqual(await B.voegToe(G, ['vera']), { fout: 'niet-samen' }); assert.equal((await B.hernoem(G, 'X')).fout, 'onbekend'); stuk = null;
  lijst = lijst.filter(x => x.id !== LEEG); assert.equal((await B.verlaat(LEEG)).ok, true);
  assert.deepEqual(B.groepen().lijst.map(g => g.id), [G]); B.groep(LEEG); await wacht(); assert.equal(B.groep(LEEG).stand, 'weg');
});

test('elke fout die de server kan geven heeft een tekst', async () => {
  const bron = (await import('node:fs')).readFileSync(new URL('../src/core/gedeeld/groepen.js', import.meta.url), 'utf8');
  const soorten = [...bron.match(/VAN_SERVER = new Set\(\[(.*?)\]\)/)[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
  for (const l of ['nl', 'en']) { const f = (await json(`../src/features/groepen/${l}.json`)).fout; for (const s of [...soorten, 'niet-beschikbaar', 'offline', 'server', 'onbekend']) assert.ok(f[s], l + ' ' + s) }
});

test('een seintje over de groep haalt naam en leden opnieuw op', async () => {
  assert.deepEqual(leesSein({ event: 'groep', payload: { g: G, v: 0 } }), { soort: 'groep', gesprek: G, volgnr: 0 });
  vragen.length = 0; C.opSein({ soort: 'groep', gesprek: G, volgnr: 0 }); await wacht();
  assert.ok(vragen.some(([n, a]) => n === 'groep_leden' && a.gesprek === G));
});

test('verandert er iets terwijl de groep nog laadt, dan daarna nog eens; en verversen laat de lijst niet terugvallen', async () => {
  vragen.length = 0; const een = B.laadGroep(G), twee = B.laadGroep(G); await Promise.all([een, twee]);
  assert.equal(vragen.filter(([n]) => n === 'groep_leden').length, 2, 'de tweede vraag viel weg: een nieuwe naam bleef oud');
  await B.meerGroep(G, 40); assert.equal(B.groep(G).items.length, 30); await B.laadGroep(G); assert.equal(B.groep(G).items.length, 30, 'wat je met Meer al had');
  gedaan.pop(); await B.laadGroep(G); assert.equal(B.groep(G).items.length, 29); assert.ok(!B.groep(G).items.some(a => a.id === 'oud'), 'wat iemand verderop weghaalde is ook hier weg');
});

test('geen internet bij het openen: een fout met een knop, en zodra het terug is meteen opnieuw', async () => {
  vergeetGroepen(); B.groep(G); await wacht(); stuk = { groep_leden: 'stuk', groep_zaal: 'stuk', groep_activiteit: 'stuk' };
  await B.laadGroep(G); assert.equal(B.groep(G).stand, 'ok', 'wat je al had blijft staan');
  vergeetGroepen(); B.groep(G); await wacht(); assert.equal(B.groep(G).stand, 'fout'); vragen.length = 0; B.groep(G); await wacht(); assert.equal(vragen.some(([n]) => n === 'groep_leden'), false, 'niet blijven vragen');
  stuk = null; naFout(); B.groep(G); await wacht(); assert.equal(B.groep(G).stand, 'ok');
});

test('uit een groep gezet terwijl het gesprek nog openstaat: dan is het weg, en geen gesprek met een verwijderd account', async () => {
  const was = lijst; assert.equal(B.gesprek(G).stand, 'ok'); lijst = []; await C.laadGesprekken({ opnieuw: true });
  const s = B.gesprek(G); assert.equal(s.stand, 'weg'); assert.equal(s.info, null); assert.equal(s.kanSturen, false);
  lijst = was; await C.laadGesprekken({ opnieuw: true }); assert.equal(B.gesprek(G).stand, 'ok');
});

test('vlag uit, of een server die groepen niet kent: geen knop en geen groepen in de lijst', async () => {
  flags.groepen = false; assert.equal(B.kan().groepen, false); assert.deepEqual(B.gesprekken().lijst, []); flags.groepen = true;
  kent = false; vergeetGroepen(); B.kan(); await wacht(); assert.deepEqual(B.kan(), { chat: true, groepen: false });
});
