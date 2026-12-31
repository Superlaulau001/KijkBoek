// De leden van een echte groep: dezelfde schermen en knoppen als in groep-leden.test.js, met een nagebootste server die traag is, nee zegt, of niet te bereiken is,
// en waar ook een ander iets kan veranderen terwijl jij kijkt.
import { leegToestel } from './hulp/toestel.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mem } from './hulp/browser.js';
import { flags } from '../src/flags.js';
mem.set('kb-account', JSON.stringify({ id: 'acc-anna' })); globalThis.ResizeObserver = class { observe() {} };
Object.assign(flags, { accounts: true, vrienden: true, chat: true, groepen: true, vriendenDemo: false });
const { back, beeld, closeSheet, denk, druk, knoppen, lijst, rijen, rust, show, stapel, tekst, tikOp, topS, typ } = await import('./hulp/groepscherm.js');
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js'), { laadProfiel } = await import('../src/core/gedeeld/profiel.js');
const { addTexts } = await import('../src/core/i18n/index.js'); addTexts('nl', (await import('../src/features/chat/nl.json', { with: { type: 'json' } })).default, 'chat');   // niet chat/index.js: die gaat live, en dan stopt de test niet
await import('../src/features/groepen/index.js'); await import('../src/features/chat/gesprek-actions.js');
const B = await import('../src/features/vrienden/echt-bron.js'), C = await import('../src/features/chat/logic.js');
const { vergeetGroepen } = await import('../src/features/groepen/echt-bron.js'), { zetConcept } = await import('../src/features/chat/concept.js');
const { chatDeel } = await import('../src/features/chat/lijst-screen.js'), { groepenDeel } = await import('../src/features/groepen/kaart-screen.js');

const CLUB = '22222222-0000-4000-8000-000000000001', DAG = '2026-12-20T10:00:00.000000+00:00', EVIL = '<img src=x onerror=alert(1)>';
const NAAM = { anna: 'Anna', milan: 'Milan', wout: 'Wout', vera: 'Vera', gemeen: EVIL }, m = n => ({ gebruikersnaam: n, weergavenaam: NAAM[n] });
let clubnaam, leden, rol, stuk, vragen, wachtOp;   // stuk: {functie: fout}; wachtOp: {functie: belofte}, de server doet het pas daarna
const nee = fout => ({ nee: fout }), mag = () => (!leden.includes('anna') ? nee('niet-gevonden') : rol.anna === 'beheerder' ? null : nee('geen-beheerder'));
const server = {
  gesprekken: () => (leden.includes('anna') ? [{ id: CLUB, soort: 'groep', naam: clubnaam, gebruikersnaam: null, weergavenaam: null, kan_sturen: true, ongelezen: 0, gelezen_tot: 0, laatste_volgnr: null, laatste_moment: DAG,
    leden: leden.length, gezichten: leden.map(m), gedempt: false }] : []),
  groep_leden: () => (leden.includes('anna') ? leden.map(n => ({ ...m(n), rol: rol[n] || 'lid', relatie: n === 'anna' ? 'jezelf' : n === 'milan' ? 'vrienden' : null, films_zichtbaar: true, goud: false })) : nee('niet-gevonden')),
  groep_zaal: () => [], groep_activiteit: () => [], mijn_groepen: () => [], vrienden: () => [{ ...m('milan'), status: 'vrienden', sinds: DAG }], berichten: () => [], gelezen: () => true,
  haal_weg({ naam }) { const fout = mag(); if (fout) return fout; const erin = leden.includes(naam); leden = leden.filter(n => n !== naam); return erin },
  maak_beheerder({ naam }) { const fout = mag() || (!leden.includes(naam) && nee('niet-gevonden')); if (fout) return fout; rol[naam] = 'beheerder'; return true }
};
zetClientVoorTest({
  rpc: async (wat, a = {}) => {
    vragen.push(wat); await wachtOp[wat]; const r = stuk[wat] ? nee(stuk[wat]) : server[wat]?.(a) ?? null; if (!r?.nee) return { data: r, error: null };
    return { data: null, error: r.nee === 'geen internet' ? { message: 'TypeError: Failed to fetch' } : { code: 'P0001', message: r.nee } };
  },
  from: () => ({ select: () => ({ maybeSingle: async () => ({ data: { gebruikersnaam: 'anna', weergavenaam: 'Anna', openbaar: true }, error: null }) }) })
});
const TEL = wat => vragen.filter(v => v === wat).length, melding = () => document.querySelector('#toast').textContent, namen = html => rijen(html).filter(Array.isArray).map(r => r[0]);
beforeEach(async () => {
  closeSheet(); vergeetGroepen(); C.vergeetChat(); leegToestel(); clubnaam = 'Filmclub'; leden = ['anna', 'milan', 'wout', 'vera']; rol = { anna: 'beheerder' }; stuk = {}; wachtOp = {}; vragen = []; document.querySelector('#toast').textContent = '';
  await laadProfiel(); B.vrienden(); await rust();
});
async function naarLeden() { show({ k: 'groep', id: CLUB }, { fresh: true }); await rust(); show({ k: 'groepMenu', id: CLUB }); await druk('groepLeden'); await rust(); assert.deepEqual(namen(), ['Jij', ...leden.slice(1).map(n => NAAM[n]).sort()].map(n => n.replace(/</g, '&lt;').replace(/>/g, '&gt;'))) }
/** Tot en met de tweede tik. De server heeft dan nog niet geantwoord. */
async function vraag(naam, knop) { await tikOp('groepLid', naam); await druk(knop); denk(); await druk(knop) }

test('een trage server: de knop zegt dat hij bezig is, nog eens tikken doet niets, en de lijst verandert pas als het echt gebeurd is', async () => {
  await naarLeden(); let ja; wachtOp.haal_weg = new Promise(r => { ja = r }); await vraag('vera', 'lidWeg');
  assert.match(tekst(), /Vera ziet de groep .* Bezig…$/); assert.match(beeld(), /data-act="lidWeg"[^>]*disabled/); await druk('lidWeg'); await druk('lidWeg'); assert.equal(TEL('haal_weg'), 1);
  assert.equal(B.groep(CLUB).groep.aantal, 4); assert.equal(melding(), ''); ja(); await rust(200);
  assert.equal(melding(), 'Vera is uit de groep gehaald'); assert.deepEqual([topS().k, namen()], ['groepLeden', ['Jij', 'Milan', 'Wout']]); assert.match(tekst(), /^Leden 3 mensen in Filmclub/);
  back(); assert.match(tekst(), /^Filmclub 3 mensen Leden 3/); back(); assert.equal(B.groepen().lijst[0].aantal, 3);
});

test('geen verbinding: een melding, het venster blijft staan, en met dezelfde knop probeer je het nog eens', async () => {
  await naarLeden(); stuk = { haal_weg: 'geen internet' }; await vraag('vera', 'lidWeg'); await rust(200);
  assert.match(melding(), /^Er ging iets mis bij de server|^Geen internet/); assert.equal(topS().k, 'groepLid'); assert.deepEqual(knoppen(), [['Ja, eruit halen', 'lidWeg']]); assert.doesNotMatch(beeld(), /disabled/);
  assert.equal(B.groep(CLUB).groep.aantal, 4, 'niets half gedaan'); stuk = {}; await druk('lidWeg'); await rust(200); assert.equal(melding(), 'Vera is uit de groep gehaald'); assert.deepEqual(namen(), ['Jij', 'Milan', 'Wout']);
});

test('het lukte wel maar het antwoord kwam niet aan: daarna staat er wat er echt gebeurd is', async () => {
  await naarLeden(); const echt = server.haal_weg; server.haal_weg = a => { echt(a); return nee('geen internet') };
  try { await vraag('vera', 'lidWeg'); await rust(200) } finally { server.haal_weg = echt }
  assert.equal(tekst(), 'Vera Vera zit niet meer in deze groep.'); assert.deepEqual(knoppen(), []); back(); assert.deepEqual(namen(), ['Jij', 'Milan', 'Wout']);
});

test('je veegt het venster weg terwijl het nog loopt: je hoort toch hoe het afliep, en er gaat geen ander venster dicht', async () => {
  await naarLeden(); let ja; wachtOp.maak_beheerder = new Promise(r => { ja = r }); await vraag('wout', 'lidBeheerder'); back(); await tikOp('groepLid', 'vera'); ja(); await rust(200);
  assert.equal(melding(), 'Wout is nu ook beheerder'); assert.deepEqual([topS().k, topS().lid, knoppen().length], ['groepLid', 'vera', 3]); back();
  assert.deepEqual(rijen().map(r => r.slice(0, 2)), [['Jij', 'beheerder'], ['Wout', '@wout beheerder'], ['Milan', '@milan'], ['Vera', '@vera']]);
});

test('die persoon ging net zelf weg: dat zeggen we, en het venster gaat dicht', async () => {
  await naarLeden(); await tikOp('groepLid', 'vera'); await druk('lidBeheerder'); denk(); leden = leden.filter(n => n !== 'vera'); await druk('lidBeheerder'); await rust(200);
  assert.equal(melding(), 'Vera zit niet meer in deze groep.'); assert.deepEqual([topS().k, namen()], ['groepLeden', ['Jij', 'Milan', 'Wout']]);
});

test('je bent geen beheerder meer: een melding, en de knoppen gaan weg', async () => {
  await naarLeden(); await tikOp('groepLid', 'milan'); await druk('lidWeg'); denk(); rol = { milan: 'beheerder' }; await druk('lidWeg'); await rust(200);
  assert.equal(melding(), 'Alleen een beheerder van de groep kan dit.'); assert.deepEqual([topS().k, knoppen()], ['groepLid', [['Profiel bekijken', 'vriend']]]); back();
  assert.deepEqual(rijen().map(r => r[2]), ['', 'vriend', 'vriend', 'vriend'], 'een tik is nu het profiel'); back(); assert.doesNotMatch(tekst(), /Naam wijzigen/);
});

test('een ander haalt iemand weg terwijl jij kijkt: de lijst klopt meteen, en wat je zocht blijft staan', async () => {
  await naarLeden(); const anders = async () => { C.opSein({ soort: 'groep', gesprek: CLUB, volgnr: 0 }); await rust(200) };
  await typ('gl-zoek', 'e'); assert.deepEqual(namen(lijst()), ['Vera']); leden = leden.filter(n => n !== 'vera'); await anders(); assert.equal(tekst(lijst()), 'Niemand gevonden met die naam.'); await typ('gl-zoek', '');
  assert.deepEqual(namen(lijst()), ['Jij', 'Milan', 'Wout']); await tikOp('groepLid', 'wout'); await druk('lidWeg'); await anders(); assert.deepEqual(knoppen(), [['Ja, eruit halen', 'lidWeg']], 'er veranderde niets voor hem: de vraag blijft staan');
  leden = leden.filter(n => n !== 'wout'); await anders(); assert.equal(tekst(), 'Wout Wout zit niet meer in deze groep.'); assert.deepEqual(knoppen(), []); assert.deepEqual(stapel().map(d => d.k), ['groep', 'groepMenu', 'groepLeden', 'groepLid'], 'niets springt dicht onder je vinger');
  back(); assert.deepEqual(namen(), ['Jij', 'Milan']);
});

test('een naam met html erin is overal gewoon tekst', async () => {
  leden = ['anna', 'gemeen']; await naarLeden(); const veilig = () => assert.doesNotMatch(beeld(), /<img src=x/); veilig(); await tikOp('groepLid', 'gemeen'); veilig(); assert.match(beeld(), /&lt;img src=x/);
  await druk('lidBeheerder'); veilig(); denk(); await druk('lidBeheerder'); await rust(200); assert.equal(melding(), EVIL + ' is nu ook beheerder'); veilig();
  await tikOp('groepLid', 'gemeen'); await druk('lidWeg'); veilig(); leden = ['anna']; C.opSein({ soort: 'groep', gesprek: CLUB, volgnr: 0 }); await rust(200); veilig(); assert.match(tekst(), /zit niet meer in deze groep/);
});

/** Jij wordt eruit gehaald: de server zegt het je met een seintje, en daarna staat de groep niet meer in je lijst. */
async function jijEruit() { leden = leden.filter(n => n !== 'anna'); C.SEIN.bundelMs = 0; C.opSein({ soort: 'groep', gesprek: CLUB, volgnr: 0 }); await new Promise(r => setTimeout(r, 10)); await rust(200) }
const EERUIT = 'Filmclub Je zit niet meer in deze groep.', deel = s => document.querySelector(s);

test('je hebt de groepschat open en wordt eruit gehaald: de naam blijft staan, zonder menu, en het tekstvak is weg', async () => {
  deel('#ch-tekst').value = 'Ik typ net iets'; B.gesprekken(); await rust(); show({ k: 'gesprek', id: CLUB }, { fresh: true }); await rust(); for (const x of [/data-groep-menu=/, /data-act="gesprekKop"/, /id="ch-tekst"/]) assert.match(beeld(), x);
  await jijEruit(); assert.equal(topS().k, 'gesprek', 'het scherm gaat niet dicht'); const kop = deel('#panel .kopbalk').outerHTML;
  assert.equal(tekst(kop), 'Filmclub'); assert.match(kop, /<h1>Filmclub<\/h1>/, 'VoiceOver gaat hierna verder bij de naam'); assert.match(kop, /gteken/); assert.equal(kop.match(/<button/g).length, 1, 'alleen terug'); assert.equal(tekst(deel('#ch-berichten').innerHTML), 'Je zit niet meer in deze groep.');
  assert.equal(deel('.gvoet').outerHTML, '<div class="gvoet"></div>'); assert.deepEqual(B.gesprekken().lijst, []); closeSheet();
  show({ k: 'gesprek', id: CLUB }, { fresh: true }); assert.equal(tekst(), EERUIT); assert.doesNotMatch(beeld(), /ch-tekst|data-groep-menu/);
  leden = ['anna', 'milan']; await C.laadGesprekken({ opnieuw: true }); await rust(); closeSheet(); show({ k: 'gesprek', id: CLUB }, { fresh: true }); assert.match(beeld(), /id="ch-tekst"/, 'zet iemand je er weer in, dan gaat het gewoon verder');
});

// Keuring 29 december 2026, onder 'Kleinigheden': je zag alleen nog dat je er niet meer in zat, en wat je typte was weg
test('wat je al typte, en wat er net niet meer in mocht, blijft staan als je eruit gehaald wordt: dan kun je het nog kopiëren', async () => {
  B.gesprekken(); await rust(); show({ k: 'gesprek', id: CLUB }, { fresh: true }); await rust(); zetConcept(CLUB, 'Zullen we <b>vrijdag</b>?'); await jijEruit();
  let voet = deel('.gvoet').outerHTML; assert.match(voet, /<p class="grest">.*Zullen we &lt;b&gt;vrijdag&lt;\/b&gt;\?<\/p>/s); assert.doesNotMatch(voet, /textarea|stuurBericht/); closeSheet(); zetConcept(CLUB, '');
  leden = ['anna', 'milan']; await C.laadGesprekken({ opnieuw: true }); await rust(); show({ k: 'gesprek', id: CLUB }, { fresh: true }); await rust();   // je bent er weer in, en nu merk je het pas bij het versturen
  leden = ['milan']; stuk = { stuur: 'niet-gevonden' }; await B.stuur(CLUB, { tekst: 'Tot vrijdag dan!' }); await rust(200);
  assert.match(tekst(deel('#ch-berichten').innerHTML), /^Je zit niet meer in deze groep\. .*Tot vrijdag dan! .*Niet verstuurd\. Verwijderen$/); assert.doesNotMatch(deel('#ch-berichten').innerHTML, /data-bericht-opnieuw/, 'dat lukt toch niet'); voet = deel('.gvoet').outerHTML; assert.equal(voet, '<div class="gvoet"></div>');
});

test('een gedempte groep herken je: in de lijst met gesprekken en op zijn kaart', async () => {
  const teken = html => (html.match(/class="vstil"/g) || []).length; B.gesprekken(); await rust(); assert.deepEqual([teken(chatDeel()), teken(groepenDeel())], [0, 0]);
  await B.demp(CLUB, true); assert.deepEqual([teken(chatDeel()), teken(groepenDeel())], [1, 1]); for (const html of [chatDeel(), groepenDeel()]) assert.match(tekst(html), /Filmclub.* gedempt/, 'en VoiceOver zegt het');
});

test('je staat op de groep, in het menu, bij de leden, of bij één lid en wordt eruit gehaald: overal dezelfde zin', async () => {
  const wegen = { groep: [], groepMenu: ['menu'], groepLeden: ['menu', 'leden'], groepLid: ['menu', 'leden', 'lid'], hernoem: ['menu', 'naam'], erbij: ['menu', 'erbij'] };
  for (const [waar, stappen] of Object.entries(wegen)) {
    closeSheet(); vergeetGroepen(); C.vergeetChat(); leegToestel(); leden = ['anna', 'milan', 'wout', 'vera']; show({ k: 'groep', id: CLUB }, { fresh: true }); await rust(200);
    for (const s of stappen) { if (s === 'menu') show({ k: 'groepMenu', id: CLUB }); if (s === 'leden') await druk('groepLeden'); if (s === 'lid') await tikOp('groepLid', 'vera'); if (s === 'naam') await druk('groepNaam'); if (s === 'erbij') await druk('groepPlus') } await rust();
    assert.notEqual(tekst(), EERUIT, waar); await jijEruit(); assert.equal(tekst(), EERUIT, waar); assert.deepEqual(knoppen(), [], waar); while (stapel().length > 1) { back(); assert.equal(tekst(), EERUIT, waar + ', en terug') }
  }
});

test('je haalt iemand weg terwijl een andere beheerder jou net verwijderde: er staat wat er aan de hand is', async () => {
  await naarLeden(); await tikOp('groepLid', 'vera'); await druk('lidWeg'); denk(); leden = leden.filter(n => n !== 'anna'); await druk('lidWeg'); await rust(200);
  assert.equal(melding(), 'Je zit niet meer in deze groep.'); assert.equal(tekst(), EERUIT); assert.deepEqual(knoppen(), []); back(); assert.equal(tekst(), EERUIT); assert.ok(leden.includes('vera'));
});

test('ook als je eruit bent, is de naam van de groep gewoon tekst, en gaat hij langs het woordfilter', async () => {
  clubnaam = EVIL + ' Kutfilm';
  for (const [waar, ga] of [['groep', () => show({ k: 'groep', id: CLUB }, { fresh: true })], ['gesprek', () => show({ k: 'gesprek', id: CLUB }, { fresh: true })], ['lid', async () => { show({ k: 'groep', id: CLUB }, { fresh: true }); await rust(); show({ k: 'groepLeden', id: CLUB }); await tikOp('groepLid', 'vera') }]]) {
    leden = ['anna', 'milan', 'vera']; vergeetGroepen(); C.vergeetChat(); leegToestel(); B.gesprekken(); await rust(200); await ga(); await rust(); await jijEruit(); if (waar === 'gesprek') { closeSheet(); await ga() }
    assert.match(beeld(), /&lt;img src=x onerror=alert\(1\)&gt; K•+/, waar); assert.doesNotMatch(beeld(), /<img src=x/, waar); assert.match(tekst(), /Je zit niet meer in deze groep\.$/, waar); closeSheet();
  }
});
