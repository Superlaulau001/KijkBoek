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
let kent = true, stuk = null, traag = null; const vragen = [];   // traag: {functie: belofte}, het antwoord is al klaar maar komt later aan
let weg = new Set(), baas = new Set();   // wie er uit de Filmclub is gehaald, en wie er naast Anna beheerder werd
const gedaan = [kijk('k2', 'milan', 12, 2), { ...kijk('w1', 'anna', 11), soort: 'kijklijst' }, kijk('k1', 'anna', 10), ...Array.from({ length: 27 }, (_, i) => kijk('v' + i, 'vera', 5)), 
  { ...kijk('nieuw', 'milan', 3), soort: 'festival' }, kijk('oud', 'vera', 2)];   // festival: van een nieuwere versie van de app, die slaan we over
const antwoord = {
  gesprekken: () => lijst, vrienden: () => [{ ...m('milan'), status: 'vrienden', sinds: dag(1) }],
  mijn_groepen: () => (kent ? [] : { code: 'PGRST202', fout: 'onbekend' }),
  groep_leden: a => (a.gesprek === G ? [lid('anna', 'jezelf', true, 'beheerder'), lid('milan', 'vrienden'), lid('wout', null, false), lid('vera', null)].filter(p => !weg.has(p.gebruikersnaam)).map(p => (baas.has(p.gebruikersnaam) ? { ...p, rol: 'beheerder' } : p)) : [lid('anna', 'jezelf'), lid('milan', 'vrienden', true, 'beheerder')]),
  groep_zaal: a => (a.gesprek === G ? [kijk('k1', 'anna', 10), kijk('k2', 'milan', 12, 2, { rev: 'Mooi' })].filter(x => !weg.has(x.gebruikersnaam)) : []),
  groepen_laatste: a => a.wil.flatMap(id => [...antwoord.groep_zaal({ gesprek: id })].sort((x, y) => (x.moment < y.moment ? 1 : -1)).slice(0, 1).map(k => ({ gesprek: id, ...k }))),
  groep_activiteit: a => { if (a.gesprek !== G) return []; const l = gedaan.filter(x => !weg.has(x.gebruikersnaam)), na = a.voor_id ? l.findIndex(x => x.id === a.voor_id) + 1 : 0; return l.slice(na, na + a.aantal) },   // alleen van wie er nu in zit
  berichten: () => [{ id: 'b1', volgnr: 7, van_mij: true, ...m('anna'), tekst: 'ik', film_id: null, created_at: dag(19), verwijderd: false, verborgen: false }, { id: 'b2', volgnr: 8, van_mij: false, gebruikersnaam: null, weergavenaam: null, tekst: null, film_id: null, created_at: dag(19), verwijderd: false, verborgen: true },
    { id: 'b3', volgnr: 9, van_mij: false, ...m('vera'), tekst: 'Hoi', film_id: null, created_at: dag(20), verwijderd: false, verborgen: false }],
  maak_groep: a => a.id, voeg_toe: () => 1, hernoem_groep: () => true, demp: () => true, verlaat_groep: () => true, gelezen: () => true,
  haal_weg: a => { weg.add(a.naam); return true }, maak_beheerder: a => (weg.has(a.naam) ? { fout: 'niet-gevonden' } : (baas.add(a.naam), true))
};
zetClientVoorTest({
  rpc: async (naam, a = {}) => { vragen.push([naam, a]); const r = stuk?.[naam] ? { fout: stuk[naam] } : antwoord[naam]?.(a) ?? null; await traag?.[naam]; return r?.fout ? { data: null, error: { code: r.code || 'P0001', message: r.fout } } : { data: r, error: null } },
  from: () => ({ select: () => ({ maybeSingle: async () => ({ data: { gebruikersnaam: 'anna', weergavenaam: 'Anna', openbaar: true }, error: null }) }) })
});
const wacht = (ms = 15) => new Promise(r => setTimeout(r, ms));
/** Deze antwoorden komen pas aan na kom(). Daarna is alles weer gewoon, ook als de test misging: anders blijft de volgende erop wachten. */
function houTegen(t, ...namen) { let kom; const later = new Promise(r => { kom = () => { traag = null; r() } }); traag = Object.fromEntries(namen.map(n => [n, later])); t.after(async () => { kom(); weg.clear(); baas.clear(); await B.laadGroep(G) }); return kom }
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

test('de kaarten: één vraag voor alle groepen, en niet elke keer dat je kijkt', async () => {
  assert.deepEqual(vragen.filter(([n]) => n === 'groepen_laatste').map(([, a]) => a.wil), [[G, LEEG]]);
  assert.equal(vragen.some(([n]) => n === 'groep_zaal'), false, 'de hele zaal pas als je een groep opent');
});

test('de kaarten: kent de server die ene vraag nog niet, dan per groep; en een fout mag na het internet opnieuw', async t => {
  t.after(async () => { stuk = null; vergeetGroepen(); B.groepen(); await wacht() });
  const kijkOp = async () => { vergeetGroepen(); vragen.length = 0; B.groepen(); await wacht(); B.groepen(); await wacht(); return vragen.filter(([n]) => /^groep(en_laatste|_zaal)$/.test(n)).map(([n]) => n) };
  const echt = antwoord.groepen_laatste; antwoord.groepen_laatste = () => ({ code: 'PGRST202', fout: 'onbekend' });
  assert.deepEqual(await kijkOp(), ['groepen_laatste', 'groep_zaal', 'groep_zaal']); assert.equal(B.groepen().lijst[0].laatste.titel, 'Flow');
  antwoord.groepen_laatste = echt; stuk = { groepen_laatste: 'stuk' };
  assert.deepEqual(await kijkOp(), ['groepen_laatste'], 'niet blijven vragen'); assert.equal(B.groepen().lijst[0].laatste, null);
  stuk = null; naFout(); B.groepen(); await wacht(); assert.equal(B.groepen().lijst[0].laatste.titel, 'Flow');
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
  const voorkeur = t.mock.method(store.prefs, 'get', () => ({ films: 60 })); for (let i = 1; i <= 50; i++) store.films.cache.set('m' + i, { key: 'm' + i, id: i, custom: false, logs: [{ d: '' }] });
  assert.deepEqual(jij(), [true, true]); assert.equal(B.groep(G).groep.beheerder, true); store.films.cache.clear(); assert.deepEqual(jij(), [true, true], 'haal je films weg, dan blijft hij: op de server ook (keuring 29 december 2026, nummer 118)');
  voorkeur.mock.restore(); assert.deepEqual(jij(), [false, false], 'nooit geïmporteerd');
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

test('iemand eruit halen: weg uit de leden, de zaal, de activiteit en elk aantal, ook als verversen daarna niet lukt', async () => {
  const ids = l => l.map(p => p.id), vera = () => B.groep(G).items.filter(a => a.wie.id === 'vera').length; assert.ok(vera() > 0);
  stuk = { groep_leden: 'stuk', groep_zaal: 'stuk', groepen_laatste: 'stuk', groep_activiteit: 'stuk', gesprekken: 'stuk' }; vragen.length = 0;
  assert.deepEqual(await B.haalWeg(G, 'vera'), { ok: true }); assert.deepEqual(vragen[0], ['haal_weg', { gesprek: G, naam: 'vera' }]);
  const klopt = wanneer => {
    const g = B.groep(G), kaart = B.groepen().lijst.find(x => x.id === G), rij = B.gesprekken().lijst.find(x => x.id === G);
    assert.deepEqual([ids(g.groep.leden), ids(g.zaal.map(s => s.wie)), vera()], [[JIJ, 'milan', 'wout'], ['milan', JIJ, 'wout'], 0], wanneer);
    assert.deepEqual([g.groep.aantal, kaart.aantal, rij.groep.aantal, ledenTekst(g.groep.leden, g.groep.aantal)], [3, 3, 3, 'Milan, Wout en jij'], wanneer);
  };
  klopt('meteen'); await wacht(); klopt('het verversen mislukte'); stuk = null; await B.laadGroep(G); klopt('en daarna ververst');
  weg.clear(); await B.laadGroep(G); assert.equal(B.groep(G).groep.aantal, 4);
});

test('was de groep net aan het laden, dan komt wie je weghaalde ook niet heel even terug', async t => {
  const kom = houTegen(t, 'groep_leden', 'groep_zaal'), gezien = new Set(), oud = B.laadGroep(G); await wacht(); vragen.length = 0;   // in deze antwoorden zit Milan er nog in
  const kijkNu = () => { const g = B.groep(G); gezien.add([g.groep.aantal, g.items.some(a => a.wie.id === 'milan'), B.groepen().lijst[0].laatste.wie.naam].join()) };
  await B.haalWeg(G, 'milan'); kijkNu(); kom(); for (let i = 0; i < 80; i++) { await null; kijkNu() } await oud; await wacht(); kijkNu();
  assert.deepEqual([...gezien], ['3,false,Anna']); assert.ok(vragen.some(([n]) => n === 'gesprekken'), 'ook de lijst met gesprekken is dan oud');
});

test('een tweede beheerder: meteen te zien, en je hoeft niet op het verversen te wachten', async t => {
  const baasjes = () => B.groep(G).groep.leden.filter(p => p.beheerder).map(p => p.id), kom = houTegen(t, 'groep_leden');
  assert.deepEqual(await B.maakBeheerder(G, 'milan'), { ok: true }); assert.deepEqual(vragen.find(([n]) => n === 'maak_beheerder')[1], { gesprek: G, naam: 'milan' });
  assert.deepEqual(baasjes(), [JIJ, 'milan']); assert.equal(B.groep(G).groep.beheerder, true); kom(); await wacht(); assert.deepEqual(baasjes(), [JIJ, 'milan']);
});

test('het lukt niet: er verandert niets; en klopt onze lijst niet meer, dan is die al ververst als je de fout krijgt', async () => {
  const leden = () => B.groep(G).groep.leden.map(p => p.id + (p.beheerder ? '*' : '')), was = leden();
  for (const f of ['te-veel-vandaag', 'geschorst']) { stuk = { haal_weg: f, maak_beheerder: f }; assert.deepEqual([await B.haalWeg(G, 'vera'), await B.maakBeheerder(G, 'vera')], [{ fout: f }, { fout: f }]); assert.deepEqual(leden(), was) }
  stuk = { haal_weg: 'iets-raars' }; assert.deepEqual(await B.haalWeg(G, 'vera'), { fout: 'onbekend' }); assert.deepEqual(leden(), was); stuk = null;
  weg.add('vera'); assert.deepEqual(await B.maakBeheerder(G, 'vera'), { fout: 'niet-gevonden' }); assert.deepEqual(leden(), [JIJ + '*', 'milan', 'wout'], 'Vera ging intussen zelf weg');
  weg.clear(); await B.laadGroep(G); assert.deepEqual(leden(), was);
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

test('uit een groep gezet terwijl het gesprek nog openstaat: de berichten zijn weg, en je weet nog welke groep het was', async t => {
  const was = lijst, leden = antwoord.groep_leden, terug = async () => { lijst = was; antwoord.groep_leden = leden; await C.laadGesprekken({ opnieuw: true }); await B.laadGroep(G) }; t.after(terug);
  await C.laadGesprekken({ opnieuw: true }); assert.equal(B.gesprek(G).stand, 'ok'); assert.equal(B.gesprek(G).eruit, undefined);
  lijst = []; antwoord.groep_leden = () => ({ fout: 'niet-gevonden' }); C.opSein({ soort: 'groep', gesprek: G, volgnr: 0 }); await wacht(); await C.laadGesprekken({ opnieuw: true });
  const s = B.gesprek(G); assert.deepEqual([s.stand, s.eruit, s.dicht, s.kanSturen, s.berichten.length], ['weg', true, null, false, 0]); assert.deepEqual([s.info.soort, s.info.groep.naam, s.info.met, s.info.ongelezen], ['groep', 'Filmclub', null, 0]);
  const g = B.groep(G); assert.deepEqual([g.stand, g.groep, g.was.naam, g.was.leden.map(p => p.id)], ['weg', null, 'Filmclub', [JIJ, 'milan', 'wout', 'vera']]);
  assert.deepEqual([B.gesprekken().lijst, B.groepen().lijst], [[], []]); B.groep('nooit-gezien'); await wacht(); assert.deepEqual([B.groep('nooit-gezien').stand, B.groep('nooit-gezien').was], ['weg', null], 'een oud adres: die groep kennen we niet');
  await terug(); assert.deepEqual([B.gesprek(G).stand, B.groep(G).stand], ['ok', 'ok'], 'en zet iemand je er weer in, dan is alles er weer');
});

test('je doet nog iets in een groep waar je net uit bent gezet: je hoort het, en daarna klopt alles', async t => {
  const was = lijst, leden = antwoord.groep_leden, terug = async () => { stuk = null; lijst = was; antwoord.groep_leden = leden; await C.laadGesprekken({ opnieuw: true }); await B.laadGroep(G) }; t.after(terug);
  for (const [naam, doe] of [['voeg_toe', () => B.voegToe(G, ['milan'])], ['hernoem_groep', () => B.hernoem(G, 'X')], ['demp', () => B.demp(G, true)], ['verlaat_groep', () => B.verlaat(G)], ['haal_weg', () => B.haalWeg(G, 'vera')], ['maak_beheerder', () => B.maakBeheerder(G, 'vera')]]) {
    await terug(); assert.equal(B.groep(G).stand, 'ok'); lijst = []; antwoord.groep_leden = () => ({ fout: 'niet-gevonden' }); stuk = { [naam]: 'niet-gevonden' };
    assert.deepEqual(await doe(), { fout: 'niet-gevonden' }, naam); await wacht(); assert.deepEqual([B.groep(G).stand, B.groep(G).was.naam, B.gesprek(G).eruit], ['weg', 'Filmclub', true], naam);
  }
});

test('iemand ging uit de groep terwijl de app weg was: op de kaart en boven de chat staat wie er nu in zit', async t => {
  const was = lijst, zet = uit => { lijst = was.map(x => (x.id === G ? { ...x, ...uit } : x)) }; t.after(async () => { lijst = was; weg.clear(); await C.laadGesprekken({ opnieuw: true }); await B.laadGroep(G) });
  await C.laadGesprekken({ opnieuw: true }); await B.laadGroep(G); await B.laadGesprek(G);
  const kaart = () => B.groepen().lijst.find(x => x.id === G), kop = () => B.gesprek(G).info.groep, vroeg = () => vragen.filter(([n]) => n === 'groep_leden').length; assert.deepEqual([kaart().aantal, kop().aantal], [4, 4]);
  weg.add('vera'); zet({ leden: 3, gezichten: gezicht.slice(0, 3) }); vragen.length = 0; C.werkBij(null); await wacht();   // het seintje kwam niet aan
  assert.deepEqual([kaart().aantal, kop().aantal, ledenTekst(kop().leden, kop().aantal), vroeg()], [3, 3, 'Milan, Wout en jij', 1]);
  await C.laadGesprekken({ opnieuw: true }); await wacht(); assert.equal(vroeg(), 1, 'klopt het, dan niet nog eens');

  // evenveel mensen, maar iemand anders
  const leden = antwoord.groep_leden; t.after(() => { antwoord.groep_leden = leden }); antwoord.groep_leden = a => [...leden(a), lid('noor', null)]; zet({ leden: 4, gezichten: [...gezicht.slice(0, 3), m('noor')] }); await C.laadGesprekken({ opnieuw: true }); await wacht();
  assert.equal(ledenTekst(kop().leden, kop().aantal), 'Milan, Wout, Noor en jij'); const n = vroeg();
  // blijft het verschillen, dan vraagt hij niet bij elk bericht opnieuw
  zet({ leden: 9 }); for (let i = 0; i < 3; i++) { await C.laadGesprekken({ opnieuw: true }); await wacht() } assert.equal(vroeg(), n + 1);
});

test('net een groep gemaakt, en de lijst ophalen lukt niet: er staat niet dat hij niet bestaat, en met Opnieuw is hij er', async t => {
  const was = lijst, NET = '22222222-0000-4000-8000-000000000003'; t.after(async () => { stuk = null; lijst = was; await C.laadGesprekken({ opnieuw: true }) });
  await C.laadGesprekken({ opnieuw: true }); stuk = { gesprekken: 'stuk' }; lijst = [...was, { ...basis, id: NET, naam: 'Net gemaakt', leden: 2, gezichten: gezicht.slice(0, 2), laatste_moment: dag(21) }];
  assert.deepEqual(await B.maakGroep({ id: NET, naam: 'Net gemaakt', leden: ['milan'] }), { ok: true, id: NET });
  assert.equal(B.groep(NET).stand, 'fout'); await B.laadGesprek(NET); assert.equal(B.gesprek(NET).stand, 'fout');
  stuk = null; const p = B.vernieuw(NET); assert.equal(B.groep(NET).stand, 'laden'); await p; assert.deepEqual([B.groep(NET).stand, B.groep(NET).groep.naam, B.gesprek(NET).stand], ['ok', 'Net gemaakt', 'ok']);
  lijst = was; await C.laadGesprekken({ opnieuw: true }); assert.equal(B.groep(NET).stand, 'weg', 'zegt de lijst zelf dat hij er niet is, dan is dat zo');
});

test('vlag uit, of een server die groepen niet kent: geen knop en geen groepen in de lijst', async () => {
  flags.groepen = false; assert.equal(B.kan().groepen, false); assert.deepEqual(B.gesprekken().lijst, []); flags.groepen = true;
  kent = false; vergeetGroepen(); B.kan(); await wacht(); assert.deepEqual(B.kan(), { chat: true, groepen: false });
});
