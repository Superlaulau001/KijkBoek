// Het kaartje van wie de filmquiz won (features/quizprijs): het hele verloop in het voorbeeld, elke stand van de kaart in het gesprek, de controles van het
// formulier, wat de server terugzegt, een ander account, en of er geen plaatjes in het geheugen blijven hangen. Geen netwerk.
import { mem } from './hulp/browser.js';
import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const zetAccount = id => (id ? mem.set('kb-account', JSON.stringify({ id })) : mem.delete('kb-account')); zetAccount('acc-a');
const { flags } = await import('../src/flags.js');
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const { setSetting } = await import('../src/core/settings.js');
const { META } = await import('../src/core/tmdb/meta.js');
const { dispatch, handle } = await import('../src/core/actions.js');
const { show, topS, closeSheet } = await import('../src/core/sheets.js');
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
  await win(); let h = kaart(); assert.match(h, /Gefeliciteerd/); assert.match(h, new RegExp(`data-qp-vul="${G}"`));
  assert.match(kaal(h), /Welke film\? Welke bioscoop\? Welke dag\? Wanneer\? Vul in Kan tot en met \S+dag \d+ \S+$/);
  C.kiesFilm(G, 1, EEN); h = kaal(kaart()); assert.match(h, /Paddington 2 Welke bioscoop\?/); assert.match(h, /Ga verder/, 'er staat al iets op');
  C.zetIn(G, vol()); assert.equal((await C.verstuur(G)).ok, true); h = kaart();
  assert.match(kaal(h), /Paddington 2 Of anders Flow Pathé Tuschinski \S+dag \d+ \S+ Avond We kopen je kaartjes\.$/); assert.doesNotMatch(h, /<button/, 'er valt niets meer te doen');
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
let rij, fout = null, wacht = null, roep = [], chat = [];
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
    roep.push(naam); if (wacht) await wacht; if (fout) return { data: null, error: { code: 'P0001', message: fout } };
    if (naam === 'quiz_kaartje') rij = { ...rij, stand: 'ingevuld', film_id: args.film, film2_id: args.film2, bioscoop: args.bioscoop, dag: args.dag, dagdeel: args.dagdeel };
    return { data: rij };
  },
  storage: { from: bak => { opslag.bak = bak; return { download: pad => opslag.haal(pad) } } }
});
/** De rest van de test tegen de nagebootste server. */
function echteServer(t) {
  mock.timers.enable({ apis: ['Date'], now: NU }); const was = VLAGGEN.map(v => flags[v]); for (const v of VLAGGEN) flags[v] = true; E.vergeet(); rij = basis(); fout = wacht = null; roep = []; chat = [];
  t.after(() => { VLAGGEN.forEach((v, i) => { flags[v] = was[i] }); E.vergeet(); mock.timers.reset() });
}
const echt = (soort = 'gewonnen') => kaartHtml({ id: 'b1', kaart: soort }, G);

test('elke stand van het kaartje: laden, invullen, ingevuld, gestuurd en voorbij', async t => {
  echteServer(t); let h = echt(); assert.match(h, /Laden/); assert.doesNotMatch(h, /<button/); assert.match(h, /qpstrook/, 'even hoog als straks, dus er springt niets');
  await stil(); h = kaal(echt('doorgegeven')); assert.match(h, /^Goed nieuws/); assert.match(h, /Vul in Kan tot en met donderdag 21 januari$/);
  const zie = async wat => { rij = wat; L.weer(); echt(); await stil(); return echt() };
  h = await zie(ingevuld()); assert.match(kaal(h), /Paddington 2 Of anders Flow Lux, Nijmegen Zaterdag 23 januari Middag We kopen je kaartjes\.$/); assert.doesNotMatch(h, /<button/);
  h = await zie({ ...ingevuld(), stand: 'gestuurd', gestuurd_op: '2027-01-15T10:00:00Z', beelden: ['p1/a.png'] }); assert.match(h, /Lux, Nijmegen/); assert.doesNotMatch(h, /qpstrook/);
  assert.doesNotMatch(await zie({ ...basis(), stand: 'gestuurd', gestuurd_op: '2027-01-15T10:00:00Z' }), /qpboven/, 'niets ingevuld, en toch gestuurd: dan geen leeg kaartje');
  assert.match(kaal(await zie({ ...basis(), stand: 'voorbij', tot: '2027-01-13T22:59:00Z' })), /De tijd is om\.$/);
  assert.match(kaal(await zie({ ...ingevuld(), stand: 'voorbij' })), /Lux, Nijmegen .*Dit kaartje geldt niet meer\.$/, 'doorgegeven terwijl de tijd nog niet om was');
  assert.match(kaal(await zie({ ...ingevuld(), stand: 'voorbij', ingevuld_op: '2027-01-12T10:00:00Z', tot: '2027-01-13T22:59:00Z' })), /Dit kaartje geldt niet meer\.$/, 'op tijd ingevuld, en daarna uitgesloten');
});
test('laden lukt niet: dan staat er Opnieuw, en die tik vraagt het één keer', async t => {
  echteServer(t); fout = 'stuk'; echt(); await stil(); let h = echt(); assert.match(h, new RegExp(`data-qp-opnieuw="${G}"`)); assert.match(kaal(h), /Opnieuw Laden is niet gelukt\.$/);
  for (let i = 0; i < 5; i++) { echt(); await stil() } assert.equal(roep.length, 1, 'vaak tekenen vraagt het niet steeds opnieuw');
  let los; wacht = new Promise(r => { los = r }); fout = null; const tik = () => handle({ dataset: { qpOpnieuw: G } }, {}); tik(); tik(); assert.match(echt(), /Laden/); los(); await stil(); assert.equal(roep.length, 2); assert.match(echt(), /Vul in/);
  fout = 'niet-gevonden'; E.vergeet(); L.vergeetStand(); echt(); await stil(); assert.doesNotMatch(echt(), /qpboven/, 'na een maand ruimt de server de prijs op: dan blijft alleen het bericht');
});
test('bijhouden: na een minuut opnieuw, en meteen als je terugkomt in de app of weer internet hebt', async t => {
  echteServer(t); echt(); await stil(); echt(); await stil(); assert.equal(roep.length, 1); mock.timers.tick(L.GELDIG + 1); echt(); await stil(); assert.equal(roep.length, 2); L.weer(); echt(); await stil(); assert.equal(roep.length, 3);
});
test('stuurt Fillem iets, dan vragen we meteen hoe het nu staat; stuur je zelf iets, dan niet', async t => {
  echteServer(t); const { bron: vrienden } = await import('../src/features/vrienden/bron.js'), { vergeetChat } = await import('../src/features/chat/logic.js'); t.after(vergeetChat);
  const zie = async van_mij => { chat.push({ id: 'b' + chat.length, volgnr: chat.length + 1, van_mij, tekst: 'Hoi', created_at: '2027-01-14T11:00:00Z' }); await vrienden().laadGesprek(G, true); await stil(); echt(); await stil(); return roep.length };
  assert.deepEqual([await zie(false), await zie(true), await zie(false)], [1, 1, 2]);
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
const open = async () => { echt(); await stil(); show({ k: 'quizKaartje', id: G }); return topS() }, tik = async (wat = 'qpStuur') => { dispatch(wat); await stil() };
test('versturen: mist er iets, dan gaat er niets weg; is alles er, dan verstuurt een dubbele tik één keer', async t => {
  echteServer(t); const d = await open(); await tik(); assert.equal(d.zeg, true); assert.deepEqual(roep, ['quiz_prijs']);
  C.zetIn(G, vol()); let los; wacht = new Promise(r => { los = r }); dispatch('qpStuur'); dispatch('qpStuur'); await stil(); assert.equal(d.bezig, true); assert.equal(roep.filter(x => x === 'quiz_kaartje').length, 1);
  los(); await stil(); assert.equal(topS(), undefined, 'het venster gaat dicht: terug naar het gesprek'); assert.match(kaal(echt()), /Paddington 2 Of anders Flow .*We kopen je kaartjes\.$/); assert.equal(rij.dagdeel, 'avond');
});
test('de server zegt nee: valt er nog iets te doen, dan blijf je op het kaartje, met alles wat je invulde', async t => {
  echteServer(t); const d = await open(); C.zetIn(G, vol());
  for (const f of ['ongeldig', 'stuk']) { fout = f; await tik(); assert.equal(topS(), d); assert.equal(d.fout, f === 'stuk' ? 'onbekend' : f); assert.equal(d.bezig, false); assert.equal(C.conceptVan(G).filmId, EEN) }
  fout = 'dag'; roep = []; await tik(); assert.equal(d.fout, 'dag'); assert.deepEqual(roep, ['quiz_kaartje', 'quiz_prijs'], 'het is een dag later: vraag welke dagen nu kunnen');
  fout = 'te-laat'; await tik(); assert.equal(topS(), undefined, 'er valt niets meer in te vullen: terug naar het gesprek');
});
test('elke fout van de server heeft een eigen zin, in twee talen', () => {
  const sql = readdirSync('supabase/migrations').sort().map(f => readFileSync('supabase/migrations/' + f, 'utf8')).join('\n'), plek = [...sql.matchAll(/create (?:or replace )?function intern\.quiz_kaartje\(/g)].at(-1).index;
  const soorten = [...sql.slice(plek, sql.indexOf('end $$', plek)).matchAll(/raise exception '([a-z-]+)' using errcode = 'P0001'/g)].map(m => m[1]); assert.ok(soorten.length >= 4, 'de test vindt de fouten niet meer');
  for (const f of soorten) { assert.ok(VAN_SERVER.has(f), f); assert.ok(F.FOUTEN.includes(f), f) }
  for (const taal of ['nl', 'en']) { setSetting('taal', taal); const zinnen = [...F.FOUTEN, 'server'].map(F.foutTekst); assert.equal(new Set(zinnen).size, zinnen.length); for (const z of zinnen) assert.doesNotMatch(z, /quizprijs/) }
  assert.ok(sql.includes(readFileSync('src/features/quizprijs/kaart-screen.js', 'utf8').match(/STANDAARD = '([^']+)'/)[1]), 'de zin die de server zelf bij de kaartjes zet, is nog dezelfde');
});

test('een ander account op dit toestel: niets van het vorige, en wat er nog onderweg was raakt het nieuwe niet', async t => {
  echteServer(t); await open(); C.zetIn(G, vol()); let los; wacht = new Promise(r => { los = r }); dispatch('qpStuur'); await stil(); zetAccount('acc-b');
  assert.equal(C.conceptVan(G).filmId, null); assert.match(echt(), /Laden/); await stil(); assert.match(kaal(echt()), /Welke film\? .*Vul in/); C.zetIn(G, { bioscoop: 'Lux' });
  los(); await stil(); assert.equal(rij.film_id, EEN, 'het eerste account verstuurde wel'); assert.equal(C.conceptVan(G).bioscoop, 'Lux'); assert.doesNotMatch(kaal(echt()), /Paddington/);
});

// ---------- de plaatjes ----------
test('de echte kaartjes: elk adres gaat weer weg, en een tweede keer openen kan zonder internet', async t => {
  echteServer(t); rij = { ...ingevuld(), stand: 'gestuurd', gestuurd_op: '2027-01-15T10:00:00Z', beelden: ['p1/a.png', 'p1/b.png'] };
  const leven = new Set(), nog = () => true; let nr = 0, vorm = [300, 600]; mock.method(URL, 'createObjectURL', () => { leven.add('blob:' + ++nr); return 'blob:' + nr }); mock.method(URL, 'revokeObjectURL', a => leven.delete(a));
  globalThis.Image = class { addEventListener(soort, fn) { this[soort] = fn } set src(url) { [this.naturalWidth, this.naturalHeight] = vorm; queueMicrotask(() => this[vorm[0] ? 'load' : 'error']()) } }; t.after(() => { delete globalThis.Image });
  const gevraagd = []; opslag.haal = async pad => { gevraagd.push(pad); return { data: new Blob(['x'], { type: 'image/png' }) } };
  const { paden } = await P.haalPaden(G), r = await P.haalPlaatje(paden[0], nog); assert.deepEqual([paden.length, r.vorm, leven.has(r.url), opslag.bak, gevraagd], [2, .5, true, 'kaartjes', ['p1/a.png']]);
  P.ruimOp(); assert.equal(leven.size, 0, 'bij het sluiten');
  opslag.haal = async () => ({ error: { message: 'Failed to fetch' } }); assert.ok((await P.haalPlaatje(paden[0], nog)).url, 'uit het geheugen'); assert.ok((await P.haalPlaatje(paden[1], nog)).fout); P.vergeetPlaatjes(); assert.equal(leven.size, 0, 'bij uitloggen');
  opslag.haal = async () => ({ data: new Blob(['x']) }); assert.equal(await P.haalPlaatje(paden[0], () => false), null); assert.equal(leven.size, 0, 'het scherm ging dicht terwijl het plaatje onderweg was');
  let keer = 0; assert.equal(await P.haalPlaatje(paden[0], () => keer++ < 1), null); assert.equal(leven.size, 0, 'of net erna');
  vorm = [0, 0]; assert.ok((await P.haalPlaatje(paden[0], nog)).fout); assert.equal(leven.size, 0, 'geen plaatje dat dit toestel kent');
});

// ---------- een film kiezen ----------
test('kiezen: wat nu draait, met een affiche eerst; de eerste film kan niet ook de tweede zijn', async t => {
  await win(); const films = [{ id: 13, t: 'Zonder affiche' }, { id: EEN, t: 'Paddington 2', p: '/1.jpg' }, { id: TWEE, t: 'Flow', p: '/2.jpg' }], ids = d => filmkeuze(d).films.map(f => f.id);
  assert.deepEqual(filmkeuze({ gesprek: G, welke: 1, q: '' }), { stand: 'laden', films: [] }); assert.equal(filmkeuze({ gesprek: G, welke: 1, q: '', mis: 1 }).stand, 'fout');
  mem.set('kb-t-bioscoop', JSON.stringify({ at: Date.now(), dag: '', r: 'NL', ids: films.map(f => f.id), films })); t.after(() => mem.delete('kb-t-bioscoop'));
  assert.deepEqual(ids({ gesprek: G, welke: 1, q: '' }), [EEN, TWEE, 13]); C.kiesFilm(G, 1, EEN); assert.deepEqual(ids({ gesprek: G, welke: 2, q: '' }), [TWEE, 13]);
  assert.equal(filmkeuze({ gesprek: G, welke: 1, q: '' }).films.find(f => f.aan).id, EEN, 'wat je koos is aangegeven');
});
