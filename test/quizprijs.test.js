// Het kaartje van wie de filmquiz won (features/quizprijs): het hele verloop in het voorbeeld, elke stand van de kaart in het gesprek, de controles van het
// formulier, dubbele tikken, terug terwijl hij verstuurd wordt, wat de server terugzegt, andere kaartjes, uitloggen, een ander account, en of er geen plaatjes in
// het geheugen blijven hangen. Geen netwerk. Wat de laag met de kaartjes zelf doet (openen, uitloggen, een ander scherm): tools/rooktest/quizprijs.mjs.
import { mem } from './hulp/browser.js';
import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const zetAccount = id => (id ? mem.set('kb-account', JSON.stringify({ id })) : mem.delete('kb-account')); zetAccount('acc-a');
const { flags } = await import('../src/flags.js');
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const { setSetting } = await import('../src/core/settings.js');
const { META } = await import('../src/core/tmdb/meta.js');
const { BEDENKTIJD, dispatch, handle } = await import('../src/core/actions.js');
const { back, show, topS, closeSheet } = await import('../src/core/sheets.js');
const D = await import('../src/features/quiz/demo/bron.js'), E = await import('../src/features/quiz/echt.js'), V = await import('../src/features/vrienden/demo/bron.js');
const { bron } = await import('../src/features/quiz/bron.js'), { VAN_SERVER } = await import('../src/core/gedeeld/quiz.js');
await import('../src/features/quizprijs/index.js');
const { kaartHtml, kaartRegel } = await import('../src/features/quizprijs/kaart-screen.js');
const C = await import('../src/features/quizprijs/concept.js'), L = await import('../src/features/quizprijs/logic.js'), P = await import('../src/features/quizprijs/plaatjes.js');
const F = await import('../src/features/quizprijs/fouten.js'), { filmkeuze } = await import('../src/features/quizprijs/filmkeuze.js');
const nl = JSON.parse(readFileSync('src/features/quizprijs/nl.json', 'utf8')), en = JSON.parse(readFileSync('src/features/quizprijs/en.json', 'utf8'));

const G = 'quiz-fillem', EEN = 11, TWEE = 12; META.set(EEN, { t: 'Paddington 2', p: '/1.jpg' }); META.set(TWEE, { t: 'Flow', p: '/2.jpg' }); META.set(13, { t: 'Zonder affiche' });
const stil = async () => { for (let i = 0; i < 8; i++) await new Promise(r => setImmediate(r)) };
const berichten = soort => V.gesprek(G).berichten.filter(b => b.kaart === soort), kaart = (soort = 'gewonnen') => kaartHtml(berichten(soort).at(-1), G);
const kaal = html => html.replace(/<svg[^]*?<\/svg>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
/** Meedoen, spelen en winnen in het voorbeeld. */
async function win() { await D.doeMee('demo-0', true); for (let i = 0; i < 3; i++) D.volgendMoment(); D.doeAlsofGewonnen(); await stil() }
const vol = () => { const p = bron().prijs(G).prijs; return { filmId: EEN, film2Id: TWEE, bioscoop: 'Pathé Tuschinski', dag: p.eersteDag, dagdeel: 'avond' } };

beforeEach(() => { setSetting('taal', 'nl'); zetAccount('acc-a'); D.vergeet(); V.vergeet(); L.vergeetStand(); C.vergeetConcepten(); P.vergeetPlaatjes() });
afterEach(() => { D.vergeet(); closeSheet(); mock.restoreAll() });

test('de hele weg in het voorbeeld: winnen, invullen, versturen, en dan de echte kaartjes', async () => {
  await win(); let h = kaart(); assert.match(h, /Gefeliciteerd/); assert.match(h, new RegExp(`data-qp-vul="${G}"`)); assert.match(h, /data-act="qpKaart"/, 'een tik op het kaartje zelf doet het ook');
  assert.match(kaal(h), /Welke film\? Welke bioscoop\? Welke dag\? Hoe laat ongeveer\? Vul in Kan tot en met \S+dag \d+ \S+$/);
  C.kiesFilm(G, 1, EEN); h = kaal(kaart()); assert.match(h, /Paddington 2 Welke bioscoop\?/); assert.match(h, /Ga verder/, 'er staat al iets op');
  C.kiesFilm(G, 1, 13); assert.match(kaal(kaart()), /^\S.* Z Zonder affiche Welke bioscoop\?/, 'een film zonder affiche: zijn eerste letter, want de titel staat er al naast');
  C.zetIn(G, vol()); assert.equal((await C.verstuur(G)).ok, true); h = kaart();
  assert.match(kaal(h), /Paddington 2 Of anders: Flow Pathé Tuschinski \S+dag \d+ \S+ Avond We kopen je kaartjes\. Je krijgt ze hier\.$/); assert.doesNotMatch(h, /<button/, 'er valt niets meer te doen');
  assert.equal((await C.verstuur(G)).fout, 'al-ingevuld');
  D.volgendMoment(); await stil(); assert.doesNotMatch(kaart(), /qpstrook/, 'de strook is eraf'); h = kaart('kaartjes'); assert.match(h, new RegExp(`data-qp-bekijk="${G}"`)); assert.match(h, /Hier zijn je kaartjes/);
  const { paden } = await P.haalPaden(G); assert.equal(paden.length, 1);
});

test('de uitslag in de quizgroep, de regels in de lijst met gesprekken, en een soort die deze app niet kent', () => {
  assert.match(kaartHtml({ id: 'x', kaart: 'uitslag' }, 'quiz-groep'), /<button[^>]* data-act="quiz"/);
  for (const taal of ['nl', 'en']) { setSetting('taal', taal); for (const k of ['uitslag', 'gewonnen', 'doorgegeven', 'kaartjes']) assert.equal(kaartRegel({ kaart: k }), (taal === 'nl' ? nl : en).lijst[k]) }
  assert.equal(kaartHtml({ id: 'x', kaart: 'loterij' }, G), ''); assert.equal(kaartRegel({ kaart: 'loterij' }), '');
});

test('het formulier: wat er nog mist, in de volgorde van het kaartje', async () => {
  await win(); const p = D.prijs(G).prijs, m = wat => C.mist({ ...vol(), ...wat }, p);
  assert.deepEqual([m({ filmId: null, bioscoop: '' }), m({ bioscoop: '   ' }), m({ bioscoop: 'x' }), m({ dag: '' }), m({ dagdeel: '' }), m({ dagdeel: 'nacht' })], ['film', 'bioscoop', 'bioscoop', 'dag', 'dagdeel', 'dagdeel']);
  assert.deepEqual([m({}), m({ film2Id: null })], ['', ''], 'een tweede film hoeft niet');
});
test('de dag: van de eerste tot en met de laatste; een iPhone laat ook andere toe', () => {
  const p = { eersteDag: '2027-01-17', laatsteDag: '2027-03-15' };
  assert.deepEqual(['2027-01-16', '2027-01-17', '2027-03-15', '2027-03-16', ''].map(d => C.dagMis(d, p)), ['vroeg', '', '', 'ver', '']);
  assert.equal(C.mist({ filmId: EEN, bioscoop: 'Lux', dagdeel: 'avond', dag: '2027-01-16' }, p), 'vroeg');
});
test('twee keer dezelfde film kan niet, en de naam van de bioscoop gaat schoon weg', async () => {
  await win(); C.kiesFilm(G, 1, EEN); C.kiesFilm(G, 2, EEN); assert.equal(C.conceptVan(G).film2Id, null); C.kiesFilm(G, 2, TWEE); C.kiesFilm(G, 1, TWEE); assert.deepEqual([C.conceptVan(G).filmId, C.conceptVan(G).film2Id], [TWEE, null]);
  C.zetIn(G, { ...vol(), bioscoop: '  Lux \n  Nijmegen\t' }); await C.verstuur(G); assert.equal(D.prijs(G).prijs.bioscoop, 'Lux Nijmegen');
});

// ---------- met de echte bron: een nagebootste server ----------
const NU = Date.parse('2027-01-14T12:05:00Z'), VLAGGEN = ['vrienden', 'chat', 'groepen', 'melden', 'quiz'];
let rij, fout = null, wacht = null, zoek = false, roep = [], chat = [];   // zoek: de server doet het wel, maar zijn antwoord komt niet aan
const basis = () => ({ id: 'p1', stand: 'invullen', plek: 1, tot: '2027-01-21T22:59:00Z', eerste_dag: '2027-01-17', laatste_dag: '2027-03-15', film_id: null, film2_id: null, bioscoop: null, dag: null, dagdeel: null,
  ingevuld_op: null, gestuurd_op: null, beelden: [], genre: 'horror', maandag: '2027-01-11' });
const ingevuld = () => ({ ...basis(), stand: 'ingevuld', film_id: EEN, film2_id: TWEE, bioscoop: 'Lux, Nijmegen', dag: '2027-01-23', dagdeel: 'middag' });
const opslag = { bak: '', haal: async () => ({ data: new Blob(['x'], { type: 'image/png' }) }) };
zetClientVoorTest({
  rpc: async (naam, args) => {
    if (naam === 'gesprekken') return { data: chat.length ? [{ id: G, soort: 'fillem', kan_sturen: true, laatste_volgnr: chat.length, laatste_moment: chat.at(-1).created_at }] : [] };
    if (naam === 'berichten') return { data: chat.filter(b => b.volgnr > (args.na_volgnr ?? 0)) };
    if (!naam.startsWith('quiz_')) return { data: null };
    if (mem.get('kb-account').includes('acc-b')) return { data: basis() };
    roep.push(naam); const toen = rij; if (wacht) await wacht; if (fout) return { data: null, error: { code: 'P0001', message: fout } };
    if (naam !== 'quiz_kaartje') return { data: toen };   // hoe het stond toen je het vroeg, ook als het antwoord pas later komt
    rij = { ...rij, stand: 'ingevuld', film_id: args.film, film2_id: args.film2, bioscoop: args.bioscoop, dag: args.dag, dagdeel: args.dagdeel }; if (zoek) throw new TypeError('Failed to fetch'); return { data: rij };
  },
  storage: { from: bak => { opslag.bak = bak; return { download: pad => opslag.haal(pad) } } }
});
/** De rest van de test tegen de nagebootste server. */
function echteServer(t) {
  mock.timers.enable({ apis: ['Date'], now: NU }); const was = VLAGGEN.map(v => flags[v]); for (const v of VLAGGEN) flags[v] = true; E.vergeet(); rij = basis(); fout = wacht = null; zoek = false; roep = []; chat = [];
  t.after(() => { VLAGGEN.forEach((v, i) => { flags[v] = was[i] }); E.vergeet(); vergeetChat(); mock.timers.reset() });
}
const echt = (soort = 'gewonnen') => kaartHtml({ id: 'b1', kaart: soort }, G);
const vrienden = (await import('../src/features/vrienden/bron.js')).bron, { vergeetChat } = await import('../src/features/chat/logic.js');
/** Er komt een bericht in het gesprek met Fillem. */
async function stuurt(soort = null, extra) {
  chat.push({ id: 'b' + chat.length, volgnr: chat.length + 1, van_mij: false, tekst: 'Hoi', kaart: soort, created_at: '2027-01-14T11:00:00Z', ...extra }); await vrienden().laadGesprek(G, true); await stil();
}
const berichtMet = soort => vrienden().gesprek(G).berichten.filter(b => b.kaart === soort).at(-1);

test('elke stand van het kaartje: laden, invullen, ingevuld, gestuurd en voorbij', async t => {
  echteServer(t); let h = echt(); assert.match(h, /Laden/); assert.doesNotMatch(h, /<button/); assert.match(h, /qpstrook/, 'even hoog als straks, dus er springt niets');
  await stil(); h = kaal(echt('doorgegeven')); assert.match(h, /^Goed nieuws/); assert.match(h, /Vul in Kan tot en met donderdag 21 januari$/);
  const zie = async wat => { rij = wat; L.weer(); echt(); await stil(); return echt() };
  h = await zie(ingevuld()); assert.match(kaal(h), /Paddington 2 Of anders: Flow Lux, Nijmegen Zaterdag 23 januari Middag We kopen je kaartjes\. Je krijgt ze hier\.$/); assert.doesNotMatch(h, /<button|qpKaart/);
  h = await zie({ ...ingevuld(), stand: 'gestuurd', gestuurd_op: '2027-01-15T10:00:00Z', beelden: ['p1/a.png'] }); assert.match(h, /Lux, Nijmegen/); assert.doesNotMatch(h, /qpstrook/);
  assert.doesNotMatch(await zie({ ...basis(), stand: 'gestuurd', gestuurd_op: '2027-01-15T10:00:00Z' }), /qpboven/, 'niets ingevuld, en toch gestuurd: dan geen leeg kaartje');
  assert.match(kaal(await zie({ ...basis(), stand: 'voorbij', tot: '2027-01-13T22:59:00Z' })), /De tijd is om\.$/);
  assert.match(kaal(await zie({ ...ingevuld(), stand: 'voorbij' })), /Lux, Nijmegen .*Dit kaartje geldt niet meer\.$/, 'doorgegeven terwijl de tijd nog niet om was');
  assert.match(kaal(await zie({ ...ingevuld(), stand: 'voorbij', ingevuld_op: '2027-01-12T10:00:00Z', tot: '2027-01-13T22:59:00Z' })), /Dit kaartje geldt niet meer\.$/, 'op tijd ingevuld, en daarna uitgesloten');
});
test('de quiz gaat met de noodrem uit: wie al won houdt zijn kaartjes, en alleen de knop naar de top 5 is weg', async t => {
  echteServer(t); assert.match(kaartHtml({ id: 'u1', kaart: 'uitslag' }, G), /data-act="quiz"/); flags.quiz = false;
  const u = kaartHtml({ id: 'u1', kaart: 'uitslag' }, G); assert.match(kaal(u), /uitslag/i); assert.doesNotMatch(u, /<button/, 'de quizpagina is er dan niet');
  echt(); await stil(); assert.match(kaal(echt()), /Vul in Kan tot en met donderdag 21 januari$/); C.zetIn(G, { filmId: EEN, film2Id: null, bioscoop: 'Lux', dag: '2027-01-23', dagdeel: 'avond' });
  assert.equal((await C.verstuur(G)).ok, true); assert.match(kaal(echt()), /We kopen je kaartjes/); rij = gestuurd(); nepPlaatjes(t);
  await stuurt('kaartjes'); assert.equal((await P.haalPaden(G, true)).paden.length, 2); const k = kaartHtml(berichtMet('kaartjes'), G); assert.match(k, /data-qp-bekijk/); assert.doesNotMatch(kaal(k), /niet meer/);
});
test('laden lukt niet: dan staat er Opnieuw, en die tik vraagt het één keer', async t => {
  echteServer(t); fout = 'stuk'; echt(); await stil(); let h = echt(); assert.match(h, new RegExp(`data-qp-opnieuw="${G}"`)); assert.match(kaal(h), /Opnieuw Laden is niet gelukt\.$/);
  for (let i = 0; i < 5; i++) { echt(); await stil() } assert.equal(roep.length, 1, 'vaak tekenen vraagt het niet steeds opnieuw');
  let los; wacht = new Promise(r => { los = r }); fout = null; const tik = () => handle({ dataset: { qpOpnieuw: G } }, {}); tik(); tik(); assert.match(echt(), /Laden/); los(); await stil(); assert.equal(roep.length, 2); assert.match(echt(), /Vul in/);
});
test('is de prijs er niet meer (na een maand ruimt de server hem op), dan zeggen beide berichten dat', async t => {
  echteServer(t); rij = { ...ingevuld(), stand: 'gestuurd', gestuurd_op: '2027-01-15T10:00:00Z', beelden: ['p1/a.png'] }; await stuurt('kaartjes'); echt(); await stil(); const b = berichtMet('kaartjes');
  assert.match(kaartHtml(b, G), /data-qp-bekijk/); fout = 'niet-gevonden'; L.weer(); echt(); await stil();
  assert.match(kaal(echt()), /Dit kaartje geldt niet meer\.$/); assert.match(kaal(kaartHtml(b, G)), /De kaartjes zijn er niet meer\.$/); assert.doesNotMatch(echt() + kaartHtml(b, G), /<button/);
  fout = null; L.weer(); echt(); await stil(); assert.match(kaartHtml(b, G), /data-qp-bekijk/, 'en is hij er toch, dan komt alles terug');
});
test('bijhouden: na een minuut opnieuw, en meteen als je terugkomt in de app of weer internet hebt', async t => {
  echteServer(t); echt(); await stil(); echt(); await stil(); assert.equal(roep.length, 1); mock.timers.tick(L.GELDIG + 1); echt(); await stil(); assert.equal(roep.length, 2); L.weer(); echt(); await stil(); assert.equal(roep.length, 3);
});
test('stuurt Fillem iets, dan vragen we meteen hoe het nu staat; stuur je zelf iets, dan niet', async t => {
  echteServer(t); const zie = async van_mij => { await stuurt(null, { van_mij }); echt(); await stil(); return roep.length }; assert.deepEqual([await zie(false), await zie(true), await zie(false)], [1, 1, 2]);
});
test('je mag het opnieuw invullen: dan staat er nog wat je eerst koos, behalve een dag die niet meer kan', async t => {
  echteServer(t); rij = { ...ingevuld(), stand: 'invullen', dag: '2027-01-16' }; echt(); await stil();
  assert.deepEqual(C.conceptVan(G), { filmId: EEN, film2Id: TWEE, bioscoop: 'Lux, Nijmegen', dag: '', dagdeel: 'middag' }); assert.match(kaal(echt()), /Welke dag\? .*Ga verder/);
});
test('wat iemand typt is nooit html', async t => {
  echteServer(t); const eng = '<img src=x>'; rij = { ...ingevuld(), bioscoop: eng }; echt(); await stil(); assert.doesNotMatch(echt(), /<img src=x>/); assert.match(echt(), /&lt;img src=x&gt;/);
  assert.doesNotMatch(kaartHtml({ id: 'b', kaart: 'kaartjes', tekst: eng }, G), /<img src=x>/);
});

// ---------- versturen ----------
document.querySelector('#panel .qpmis').scrollIntoView = () => {};
let klok = 0; const laat = (ms = BEDENKTIJD) => { klok += ms };
/** Het formulier openen, en even kijken. */
const open = async () => { mock.method(performance, 'now', () => klok); echt(); await stil(); show({ k: 'quizKaartje', id: G }); laat(); return topS() };
const tik = async (wat = 'qpStuur') => { dispatch(wat); await stil() }, verstuurd = () => roep.filter(x => x === 'quiz_kaartje').length, melding = () => document.querySelector('#toast').textContent;
/** De server antwoordt pas als je de functie aanroept die hieruit komt. */
const houdVast = () => { let los; wacht = new Promise(r => { los = r }); return () => { wacht = null; los(); return stil() } };

test('versturen: mist er iets, dan gaat er niets weg; is alles er, dan verstuurt een dubbele tik één keer', async t => {
  echteServer(t); const d = await open(); await tik(); assert.equal(d.zeg, true); assert.deepEqual(roep, ['quiz_prijs']);
  C.zetIn(G, vol()); const los = houdVast(); dispatch('qpStuur'); dispatch('qpStuur'); await stil(); assert.equal(C.verzending(G).bezig, true); assert.equal(verstuurd(), 1);
  await los(); assert.equal(topS(), undefined, 'het venster gaat dicht: terug naar het gesprek'); assert.match(kaal(echt()), /Paddington 2 Of anders: Flow .*We kopen je kaartjes/); assert.equal(rij.dagdeel, 'avond');
});
test('een dubbele tik telt niet voor wat er net in beeld kwam: niet op een vol kaartje, en niet op een film', async t => {
  echteServer(t); await open(); C.zetIn(G, vol()); back(); const kies = id => handle({ dataset: { qpKies: String(id) } }, {}), film = nr => handle({ dataset: { qpFilm: String(nr) } }, {});
  show({ k: 'quizKaartje', id: G }); laat(BEDENKTIJD - 1); await tik(); assert.equal(verstuurd(), 0, 'geopend, en meteen nog een tik op dezelfde plek');
  film(2); assert.equal(topS().k, 'quizFilm'); laat(L.TE_VROEG - 1); kies(13); assert.equal(topS().k, 'quizFilm', 'de tweede tik koos geen film'); assert.equal(C.conceptVan(G).film2Id, TWEE);
  laat(1); kies(13); assert.equal(topS().k, 'quizKaartje'); assert.equal(C.conceptVan(G).film2Id, 13);
  film(1); assert.equal(topS().k, 'quizKaartje', 'terug op het kaartje: ook daar'); await tik('qpTweedeWeg'); handle({ dataset: { qpDeel: 'middag' } }, {}); assert.deepEqual([C.conceptVan(G).film2Id, C.conceptVan(G).dagdeel], [13, 'avond']);
  await tik(); assert.equal(verstuurd(), 0); laat(); await tik(); assert.equal(verstuurd(), 1, 'even later gewoon wel');
});
test('de server zegt nee: valt er nog iets te doen, dan blijf je op het kaartje, met alles wat je invulde', async t => {
  echteServer(t); const d = await open(); C.zetIn(G, vol());
  for (const f of ['ongeldig', 'stuk']) { fout = f; await tik(); assert.equal(topS(), d); assert.deepEqual(C.verzending(G), { bezig: false, fout: f === 'stuk' ? 'onbekend' : f }); assert.equal(C.conceptVan(G).filmId, EEN) }
  C.zetIn(G, { dagdeel: 'middag' }); assert.equal(C.verzending(G).fout, null, 'je veranderde iets: dan geldt dat niet meer');
  fout = 'dag'; roep = []; await tik(); assert.equal(C.verzending(G).fout, 'dag'); assert.deepEqual(roep, ['quiz_kaartje', 'quiz_prijs'], 'het is een dag later: vraag welke dagen nu kunnen');
  fout = 'te-laat'; await tik(); assert.equal(topS(), undefined, 'er valt niets meer in te vullen: terug naar het gesprek'); assert.equal(melding(), nl.fout['te-laat']);
});
test('is de prijs intussen weg, dan zegt het kaartje dat ook: geen knop waar niets meer achter zit', async t => {
  echteServer(t); await open(); C.zetIn(G, vol()); fout = 'niet-gevonden'; await tik(); assert.equal(topS(), undefined); assert.equal(melding(), nl.fout['niet-gevonden']);
  assert.match(kaal(echt()), /Dit kaartje geldt niet meer\.$/); assert.doesNotMatch(echt(), /<button/);
});
test('terug terwijl het verstuurd wordt: het gesprek laat dat zien, en je hoort het als het mislukt', async t => {
  echteServer(t); await open(); C.zetIn(G, vol()); let los = houdVast(); dispatch('qpStuur'); await stil(); back(); assert.equal(topS(), undefined);
  assert.match(kaal(echt()), /Versturen…$/); assert.doesNotMatch(echt(), /<button|qpKaart/, 'er valt nu niets te doen');
  show({ k: 'quizKaartje', id: G }); laat(); dispatch('qpStuur'); assert.equal(document.querySelector('#panel .qpgroot .qpboven').inert, true, 'weer open: het zit nog vast'); back();
  fout = 'stuk'; await los(); assert.equal(verstuurd(), 1); assert.equal(melding(), nl.nietVerstuurd); assert.match(kaal(echt()), /Ga verder Versturen is niet gelukt\. Probeer het nog eens\.$/); assert.equal(C.conceptVan(G).filmId, EEN);
  // nog eens, en nu staat het formulier weer open als het antwoord komt
  document.querySelector('#toast').textContent = ''; const d = await open(); los = houdVast(); dispatch('qpStuur'); await stil(); back(); show({ k: 'quizKaartje', id: G }); await los();
  assert.equal(melding(), '', 'dan staat het op het kaartje zelf'); assert.equal(C.verzending(G).fout, 'onbekend'); assert.notEqual(topS(), d); laat();
  fout = null; los = houdVast(); dispatch('qpStuur'); await stil(); back(); show({ k: 'quizKaartje', id: G }); await los(); assert.equal(topS(), undefined, 'gelukt: dan gaat ook het opnieuw geopende venster dicht');
});
test('ben je al ergens anders als het antwoord komt, dan gaat er niets dicht wat jij opende', async t => {
  echteServer(t);
  for (const [nee, zin] of [['te-laat', nl.fout['te-laat']], [null, '']]) {
    document.querySelector('#toast').textContent = ''; await open(); C.zetIn(G, vol()); const los = houdVast(); fout = nee; dispatch('qpStuur'); await stil(); back(); show({ k: 'quizFilm', gesprek: G, welke: 1, q: '' });
    await los(); assert.deepEqual([topS()?.k, melding()], ['quizFilm', zin], nee || 'gelukt'); closeSheet();
  }
  assert.match(kaal(echt()), /We kopen je kaartjes/);
});
test('het antwoord raakt zoek, maar het kaartje kwam aan: dan staat dat er, en mag je later opnieuw, dan begint alles schoon', async t => {
  echteServer(t); await open(); C.zetIn(G, vol()); zoek = true; await tik(); assert.equal(verstuurd(), 1); assert.match(kaal(echt()), /We kopen je kaartjes/); assert.equal(topS().stand, 'ingevuld'); closeSheet();
  rij = { ...ingevuld(), stand: 'invullen' }; L.weer(); echt(); await stil(); assert.match(kaal(echt()), /Ga verder Kan tot en met/, 'geen oude fout');
});
test('een antwoord van vóór het versturen komt pas erna binnen: het kaartje blijft verstuurd', async t => {
  echteServer(t); await open(); C.zetIn(G, vol()); const los = houdVast(); L.weer(); await stil(); assert.equal(roep.length, 2, 'er is een vraag onderweg'); wacht = null;
  await tik(); assert.equal(verstuurd(), 1); assert.match(kaal(echt()), /We kopen je kaartjes/); await los(); echt(); await stil(); assert.match(kaal(echt()), /We kopen je kaartjes/, 'na dat oude antwoord vragen we het meteen nog eens');
});
test('het open formulier vraagt opnieuw hoe het staat, en de kalender schuift mee met de dagen die kunnen', async t => {
  echteServer(t); await open(); const dag = document.querySelector('#qp-dag'); assert.deepEqual([dag.min, dag.max, roep.length], ['2027-01-17', '2027-03-15', 1]);
  rij = { ...basis(), eerste_dag: '2027-01-18', laatste_dag: '2027-03-16' }; L.weer(); await stil(); assert.equal(roep.length, 2, 'terug in de app'); assert.deepEqual([dag.min, dag.max], ['2027-01-18', '2027-03-16']);
  rij = { ...basis(), stand: 'voorbij', tot: '2027-01-13T22:59:00Z' }; L.weer(); await stil(); assert.equal(topS().stand, 'voorbij', 'intussen om: dan staat dat er');
});
test('het formulier kent dezelfde maten als de database: anders zegt de server bij het versturen pas dat het niet kan', () => {
  const sql = readdirSync('supabase/migrations').sort().map(f => readFileSync('supabase/migrations/' + f, 'utf8')).join('\n'), laatste = re => [...sql.matchAll(re)].at(-1)[1];
  assert.deepEqual(C.DAGDELEN, [...laatste(/constraint quiz_prijzen_dagdeel check \(dagdeel in \(([^)]+)\)/g).matchAll(/'([^']+)'/g)].map(m => m[1])); assert.equal(C.MAX_BIOSCOOP, +laatste(/char_length\(bioscoop\) between 1 and (\d+)/g));
  const beheer = readFileSync('src/features/quizbeheer/prijs-screen.js', 'utf8').match(/plusDagen\(inNederland\(nu\(\)\)\.dag, (\d+)\)/)[1]; assert.equal(beheer, laatste(/set ingevuld_op = null, tot = greatest\(x\.tot, intern\.quiz_eind_van_dag\(intern\.quiz_vandaag\(\) \+ (\d+)\)\)/g), 'zo lang krijgt iemand erbij: dat belooft het beheerscherm');
});
test('elke fout van de server heeft een eigen zin, in twee talen', () => {
  const sql = readdirSync('supabase/migrations').sort().map(f => readFileSync('supabase/migrations/' + f, 'utf8')).join('\n'), plek = [...sql.matchAll(/create (?:or replace )?function intern\.quiz_kaartje\(/g)].at(-1).index;
  const soorten = [...sql.slice(plek, sql.indexOf('end $$', plek)).matchAll(/raise exception '([a-z-]+)' using errcode = 'P0001'/g)].map(m => m[1]); assert.ok(soorten.length >= 4, 'de test vindt de fouten niet meer');
  for (const f of soorten) { assert.ok(VAN_SERVER.has(f), f); assert.ok(F.FOUTEN.includes(f), f) }
  for (const taal of ['nl', 'en']) { setSetting('taal', taal); const zinnen = [...F.FOUTEN, 'server'].map(F.foutTekst); assert.equal(new Set(zinnen).size, zinnen.length); for (const z of zinnen) assert.doesNotMatch(z, /quizprijs/) }
});
test('wat de server zelf in het gesprek zet, staat er bij de winnaar in de taal van de app', () => {
  const sql = readdirSync('supabase/migrations').map(f => readFileSync('supabase/migrations/' + f, 'utf8')).join('\n'), lees = taal => JSON.parse(readFileSync(`src/features/quizprijs/${taal}.json`, 'utf8')), nl = lees('nl'), en = lees('en');
  const zegt = (kaart, tekst) => kaal(kaartHtml({ id: 'b', kaart, tekst, vanFillem: true }, G));
  for (const k of ['gewonnen', 'doorgegeven', 'kaartjes', 'kaartjesNieuw']) assert.ok(sql.includes(`'${nl[k]}'`), `dezelfde zin als in de database, want die leest de beheerder: ${k}`);
  for (const k of ['kaartjes', 'kaartjesNieuw']) { setSetting('taal', 'en'); assert.ok(zegt('kaartjes', nl[k]).startsWith(en[k]), k); setSetting('taal', 'nl'); assert.ok(zegt('kaartjes', nl[k]).startsWith(nl[k]), k) }
  assert.ok(zegt('kaartjes', 'Tot <b>vrijdag</b>!').startsWith('Tot &lt;b&gt;vrijdag&lt;/b&gt;!'), 'wat de beheerder zelf schreef, blijft staan');
});

test('een ander account op dit toestel: niets van het vorige, en wat er nog onderweg was raakt het nieuwe niet', async t => {
  echteServer(t); await open(); C.zetIn(G, vol()); const los = houdVast(); dispatch('qpStuur'); await stil(); zetAccount('acc-b'); document.querySelector('#toast').textContent = '';
  assert.equal(C.conceptVan(G).filmId, null); assert.match(echt(), /Laden/); await stil(); assert.match(kaal(echt()), /Welke film\? .*Vul in/); C.zetIn(G, { bioscoop: 'Lux' });
  await los(); assert.equal(rij.film_id, EEN, 'het eerste account verstuurde wel'); assert.deepEqual([melding(), topS()?.k, C.verzending(G).bezig], ['', 'quizKaartje', false], 'geen melding, en er gaat niets dicht'); assert.equal(C.conceptVan(G).bioscoop, 'Lux'); assert.doesNotMatch(kaal(echt()), /Paddington/);
});

// ---------- de plaatjes ----------
/** De browser maakt adressen en leest hoe groot een plaatje is. → {leven: de adressen die nog bestaan, maat: [breed, hoog], of [0, 0] = geen plaatje} */
function nepPlaatjes(t) {
  const p = { leven: new Set(), maat: [300, 600] }; let nr = 0; mock.method(URL, 'createObjectURL', () => { p.leven.add('blob:' + ++nr); return 'blob:' + nr }); mock.method(URL, 'revokeObjectURL', a => p.leven.delete(a));
  globalThis.Image = class { addEventListener(soort, fn) { this[soort] = fn } set src(url) { [this.naturalWidth, this.naturalHeight] = p.maat; queueMicrotask(() => this[p.maat[0] ? 'load' : 'error']()) } }; t.after(() => { delete globalThis.Image });
  p.gevraagd = []; p.geef = async () => ({ data: new Blob(['x'], { type: 'image/png' }) }); opslag.haal = pad => { p.gevraagd.push(pad); return p.geef(pad) }; return p;
}
const gestuurd = (beelden = ['p1/a.png', 'p1/b.png'], op = '2027-01-15T10:00:00Z') => ({ ...ingevuld(), stand: 'gestuurd', gestuurd_op: op, beelden }), nog = () => true;
const namen = async opnieuw => { const r = await P.haalPaden(G, opnieuw); return r.fout || r.paden.map(p => p.pad).join() };

test('de echte kaartjes: elk adres gaat weer weg, en een tweede keer openen kan zonder internet', async t => {
  echteServer(t); rij = gestuurd(); const p = nepPlaatjes(t);
  const { paden } = await P.haalPaden(G), r = await P.haalPlaatje(paden[0], nog); assert.deepEqual([paden.length, r.vorm, p.leven.has(r.url), opslag.bak, p.gevraagd], [2, .5, true, 'kaartjes', ['p1/a.png']]);
  P.ruimOp(); assert.equal(p.leven.size, 0, 'bij het sluiten');
  p.geef = async () => ({ error: { message: 'Failed to fetch' } }); assert.ok((await P.haalPlaatje(paden[0], nog)).url, 'uit het geheugen'); assert.ok((await P.haalPlaatje(paden[1], nog)).fout); P.vergeetPlaatjes(); assert.equal(p.leven.size, 0, 'bij uitloggen');
  p.geef = async () => ({ data: new Blob(['x']) }); assert.equal(await P.haalPlaatje(paden[0], () => false), null); assert.equal(p.leven.size, 0, 'het scherm ging dicht terwijl het plaatje onderweg was');
  let keer = 0; assert.equal(await P.haalPlaatje(paden[0], () => keer++ < 1), null); assert.equal(p.leven.size, 0, 'of net erna');
  p.maat = [0, 0]; p.gevraagd.length = 0; assert.ok((await P.haalPlaatje(paden[0], nog)).fout); assert.equal(p.leven.size, 0, 'geen plaatje dat dit toestel kent'); await P.haalPlaatje(paden[0], nog); assert.equal(p.gevraagd.length, 1, 'die bewaren we niet');
});
test('het scherm gaat dicht terwijl een kaartje nog binnenkomt: de volgende keer begint het niet opnieuw', async t => {
  echteServer(t); rij = gestuurd(['p1/a.png']); const p = nepPlaatjes(t), { paden: [een] } = await P.haalPaden(G), goed = { data: new Blob(['x']) }; let geef; p.geef = () => new Promise(r => { geef = r });
  let open = true; const eerst = P.haalPlaatje(een, () => open); await stil(); open = false; const daarna = P.haalPlaatje(een, nog); await stil(); geef(goed); assert.equal(await eerst, null); assert.ok((await daarna).url); assert.equal(p.gevraagd.length, 1);
  P.vergeetPlaatjes(); const mis = P.haalPlaatje(een, nog); await stil(); geef({ error: { message: 'Failed to fetch' } }); assert.ok((await mis).fout); const weer = P.haalPlaatje(een, nog); await stil(); geef(goed); assert.ok((await weer).url, 'mislukt: dan wel');
});
test('Fillem stuurt andere kaartjes: onder dat bericht staan nooit de oude, ook niet als het ophalen even mislukt', async t => {
  echteServer(t); rij = gestuurd(['p1/oud.png']); await stuurt('kaartjes'); echt(); await stil(); assert.equal(await namen(), 'p1/oud.png'); const eerst = roep.length;
  fout = 'stuk'; assert.equal(await namen(), 'p1/oud.png', 'zonder internet kan ook: die kennen we'); assert.equal(roep.length, eerst);
  const oud = berichtMet('kaartjes'); assert.match(kaartHtml(oud, G), /data-qp-bekijk/);
  rij = gestuurd(['p1/nieuw.png'], '2027-01-15T11:00:00Z'); await stuurt('kaartjes'); echt(); await stil(); assert.doesNotMatch(kaartHtml(oud, G), /data-qp-bekijk/, 'de knop staat alleen onder het nieuwste bericht'); assert.match(kaartHtml(berichtMet('kaartjes'), G), /data-qp-bekijk/); const al = roep.length; assert.equal(await namen(), 'onbekend', 'liever een fout dan het kaartje van een andere dag'); assert.equal(roep.length, al + 1, 'mislukt: niet meteen nog eens'); fout = 'niet-gevonden'; assert.equal(await namen(), 'niet-gevonden');
  fout = null; assert.equal(await namen(), 'p1/nieuw.png');
  const los = houdVast(); L.weer(); echt(); await stil(); rij = gestuurd(['p1/nog-nieuwer.png'], '2027-01-15T12:00:00Z'); await stuurt('kaartjes'); const n = namen(); await los(); assert.equal(await n, 'p1/nog-nieuwer.png', 'het antwoord dat onderweg was, was van vóór dat bericht');
  rij = gestuurd(['p1/laatste.png'], '2027-01-15T13:00:00Z'); assert.equal(await namen(true), 'p1/laatste.png', 'de knop Opnieuw vraagt het altijd');
  const sleutel = async () => (await P.haalPaden(G, true)).paden[0].sleutel, was = await sleutel(); rij = gestuurd(['p1/laatste.png'], '2027-01-15T14:00:00Z'); assert.notEqual(await sleutel(), was, 'hetzelfde bestand nog eens gestuurd: dan halen we het opnieuw op');
});

// ---------- uitloggen ----------
test('uitloggen, en hetzelfde account weer in: wat je invulde en de kaartjes zijn weg uit het geheugen', async t => {
  echteServer(t); rij = gestuurd(['p1/a.png']); const p = nepPlaatjes(t), { paden: [een] } = await P.haalPaden(G); await P.haalPlaatje(een, nog); rij = { ...basis(), beelden: [] }; L.weer(); echt(); await stil(); C.zetIn(G, vol()); fout = 'ongeldig'; await C.verstuur(G); fout = null;
  assert.deepEqual([C.conceptVan(G).filmId, C.verzending(G).fout, p.leven.size], [EEN, 'ongeldig', 1]); const had = flags.accounts; flags.accounts = true; t.after(() => { flags.accounts = had });
  globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {}; const { startSessie } = await import('../src/core/sessie.js'), leeg = async () => ({ ok: true });
  await startSessie({ laad: async () => ({ geefClient: () => ({}), bijAfgemeld: () => () => {}, ruimSessie() {}, bestaatNog: async () => null, sessieVan: async () => false, logUit: leeg }), server: () => ({}) });   // de sessie klopt niet meer: afgemeld
  assert.equal(mem.get('kb-account'), undefined); zetAccount('acc-a'); E.vergeet(); echt(); await stil(); assert.equal(roep.at(-1), 'quiz_prijs', 'hoe het staat, vragen we opnieuw');
  assert.deepEqual([C.conceptVan(G).filmId, C.verzending(G).fout, p.leven.size], [null, null, 0]); p.gevraagd.length = 0; await P.haalPlaatje(een, nog); assert.equal(p.gevraagd.length, 1, 'de afbeelding ook');
});

// ---------- een film kiezen ----------
test('kiezen: wat nu draait, met een affiche eerst; de eerste film kan niet ook de tweede zijn', async t => {
  await win(); const films = [{ id: 13, t: 'Zonder affiche' }, { id: EEN, t: 'Paddington 2', p: '/1.jpg' }, { id: TWEE, t: 'Flow', p: '/2.jpg' }], ids = d => filmkeuze(d).films.map(f => f.id);
  assert.deepEqual(filmkeuze({ gesprek: G, welke: 1, q: '' }), { stand: 'laden', films: [] }); assert.equal(filmkeuze({ gesprek: G, welke: 1, q: '', mis: 1 }).stand, 'fout');
  mem.set('kb-t-bioscoop', JSON.stringify({ at: Date.now(), dag: '', r: 'NL', ids: films.map(f => f.id), films })); t.after(() => mem.delete('kb-t-bioscoop'));
  assert.deepEqual(ids({ gesprek: G, welke: 1, q: '' }), [EEN, TWEE, 13]); C.kiesFilm(G, 1, EEN); assert.deepEqual(ids({ gesprek: G, welke: 2, q: '' }), [TWEE, 13]);
  assert.equal(filmkeuze({ gesprek: G, welke: 1, q: '' }).films.find(f => f.aan).id, EEN, 'wat je koos is aangegeven');
});
test('zoeken: je hoort hoeveel er gevonden zijn, en niet meer als er intussen iets anders staat', async t => {
  const { zetFilms } = await import('../src/features/quizprijs/film-screen.js'), { zoekTitel } = await import('../src/features/zoeken/titels.js'), hoor = document.querySelector('#zeg');
  (await import('../src/core/i18n/index.js')).addTexts('nl', JSON.parse(readFileSync('src/features/zoeken/nl.json', 'utf8')), 'zoeken');
  const client = (await import('../src/core/auth/supabase.js')).geefClient(), was = globalThis.fetch, wacht = ms => new Promise(r => setTimeout(r, ms));
  t.after(() => { globalThis.fetch = was; delete client.auth }); client.auth = { getSession: async () => ({ data: { session: { access_token: 'tok-1' } } }) };
  globalThis.fetch = async (url, { body }) => new Response(JSON.stringify({ antwoorden: JSON.parse(body).verzoeken.map(v => ({
    status: 200, at: Date.now(), data: { total_pages: 1, results: v.params.query === 'maan' ? [{ id: 71, title: 'Maan' }] : [] } })) }));
  await win(); show({ k: 'quizFilm', gesprek: G, welke: 1, q: 'maan' }); const d = topS(); await new Promise(r => { zoekTitel('maan', r, true) });
  zetFilms(d); await wacht(130); assert.equal(hoor.textContent, '1 resultaat');
  d.q = 'xyz'; zetFilms(d); hoor.textContent = ''; d.q = 'maan'; zetFilms(d); d.q = 'xyz'; zetFilms(d); await wacht(130); assert.equal(hoor.textContent, '', 'binnen een tiende tel staat er iets anders');
});
