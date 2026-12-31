// Een groep maken en bekijken met haperend internet (keuring 29 december 2026, nummers 16, 17, 18, 20 en 21). De echte schermen en knoppen, en een nagebootste server
// die doet wat je vraagt terwijl het antwoord niet of te laat aankomt.
import { leegToestel } from './hulp/toestel.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mem } from './hulp/browser.js';
import { flags } from '../src/flags.js';
mem.set('kb-account', JSON.stringify({ id: 'acc-anna' })); globalThis.ResizeObserver = class { observe() {} };
Object.assign(flags, { accounts: true, vrienden: true, chat: true, groepen: true, vriendenDemo: false });
const { back, beeld, closeSheet, druk, rust, show, tekst, tikOp, toets, topS, typ } = await import('./hulp/groepscherm.js');
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js'), { laadProfiel } = await import('../src/core/gedeeld/profiel.js');
const { addTexts } = await import('../src/core/i18n/index.js');
for (const f of ['chat', 'vrienden', 'melden']) addTexts('nl', (await import(`../src/features/${f}/nl.json`, { with: { type: 'json' } })).default, f);   // niet hun index.js: die gaat live, en dan stopt de test niet
await import('../src/features/groepen/index.js'); await import('../src/features/chat/gesprek-actions.js'); await import('../src/features/vrienden/echt-actions.js');
const B = await import('../src/features/vrienden/echt-bron.js'), C = await import('../src/features/chat/logic.js'), { vergeetEcht } = await import('../src/features/vrienden/echt-logic.js');
const V = await import('../src/core/gedeeld/vrienden.js'), vergeetVrienden = () => { V.vergeetVrienden(); vergeetEcht(); leegToestel() };
const { vergeetGroepen } = await import('../src/features/groepen/echt-bron.js'), { META } = await import('../src/core/tmdb/meta.js'); META.set(1, { t: 'Paddington 2' });

const DAG = '2026-12-20T10:00:00.000000+00:00', NAAM = { anna: 'Anna', milan: 'Milan', wout: 'Wout', vera: 'Vera' }, m = n => ({ gebruikersnaam: n, weergavenaam: NAAM[n] });
let groepen, stuk, kwijt, wachtOp, vragen, gedaan;   // stuk: de server doet niets; kwijt: hij doet het wel, maar het antwoord komt niet aan; wachtOp: {functie: belofte}, hij doet het pas daarna
const zie = g => { const x = groepen.get(g); return x?.leden.includes('anna') ? x : null }, nee = fout => ({ nee: fout });
const server = {
  vrienden: () => ['milan', 'wout', 'vera'].map(n => ({ ...m(n), status: 'vrienden', sinds: DAG })), mijn_groepen: () => [], berichten: () => [], gelezen: () => true, groepen_laatste: () => [],
  gesprekken: () => [...groepen].filter(([, x]) => x.leden.includes('anna')).map(([id, x]) => ({ id, soort: 'groep', naam: x.naam, gebruikersnaam: null, weergavenaam: null, kan_sturen: true, ongelezen: 0, gelezen_tot: 0, laatste_volgnr: null,
    laatste_moment: DAG, leden: x.leden.length, gezichten: x.leden.map(m), gedempt: false })),
  groep_leden: a => zie(a.gesprek)?.leden.map(n => ({ ...m(n), rol: n === 'anna' ? 'beheerder' : 'lid', relatie: n === 'anna' ? 'jezelf' : 'vrienden', films_zichtbaar: true, goud: false, naam_zelf: n === 'anna' && zie(a.gesprek).door === 'anna' })) || nee('niet-gevonden'),
  groep_zaal: () => [{ ...m('milan'), id: 'k1', moment: DAG, film_key: 'm1', film_id: 1, custom: false, t: null, r: 80, d: '2026-12-20', rev: null }],
  groep_activiteit: a => (a.voor_id ? gedaan.slice(gedaan.findIndex(x => x.id === a.voor_id) + 1) : gedaan).slice(0, a.aantal),
  maak_groep(a) { if (!groepen.has(a.id)) groepen.set(a.id, { naam: a.naam, door: 'anna', leden: ['anna', ...a.leden] }); return a.id },   // hetzelfde nummer nog eens: de groep zoals hij is, net als intern.maak_groep
  voeg_toe(a) { const x = zie(a.gesprek); x.leden = [...new Set([...x.leden, ...a.namen])]; return 1 }, haal_weg(a) { const x = zie(a.gesprek); x.leden = x.leden.filter(n => n !== a.naam); return true }, hernoem_groep(a) { Object.assign(zie(a.gesprek), { naam: a.naam, door: 'anna' }); return true },
  verlaat_groep(a) { return server.haal_weg({ gesprek: a.gesprek, naam: 'anna' }) }
};
const GEEN = { data: null, error: { message: 'TypeError: Failed to fetch' } };
zetClientVoorTest({
  rpc: async (wat, a = {}) => {
    vragen.push(wat); await wachtOp[wat]; if (stuk[wat]) return GEEN; const r = server[wat]?.(a) ?? null; if (kwijt[wat]) return GEEN;
    return r?.nee ? { data: null, error: { code: 'P0001', message: r.nee } } : { data: structuredClone(r), error: null };
  },
  from: () => ({ select: () => ({ maybeSingle: async () => ({ data: { gebruikersnaam: 'anna', weergavenaam: 'Anna', openbaar: true }, error: null }) }) })
});
const melding = () => document.querySelector('#toast').textContent, op = () => [...groepen.values()].map(x => [x.naam, x.leden.join(' ')]), wie = () => document.querySelector('#g-wie').innerHTML || beeld();
/** Wie er in het zaaltje van 'Nieuwe groep' zit. */
const zaal = () => [...document.querySelector('#g-nieuwzaal').innerHTML.matchAll(/<i>([^<]+)<\/i>/g)].map(x => x[1]);
beforeEach(async () => {
  closeSheet(); vergeetGroepen(); vergeetVrienden(); C.vergeetChat(); leegToestel(); groepen = new Map(); stuk = {}; kwijt = {}; wachtOp = {}; vragen = []; gedaan = [];
  for (const id of ['#toast', '#g-nieuwzaal', '#g-wie']) Object.assign(document.querySelector(id), { innerHTML: '', textContent: '', __kbHtml: null });   // vakken die los worden bijgewerkt
  await laadProfiel(); B.vrienden(); B.groepen(); await rust(200);
});
/** De knop 'Nieuwe groep' op het deel Groepen. */
async function nieuw() { const { dispatch } = await import('../src/core/actions.js'); dispatch('nieuweGroep'); await rust() }
async function vul(naam, ...wie) { await typ('g-naam', naam); for (const n of wie) await tikOp('lid', n) }
const straks = () => { let ja; const p = new Promise(r => { ja = r }); return [p, ja] };

test('het antwoord komt niet aan, je past nog iets aan en tikt weer op Maken: de groep is zoals je hem het laatst vroeg', async () => {
  await nieuw(); await vul('Filmavond', 'milan', 'wout'); kwijt.maak_groep = true; await druk('groepMaak'); await rust(200);
  assert.match(melding(), /Geen internet|Er ging iets mis/); assert.equal(topS().k, 'nieuweGroep', 'je kunt het nog eens proberen'); assert.deepEqual(op(), [['Filmavond', 'anna milan wout']], 'hij was er al');
  kwijt = {}; await tikOp('lid', 'vera'); await tikOp('lid', 'wout'); await typ('g-naam', 'Filmavond vrijdag'); await druk('groepMaak'); await rust(200);
  assert.deepEqual(op(), [['Filmavond vrijdag', 'anna milan vera']]); assert.equal(topS().k, 'groep'); assert.match(tekst(), /^Filmavond vrijdag Milan, Vera en jij/, 'en dat zie je ook meteen');
});

test('lukt het aanpassen dan weer niet, dan zegt de app dat, en gaat het de keer erna alsnog goed', async () => {
  await nieuw(); await vul('Filmavond', 'milan'); kwijt.maak_groep = true; await druk('groepMaak'); await rust(200); kwijt = {}; stuk.voeg_toe = true; document.querySelector('#toast').textContent = '';
  await tikOp('lid', 'vera'); await druk('groepMaak'); await rust(200); assert.notEqual(melding(), ''); assert.equal(topS().k, 'nieuweGroep'); stuk = {}; await druk('groepMaak'); await rust(200);
  assert.deepEqual(op(), [['Filmavond', 'anna milan vera']]); assert.equal(topS().k, 'groep');
});

test('je zet er nog iemand bij terwijl de server bezig is: die zit er ook in', async () => {
  const [p, ja] = straks(); wachtOp.maak_groep = p; await nieuw(); await vul('Filmavond', 'milan'); const klaar = druk('groepMaak'); await rust(); await tikOp('lid', 'vera'); wachtOp = {}; ja(); await klaar; await rust(200);
  assert.deepEqual(op(), [['Filmavond', 'anna milan vera']]); assert.equal(topS().k, 'groep');
});

test('de server antwoordt niet, je gaat terug en begint opnieuw: wat je had staat er nog, en het blijft één groep', async () => {
  const [p, ja] = straks(); wachtOp.maak_groep = p; await nieuw(); await vul('Zondag', 'milan', 'wout'); void druk('groepMaak'); await rust(); back(); await rust(); assert.equal(topS(), undefined);
  await nieuw(); assert.match(beeld(), /id="g-naam"[^>]*value="Zondag"/); assert.deepEqual(topS().leden, ['milan', 'wout']); assert.match(beeld(), /data-lid="wout" aria-checked="true"/); await druk('groepMaak'); await rust();
  wachtOp = {}; ja(); await rust(400); assert.deepEqual(op(), [['Zondag', 'anna milan wout']]); assert.equal(topS().k, 'groep');
  closeSheet(); await nieuw(); assert.match(beeld(), /id="g-naam"[^>]*value=""/, 'daarna begin je weer leeg'); assert.deepEqual(topS().leden, []);
});

test('kwam hij toch aan, dan staat hij in je lijst, en maak je daarna gewoon een andere', async () => {
  await nieuw(); await vul('Zondag', 'milan'); kwijt.maak_groep = true; await druk('groepMaak'); kwijt = {}; await rust(200); back(); await rust();
  assert.deepEqual(B.groepen().lijst.map(g => g.naam), ['Zondag'], 'de lijst is meteen ververst'); await nieuw(); assert.deepEqual(topS().leden, []); await vul('Zondag', 'vera'); await druk('groepMaak'); await rust(200);
  assert.deepEqual(op(), [['Zondag', 'anna milan'], ['Zondag', 'anna vera']], 'aan de eerste verandert niets');
});

test('wie je koos is intussen geen vriend meer: die gaat uit je keuze, en de groep komt er gewoon', async t => {
  let nog = ['milan', 'wout', 'vera']; const { vrienden, maak_groep } = server; t.after(() => Object.assign(server, { vrienden, maak_groep }));
  Object.assign(server, { vrienden: () => vrienden().filter(p => nog.includes(p.gebruikersnaam)), maak_groep: a => (a.leden.every(n => nog.includes(n)) ? maak_groep(a) : nee('geen-vriend')) });
  await nieuw(); await vul('Filmavond', 'milan', 'wout'); stuk.maak_groep = true; await druk('groepMaak'); await rust(200); back(); await rust(); stuk = {};
  nog = ['milan', 'vera']; B.opnieuw(); await rust(200); await nieuw(); assert.match(beeld(), /value="Filmavond"/); assert.deepEqual(topS().leden, ['milan'], 'anders stond Wout er nog in, zonder vinkje om uit te zetten');
  await tikOp('lid', 'vera'); nog = ['milan']; await druk('groepMaak'); await rust(200); assert.match(melding(), /alleen je eigen vrienden/, 'dit toestel wist het nog niet');
  assert.deepEqual([topS().leden, zaal()], [['milan'], ['Jij', 'Milan']], 'na die melding klopt je keuze weer'); await druk('groepMaak'); await rust(200); assert.deepEqual(op(), [['Filmavond', 'anna milan']]); assert.equal(topS().k, 'groep');
});

test('je ging al weer uit de groep waar geen antwoord op kwam: daarna maak je gewoon een nieuwe', async () => {
  await nieuw(); await vul('Quizvrienden', 'milan'); kwijt.maak_groep = true; await druk('groepMaak'); kwijt = {}; await rust(200); back(); await rust();
  const [{ id }] = B.groepen().lijst; B.groep(id); await rust(200); assert.equal((await B.verlaat(id)).fout, undefined); await rust(200);
  await nieuw(); assert.deepEqual([topS().leden, topS().naam], [[], undefined], 'je begint leeg'); await vul('Iets heel nieuws', 'vera'); await druk('groepMaak'); await rust(200);
  assert.deepEqual(op(), [['Quizvrienden', 'milan'], ['Iets heel nieuws', 'anna vera']]); assert.equal(topS().k, 'groep');
});

test('en ook als je er op een ander toestel uit ging voordat dit toestel wist dat hij er was: één nieuwe, ook als dat eerst niet lukt', async () => {
  await nieuw(); await vul('Quizvrienden', 'milan'); kwijt.maak_groep = stuk.gesprekken = true; await druk('groepMaak'); await rust(200);
  const [eerste] = groepen.values(); eerste.leden = ['milan']; await druk('groepMaak'); await rust(200); assert.equal(topS().k, 'nieuweGroep'); assert.equal(groepen.size, 1, 'weer geen antwoord, en de server zei nog niets over de eerste');
  kwijt = { groep_leden: false }; let keer = 0; const { maak_groep } = server; server.maak_groep = a => { const uit = maak_groep(a); if (++keer === 2) kwijt.maak_groep = true; return uit };   // de nieuwe komt er wel, maar ook daarvan zie je het antwoord niet
  await druk('groepMaak'); await rust(200); assert.equal(topS().k, 'nieuweGroep'); server.maak_groep = maak_groep; kwijt = {}; stuk = {}; await druk('groepMaak'); await rust(200);
  assert.deepEqual(op(), [['Quizvrienden', 'milan'], ['Quizvrienden', 'anna milan']]); assert.equal(topS().k, 'groep');
});

test('je vrienden laden nog: dat staat er, en als ze er zijn verschijnen ze, ook als je al een naam typte', async () => {
  vergeetVrienden(); const [p, ja] = straks(); wachtOp.vrienden = p; await nieuw(); assert.match(tekst(), /Laden…/); assert.doesNotMatch(tekst(), /nog geen vrienden/);
  await typ('g-naam', 'Filmavond'); wachtOp = {}; ja(); await rust(200); assert.match(tekst(wie()), /Milan.*Vera.*Wout/); assert.equal(topS().naam, 'Filmavond'); await tikOpLid('vera'); assert.deepEqual(zaal(), ['Jij', 'Vera']);
});

test('je vrienden ophalen lukt niet: dat staat er, met een knop', async () => {
  vergeetVrienden(); stuk.vrienden = true; await nieuw(); await rust(200); assert.doesNotMatch(tekst(wie()), /nog geen vrienden/); assert.match(wie(), /data-act="vriendenOpnieuw"/);
  stuk = {}; B.opnieuw(); await rust(200); assert.match(tekst(wie()), /Milan.*Vera.*Wout/);
});

test('de zaal ophalen lukt niet: niemand heeft dan "nog niets gelogd", en met de knop gaat het alsnog', async () => {
  groepen.set('g1', { naam: 'Filmclub', leden: ['anna', 'milan'] }); gedaan = [{ ...m('milan'), soort: 'kijkbeurt', id: 'k1', moment: DAG, film_key: 'm1', film_id: 1, custom: false, t: null, r: 80, d: '2026-12-20', rev: null }];
  await C.laadGesprekken({ opnieuw: true }); stuk.groep_zaal = true; show({ k: 'groep', id: 'g1' }); await rust(200);
  assert.doesNotMatch(tekst(), /nog niets gelogd/); assert.match(tekst(), /Er ging iets mis|Geen internet/); assert.match(tekst(), /Paddington 2/, 'wat er wel is, blijft staan');
  await tikOp('stoel', 'milan'); assert.doesNotMatch(document.querySelector('#g-doek').innerHTML + tekst(), /nog niets gelogd/, 'ook niet als je een andere stoel kiest');
  stuk = {}; await druk('groepOpnieuw'); await rust(200); assert.doesNotMatch(tekst(), /Er ging iets mis|Geen internet/); assert.match(tekst(), /Milan, 20 dec/);
});

test('ook als alleen de activiteit niet lukt, staat dat er', async () => {
  groepen.set('g1', { naam: 'Filmclub', leden: ['anna', 'milan'] }); await C.laadGesprekken({ opnieuw: true }); stuk.groep_activiteit = true; show({ k: 'groep', id: 'g1' }); await rust(200);
  assert.match(tekst(), /Activiteit (Er ging iets mis|Geen internet)/); assert.equal(beeld().match(/data-act="groepOpnieuw"/g).length, 1); stuk.groep_zaal = true; vergeetGroepen(); closeSheet(); show({ k: 'groep', id: 'g1' }); await rust(200);
  assert.equal(beeld().match(/data-act="groepOpnieuw"/g).length, 1, 'mislukt er meer, dan staat er toch één knop');
});

test('staat op de eerste pagina niets wat je hier ziet, dan is er nog steeds Meer', async () => {
  const eigen = Array.from({ length: 30 }, (_, i) => ({ ...m('anna'), soort: 'kijklijst', id: 'w' + i, moment: DAG, film_key: 'm' + (100 + i), film_id: 100 + i, custom: false, t: null, r: null, d: null, rev: null }));
  gedaan = [...eigen, { ...m('milan'), soort: 'kijkbeurt', id: 'k1', moment: DAG, film_key: 'm1', film_id: 1, custom: false, t: null, r: 80, d: '2026-12-20', rev: null }]; groepen.set('g1', { naam: 'Filmclub', leden: ['anna', 'milan'] });
  await C.laadGesprekken({ opnieuw: true }); show({ k: 'groep', id: 'g1' }); await rust(200); assert.deepEqual([B.groep('g1').items.length, B.groep('g1').meer], [0, true]); await druk('groepMeer'); await rust(200); assert.match(tekst(), /Milan [^ ]+ .*zag Paddington 2/);
});
test('de naam van een groep melden kan alleen als een ander hem gaf (nummer 64)', async t => {
  flags.melden = true; t.after(() => { flags.melden = false }); const meld = () => /data-meld="groep"/.test(beeld());
  groepen.set('g1', { naam: 'Filmclub', door: 'milan', leden: ['anna', 'milan'] }).set('g2', { naam: 'Zondag', door: 'anna', leden: ['anna', 'milan'] }); await C.laadGesprekken({ opnieuw: true }); await rust(50);
  show({ k: 'groepMenu', id: 'g1' }); await rust(200); assert.equal(meld(), true); closeSheet(); show({ k: 'groepMenu', id: 'g2' }); await rust(200); assert.equal(meld(), false, 'je eigen naam');
  closeSheet(); show({ k: 'groepMenu', id: 'g1' }); await rust(50); await druk('groepNaam'); document.querySelector('#g-hernoem').value = 'Filmclub vrijdag'; await druk('groepHernoem'); await rust(200); assert.equal(groepen.get('g1').door, 'anna'); assert.equal(meld(), false, 'en nu is deze ook van jou');
});
test("'Gereed' op het toetsenbord: bij een nieuwe groep gaat het weg, en een andere naam wordt bewaard", async () => {
  await nieuw(); await typ('g-naam', 'Zondag'); assert.equal(await toets('g-naam', 'Enter'), 'dicht'); assert.deepEqual([topS().k, op()], ['nieuweGroep', []], 'je kiest nog wie erbij komt');
  groepen.set('g1', { naam: 'Filmclub', door: 'anna', leden: ['anna', 'milan'] }); await C.laadGesprekken({ opnieuw: true }); closeSheet(); show({ k: 'groepMenu', id: 'g1' }); await rust(200); await druk('groepNaam');
  const { dispatch } = await import('../src/core/actions.js'); document.querySelector('#panel [data-act="groepHernoem"]').click = () => dispatch('groepHernoem'); document.querySelector('#g-hernoem').value = 'Maandagclub';
  assert.equal(await toets('g-hernoem', 'Enter', { isComposing: true }), '', 'je kiest een voorstel van het toetsenbord'); assert.equal(op()[0][0], 'Filmclub');
  assert.equal(await toets('g-hernoem', 'Enter'), 'dicht'); await rust(200); assert.equal(op()[0][0], 'Maandagclub'); assert.doesNotMatch(beeld(), /g-hernoem/);
});
/** Een rij in de lijst met vrienden, die los wordt bijgewerkt. */
async function tikOpLid(naam) { const { handle } = await import('../src/core/actions.js'); assert.ok(wie().includes(`data-lid="${naam}"`)); handle({ dataset: { lid: naam }, getAttribute: () => null }); await rust() }
