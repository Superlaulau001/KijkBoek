// De quizgroep en het gesprek met Fillem in de chat: rijen zoals migratie 39 ze geeft worden precies dezelfde vormen als het voorbeeld, en alles wat er in
// een gesprek mis kan gaan (net open, dicht, geschorst, leeg). Geen netwerk: een nep-Supabase. Honderd berichten tegelijk: chat-drukte.test.js.
import { leegToestel } from './hulp/toestel.js';
import './hulp/browser.js';
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {} });

const { flags } = await import('../src/flags.js');
const { setSetting } = await import('../src/core/settings.js');
const { addTexts } = await import('../src/core/i18n/index.js');
const json = async f => (await import(f, { with: { type: 'json' } })).default;
for (const taal of ['nl', 'en']) for (const f of ['chat', 'vrienden', 'groepen', 'quiz', 'quizprijs', 'melden']) addTexts(taal, await json(`../src/features/${f}/${taal}.json`), f);
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const { laadProfiel } = await import('../src/core/gedeeld/profiel.js');
const C = await import('../src/features/chat/logic.js');
const B = await import('../src/features/vrienden/echt-bron.js');
const DV = await import('../src/features/vrienden/demo/bron.js');
const DQ = await import('../src/features/quiz/demo/bron.js'), Q = await import('../src/features/quiz/echt.js');
const { vergeetGroepen } = await import('../src/features/groepen/echt-bron.js');
const { FILLEM } = await import('../src/features/vrienden/ik.js');
const { ietsNieuws } = await import('../src/features/vrienden/delen.js');
const { chatDeel, ongelezenDeel, voorproef } = await import('../src/features/chat/lijst-screen.js');
const { regelsHtml } = await import('../src/features/chat/bericht-screen.js'), { streepBij } = await import('../src/features/chat/gesprek-logic.js');
const { show, closeSheet, openSheet, topS, stapel } = await import('../src/core/sheets.js'), { registerSheet } = await import('../src/core/router.js');
const { zetBerichten, toonEerder } = await import('../src/features/chat/gesprek-screen.js');
const { vangnet } = await import('../src/features/chat/vangnet.js');
globalThis.ResizeObserver = class { observe() {} }; document.querySelector('#ch-tekst').value = '';
const klik = []; document.addEventListener = (soort, fn) => { if (soort === 'click') klik.push(fn) };
await import('../src/features/chat/gesprek-actions.js'); await import('../src/features/melden/index.js'); await import('../src/features/vrienden/samen-actions.js');
const { handle, dispatch, BEDENKTIJD } = await import('../src/core/actions.js');

const UUR = 36e5, QUIZ = '33333333-0000-4000-8000-000000000001', WINST = '33333333-0000-4000-8000-000000000002', MILAN = '33333333-0000-4000-8000-000000000003';
const iso = ms => new Date(ms).toISOString(), wacht = (ms = 15) => new Promise(r => setTimeout(r, ms));
const mens = n => ({ gebruikersnaam: n, weergavenaam: n[0].toUpperCase() + n.slice(1), goud: false });
const leeg = { gebruikersnaam: null, weergavenaam: null, kan_sturen: true, ongelezen: 0, gelezen_tot: 0, ander_gelezen_tot: null, laatste_volgnr: null, laatste_van_mij: false, laatste_tekst: null, laatste_film_id: null,
  laatste_verwijderd: false, laatste_verborgen: false, laatste_van: null, laatste_van_naam: null, laatste_kaart: null, naam: null, leden: null, gezichten: null, gedempt: false, quiz: null };
const bericht = (volgnr, uit) => ({ id: 'b' + volgnr, volgnr, van_mij: false, gebruikersnaam: null, weergavenaam: null, tekst: '', film_id: null, created_at: iso(Date.now() - 9e5 + volgnr * 6e4), verwijderd: false, verborgen: false, kaart: null, ...uit });
/** Het laatste bericht zoals het in de rij van gesprekken() staat. */
const rijMet = b => ({ laatste_volgnr: b.volgnr, laatste_van_mij: b.van_mij, laatste_tekst: b.tekst, laatste_film_id: b.film_id, laatste_van: b.gebruikersnaam, laatste_van_naam: b.weergavenaam, laatste_verwijderd: b.verwijderd,
  laatste_verborgen: b.verborgen, laatste_kaart: b.verborgen ? null : b.kaart, laatste_moment: b.created_at });

let rijen, berichten, vragen, stuk, traag;   // traag(naam): zoveel ms doet dit antwoord erover
const quizRij = (uit = {}) => ({ ...leeg, id: QUIZ, soort: 'quiz', leden: 212, gezichten: ['anna', 'femke', 'milan'].map(mens), laatste_moment: iso(Date.now() - UUR),
  quiz: { id: 'q1', genre: 'horror', maandag: '2026-12-28', open_op: iso(Date.now() - UUR), sluit_op: iso(Date.now() + UUR) }, ...uit });
const fillemRij = (uit = {}) => ({ ...leeg, id: WINST, soort: 'fillem', quiz: { id: 'q1', genre: 'horror', maandag: '2026-12-28', open_op: null, sluit_op: null }, ...uit });
const antwoord = {
  gesprekken: () => rijen, mijn_groepen: () => [], vrienden: () => [{ ...mens('milan'), status: 'vrienden', sinds: '2025-01-01T00:00:00Z' }], gelezen: () => true,
  berichten: a => { const l = berichten[a.gesprek]; return l ? l.filter(b => b.volgnr > (a.na_volgnr || 0)).slice(0, a.aantal) : { fout: 'niet-gevonden' } },
  stuur: a => (berichten[a.gesprek] ? [{ volgnr: 99, created_at: iso(Date.now()) }] : { fout: 'niet-gevonden' })
};
zetClientVoorTest({
  rpc: async (naam, a = {}) => { vragen.push(naam); const r = stuk?.(naam, a) || antwoord[naam]?.(a) || null; if (traag) await wacht(traag(naam)); return r?.fout ? { data: null, error: { code: r.code || 'P0001', message: r.fout } } : { data: r, error: null } },
  from: () => ({ select: () => ({ maybeSingle: async () => ({ data: { gebruikersnaam: 'anna', weergavenaam: 'Anna', openbaar: true }, error: null }) }) })
});
C.SEIN.bundelMs = 1;
const aantal = naam => vragen.filter(v => v === naam).length;

beforeEach(async () => {
  localStorage.setItem('kb-account', JSON.stringify({ id: 'acc-a' })); setSetting('taal', 'nl');
  Object.assign(flags, { accounts: true, vrienden: true, chat: true, groepen: true });
  const wouter = bericht(2, { ...mens('wouter'), tekst: 'Ik had 11 goed' }), uitslag = bericht(5, { kaart: 'uitslag' }), gewonnen = bericht(6, { kaart: 'gewonnen' });
  berichten = {
    [QUIZ]: [bericht(1, { van_mij: true, ...mens('anna'), tekst: 'Leuk!' }), wouter, bericht(3, { verborgen: true }), bericht(4, { ...mens('femke'), film_id: 603 }), uitslag],
    [WINST]: [gewonnen], [MILAN]: [bericht(7, { ...mens('milan'), tekst: 'Hoi' })]
  };
  rijen = [quizRij({ ...rijMet(uitslag), ongelezen: 3 }), fillemRij({ ...rijMet(gewonnen), ongelezen: 1 }), { ...leeg, id: MILAN, soort: 'twee', ...mens('milan'), ...rijMet(berichten[MILAN][0]), ongelezen: 1 }];
  vragen = []; stuk = traag = null; closeSheet(); C.vergeetChat(); leegToestel(); vergeetGroepen(); DQ.vergeet(); DV.vergeet();
  await laadProfiel(); B.vrienden(); await C.laadGesprekken(); B.groepen(); await wacht();
});
after(() => C.vergeetChat());   // de wekker op 23.59 uur houdt Node anders wakker
const rij = soort => B.gesprekken().lijst.find(l => l.soort === soort);
const sleutels = o => Object.keys(o).sort();

test('de rijen van de server: een quizgroep heeft een naam in jouw taal en tijden, Fillem is Fillem', () => {
  const q = rij('quiz'); assert.equal(q.groep.naam, 'Filmquiz: horror'); assert.equal(q.groep.aantal, 212); assert.equal(q.groep.beheerder, false); assert.deepEqual(q.groep.leden.map(p => p.naam), ['Anna', 'Femke', 'Milan']);
  assert.equal(q.quiz.sluitOp, Date.parse(rijen[0].quiz.sluit_op)); assert.equal(q.laatste.kaart, 'uitslag'); assert.equal(q.laatste.van.fillem, true, 'de uitslag is van Fillem'); assert.equal(q.met, null);
  const f = rij('fillem'); assert.equal(f.met.id, FILLEM); assert.equal(f.met.naam, 'Fillem'); assert.equal(f.groep, null); assert.equal(f.laatste.kaart, 'gewonnen'); assert.equal(f.quiz.sluitOp, null);
  setSetting('taal', 'en'); assert.equal(rij('quiz').groep.naam, 'Film quiz: horror');
});

test('precies dezelfde vormen als het voorbeeld: de schermen merken geen verschil', async () => {
  await DQ.doeMee('demo-0', true); for (let i = 0; i < 3; i++) DQ.volgendMoment(); DQ.doeAlsofGewonnen();
  await B.laadGesprek(QUIZ); await B.laadGesprek(WINST);
  for (const [soort, demoId, id] of [['quiz', 'quiz-groep', QUIZ], ['fillem', 'quiz-fillem', WINST]]) {
    const demo = DV.gesprekken().lijst.find(l => l.soort === soort), echt = rij(soort), dg = DV.gesprek(demoId), eg = B.gesprek(id);
    assert.deepEqual(sleutels(echt), sleutels(demo), soort); assert.deepEqual(sleutels(echt.quiz), sleutels(demo.quiz)); assert.deepEqual(sleutels(echt.laatste), sleutels(demo.laatste));
    if (demo.groep) assert.deepEqual(sleutels(echt.groep), sleutels(demo.groep)); else assert.deepEqual(echt.met, demo.met);
    assert.deepEqual(sleutels(eg).filter(k => k !== 'laadt'), sleutels(dg)); assert.deepEqual(sleutels(eg.info), sleutels(dg.info));
    for (const b of eg.berichten) assert.deepEqual(sleutels(b), sleutels(dg.berichten[0]));
    assert.deepEqual(eg.berichten.find(b => b.kaart).van, dg.berichten.find(b => b.kaart).van, 'Fillem is in het echt dezelfde als in het voorbeeld');
  }
});

test('van wie een bericht is: zonder naam van Fillem, of (verborgen) van iemand die je blokkeerde; bij een vriend van een verwijderd account', async () => {
  await B.laadGesprek(QUIZ); await B.laadGesprek(WINST);
  assert.deepEqual(B.gesprek(QUIZ).berichten.map(b => b.van.naam), ['Anna', 'Wouter', 'Iemand', 'Femke', 'Fillem']);
  assert.deepEqual(B.gesprek(WINST).berichten.map(b => [b.van.id, b.kaart]), [[FILLEM, 'gewonnen']]);
  berichten[MILAN][0] = bericht(7, { tekst: 'Hoi' }); rijen[2] = { ...rijen[2], gebruikersnaam: null, weergavenaam: null, ...rijMet(berichten[MILAN][0]) };
  await C.laadGesprekken({ opnieuw: true }); await B.laadGesprek(MILAN); assert.equal(rij('twee').met.naam, 'Verwijderd account'); assert.equal(B.gesprek(MILAN).berichten[0].van.naam, 'Verwijderd account');
});

test('een soort gesprek van een nieuwere versie: overslaan, niet als verwijderd account laten zien', async () => {
  rijen.push({ ...leeg, id: 'g-nieuw', soort: 'festival', ...rijMet(bericht(9, { tekst: 'x' })) });
  await C.laadGesprekken({ opnieuw: true }); assert.deepEqual(B.gesprekken().lijst.map(l => l.soort), ['quiz', 'fillem', 'twee']);
});

test('de quizgroep staat niet bij je groepen; zonder groepen is hij er ook niet in de chat, Fillem wel', async () => {
  assert.deepEqual(B.groepen().lijst, []); B.groep(QUIZ); await wacht(); assert.equal(B.groep(QUIZ).stand, 'weg', 'er is geen groepspagina van');
  flags.groepen = false; assert.deepEqual(B.gesprekken().lijst.map(l => l.soort), ['fillem', 'twee']);
});

test('de groep gaat net open en de lijst is van een paar tellen eerder: eerst laden, dan staat hij er', async () => {
  const [quiz] = rijen.splice(0, 1); C.vergeetChat(); leegToestel(); await C.laadGesprekken(); vragen = []; rijen.unshift(quiz);
  const klaar = B.laadGesprek(QUIZ); assert.equal(B.gesprek(QUIZ).stand, 'laden'); await klaar;
  const s = B.gesprek(QUIZ); assert.equal(s.stand, 'ok'); assert.equal(s.info.groep.naam, 'Filmquiz: horror'); assert.equal(s.berichten.length, 5);
  assert.deepEqual([aantal('gesprekken'), aantal('berichten')], [1, 1]); await B.laadGesprek(QUIZ); assert.equal(aantal('gesprekken'), 1, 'daarna niet steeds opnieuw');
});

/** De berichten zoals ze er na de laatste verandering staan (het nep-document zet ze apart van #panel): niemand tekent ze voor ons nog eens. */
const staatEr = () => document.querySelector('#ch-berichten').innerHTML;
test('wat er het eerst binnen is, de lijst of de berichten: zodra alles er is staat het gesprek er, of dat het niet bestaat', async () => {
  const [quiz] = rijen.splice(0, 1);
  for (const eerst of ['berichten', 'gesprekken']) for (const is of ['net open', 'weg']) {
    rijen = rijen.filter(r => r.id !== QUIZ); C.vergeetChat(); leegToestel(); await C.laadGesprekken(); if (is === 'net open') rijen.unshift(quiz);
    traag = n => (n === eerst || !['berichten', 'gesprekken'].includes(n) ? 0 : 40); closeSheet(); show({ k: 'gesprek', id: QUIZ }); assert.match(document.querySelector('#panel').innerHTML, /Laden…/); await wacht(80);
    if (is === 'weg') assert.match(staatEr(), /Dit gesprek bestaat niet/, eerst + ' eerst'); else assert.match(staatEr(), /Ik had 11 goed/, eerst + ' eerst');
  }
  traag = null;
});

test('een quizgroep waar nog niemand iets schreef: hij staat in de lijst, en opent gewoon', async () => {
  berichten[QUIZ] = []; rijen[0] = quizRij(); await C.laadGesprekken({ opnieuw: true }); await B.laadGesprek(QUIZ);
  assert.equal(rij('quiz').laatste, null); assert.equal(rij('quiz').moment, Date.parse(rijen[0].laatste_moment)); const s = B.gesprek(QUIZ); assert.deepEqual([s.stand, s.berichten, s.kanSturen], ['ok', [], true]);
  DV.zetGesprek({ id: 'quiz-groep', soort: 'quiz', met: null, leden: [], aantal: 1, quiz: { genre: 'horror' }, nieuw: 0, gemaakt: 1, b: [] }); assert.equal(DV.gesprekken().lijst.some(l => l.id === 'quiz-groep'), true, 'in het voorbeeld ook');
});

// ---------- de schermen ----------
/** De namen in de lijst, van boven naar beneden. */
const namen = html => [...html.matchAll(/<span class="vrk"><b>([^<]*)</g)].map(m => m[1]);
/** Het gesprek openen zoals de app het doet. → {kop, regel, berichten, voet} als html */
async function scherm(id) {
  await B.laadGesprek(id); closeSheet(); show({ k: 'gesprek', id }); const h = document.querySelector('#panel').innerHTML;
  return { kop: h.match(/<header.*?<\/header>/s)[0], regel: h.match(/<p class="guitleg[^>]*>(.*?)<\/p>/)?.[1], berichten: h.match(/id="ch-berichten">(.*)<\/div><p class="vo"/s)[1], voet: h.match(/<div class="gvoet">.*/s)[0] };
}

test('de lijst: Fillem telt mee bij Ongelezen, de quizgroep niet (geen stip, niet bovenaan, een stille teller)', async () => {
  assert.deepEqual(namen(chatDeel()), ['Fillem', 'Milan', 'Filmquiz: horror']); assert.deepEqual(namen(ongelezenDeel()), ['Fillem', 'Milan']);
  assert.match(chatDeel(), /vteller stil.*?3 ongelezen berichten/s); assert.match(chatDeel(), /class="av m54 fillem".*?icon-192\.png/); assert.equal(ietsNieuws(), true);
  rijen = [{ ...rijen[0] }]; await C.laadGesprekken({ opnieuw: true }); assert.equal(ietsNieuws(), false, 'alleen de quizgroep: geen stip'); assert.deepEqual(namen(ongelezenDeel()), []);
  assert.match(chatDeel(), /Fillem: De uitslag is er/);
});

test('de lijst: van iemand in een groep alleen de voornaam, zodat het bericht zelf te lezen is, en boven de 99 geen precies aantal', async () => {
  const lang = { gebruikersnaam: 'wouter', weergavenaam: 'Wouter de Vries-Haverkamp van Dam' }, regel = async b => { rijen[0] = quizRij({ ...rijMet(b), ongelezen: 1340 }); await C.laadGesprekken({ opnieuw: true }); return voorproef(rij('quiz').laatste, true) };
  assert.equal(await regel(bericht(8, { ...lang, tekst: 'Dat was een goede' })), 'Wouter: Dat was een goede'); assert.match(await regel(bericht(8, { ...lang, film_id: 603 })), /^Wouter stuurde/);
  assert.equal(await regel(bericht(8, { tekst: 'Hoi', kaart: null, verborgen: true })), 'Iemand: Bericht verborgen'); assert.match(chatDeel(), /<span class="vo">99\+ ongelezen berichten<\/span><span aria-hidden="true">99\+<\/span>/, 'VoiceOver zegt het wel');
});

/** Wat er in de kop staat: de naam, en eronder de tweede regel. */
const kopTekst = kop => [/<h1>(.*?)<\/h1>/s, /class="konder">(.*?)<\/span><\/(?:button|div)>/s].map(r => (kop.match(r)?.[1] || '').replace(/<[^>]+>/g, '').trim());
/** De sluittijd: morgen om 23.59, op het toestel van nu. */
const morgenDicht = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(23, 59, 0, 0); return iso(+d) };

test('de kop van de quizgroep: gezichten, naam, met hoeveel je bent en tot wanneer hij er is; een tik gaat naar de quizpagina, en er is geen groepsmenu', async () => {
  flags.quiz = true; rijen[0].quiz.sluit_op = morgenDicht(); await C.laadGesprekken({ opnieuw: true }); const s = await scherm(QUIZ);
  assert.match(s.kop, /gteken/); assert.deepEqual(kopTekst(s.kop), ['Filmquiz: horror', '212 mensen, sluit morgen om 23.59']); assert.match(s.kop, /class="kmid" data-act="gesprekKop"/); assert.doesNotMatch(s.kop, /data-groep-menu/);
  assert.equal(s.regel, undefined, 'geen losse regel boven de berichten: die ben je in een druk gesprek zo voorbij'); assert.match(s.voet, /ch-tekst/);
  setSetting('taal', 'en'); assert.deepEqual(kopTekst((await scherm(QUIZ)).kop).map(x => x.replace(/\s/g, ' ')), ['Film quiz: horror', '212 people, closes tomorrow at 11:59 PM']); setSetting('taal', 'nl');
  flags.quiz = false; assert.doesNotMatch((await scherm(QUIZ)).kop, /data-act="gesprekKop"/, 'geen quizpagina in deze versie: dan ook geen knop die niets doet');
  rijen[0].quiz = null; await C.laadGesprekken({ opnieuw: true }); assert.equal(kopTekst((await scherm(QUIZ)).kop)[1], '212 mensen', 'weet de server niet meer bij welke quiz hij hoort, dan staat er alleen geen tijd');
});

test('tussen de quizgroep en de quizpagina heen en weer: dat stapelt niet', async () => {
  flags.quiz = true; registerSheet('quiz', () => openSheet('<h1>Filmquiz</h1>', { kaal: true })); await scherm(QUIZ); const tik = () => dispatch('gesprekKop', { dataset: {} }); tik(); assert.equal(topS().k, 'quiz');
  for (let i = 0; i < 3; i++) { show({ k: 'gesprek', id: QUIZ }); tik(); assert.equal(topS().k, 'quiz') } assert.equal(stapel().length, 2); closeSheet(); flags.quiz = false;
});

test('Fillem: het icoon, geen profiel en geen menu, en wie er leest en antwoordt', async () => {
  const s = await scherm(WINST); assert.match(s.kop, /icon-192\.png.*<h1>Fillem<\/h1>/s); assert.equal(s.kop.match(/<button/g).length, 1, 'alleen terug'); assert.equal(s.regel, 'Hier leest en antwoordt de beheerder van Fillem.');
  setSetting('taal', 'en'); assert.equal((await scherm(WINST)).regel, 'The person who runs Fillem reads and answers here.');
});

test('een leeg gesprek: niets loopt stuk', async () => {
  berichten[QUIZ] = []; berichten[WINST] = []; rijen = [quizRij(), fillemRij({ laatste_moment: iso(Date.now()) })]; await C.laadGesprekken({ opnieuw: true });
  assert.match((await scherm(QUIZ)).berichten, /Nog niemand schreef hier iets/); assert.doesNotMatch((await scherm(WINST)).berichten, /nog nooit geschreven/); assert.match(chatDeel(), /Nog geen berichten/);
});

test('een bericht van Fillem: geen meldknop en geen woordfilter; een kaart krijgt de hele regel, met de tijd na een tik', async () => {
  flags.melden = true; const f = await B.laadGesprek(WINST).then(() => B.gesprek(WINST).berichten[0]), zin = b => [{ soort: 'bericht', b, eerste: true, laatste: true }], opt = { groep: true, open: f.id, foutTekst: () => '', gesprek: WINST };
  const scheld = { ...f, kaart: null, tekst: 'Wat een kutfilm' }; assert.match(regelsHtml(zin(scheld), opt), /Wat een kutfilm/); assert.match(voorproef(scheld, false), /kutfilm/); assert.doesNotMatch(regelsHtml(zin(scheld), opt), /data-meld/);
  const ander = B.gesprek(MILAN).info.met, van = { ...scheld, van: ander }; assert.doesNotMatch(regelsHtml(zin(van), opt), /kutfilm/, 'bij een ander wel'); assert.match(regelsHtml(zin(van), opt), /data-meld/); flags.melden = false;
  const open = regelsHtml(zin(f), opt), dicht = regelsHtml(zin(f), { ...opt, open: null });
  assert.match(open, /<li class="gb eerst eind vol">.*class="gbkaart">.*<button class="gbtik" data-bericht="b6" aria-expanded="true"><span class="vo">\d/s, 'een echte knop: ook met het toetsenbord'); assert.match(dicht, /class="gbtik" data-bericht="b6" aria-expanded="false"/);
  assert.match(open, /class="bonder"/); assert.doesNotMatch(dicht, /class="bonder"/);
  const nieuw = regelsHtml(zin({ ...f, kaart: 'loterij' }), opt); assert.match(nieuw, /Werk de app bij om dit bericht te zien/); assert.doesNotMatch(nieuw, /gbkaart| vol"/); assert.match(voorproef({ ...f, kaart: 'loterij' }, false), /Werk de app bij/);
});

test('een kaart aantikken geeft de tijd, en een knop erin doet alleen wat die knop doet', async () => {
  await scherm(WINST); const kaart = { querySelector: () => ({ dataset: { bericht: 'b6' } }) }, tik = knop => klik.forEach(f => f({ target: { closest: s => (s === '.gbkaart' ? kaart : knop) } }));
  tik({}); assert.ok(!topS().open); tik(null); assert.equal(topS().open, 'b6'); tik({}); assert.equal(topS().open, 'b6'); tik(null); assert.ok(!topS().open);
});

test('honderden berichten: onderaan staan alleen de laatste, bladeren haalt de rest er weer bij, en terwijl je bladert verdwijnt er niets', async () => {
  await scherm(QUIZ); const d = topS(), p = document.querySelector('#panel'), el = document.querySelector('#ch-berichten'), b = C.berichtenStand(QUIZ).berichten; let nr = 100;
  const bij = n => { for (; n--; nr++) b.push({ ...b[1], id: 'x' + nr, volgnr: nr, gebruikersnaam: 'p' + nr % 40, moment: Date.now() }) }, staan = () => [...el.innerHTML.matchAll(/data-bericht="x(\d+)"/g)].map(m => +m[1]), meer = () => /data-act="gesprekMeer"/.test(el.innerHTML);
  Object.assign(p, { scrollHeight: 9000, clientHeight: 800, scrollTop: 8200 }); bij(150); zetBerichten(d); assert.equal(staan().length, 150); assert.equal(meer(), false, 'tot 200 staat gewoon alles er');
  bij(190); zetBerichten(d); assert.deepEqual([staan().length, staan()[0], staan().at(-1), meer()], [100, 340, 439, true]);
  p.scrollTop = 0; bij(150); zetBerichten(d); assert.deepEqual([staan().length, staan()[0]], [250, 340], 'je leest verderop: boven gaat er niets af');
  assert.equal(toonEerder(d), true); assert.equal(staan()[0], 240); toonEerder(d); toonEerder(d); assert.deepEqual([staan().length, staan()[0], meer()], [490, 100, false]); assert.equal(toonEerder(d), false, 'nu de server');
  p.scrollTop = 8200; bij(1); zetBerichten(d); assert.deepEqual([staan().length, staan().at(-1)], [100, 590], 'weer onderaan: weer kort'); Object.assign(p, { scrollHeight: undefined, clientHeight: undefined, scrollTop: 0 });
});

test('VoiceOver leest in een grote groep hooguit eens per tien seconden iets voor, in een kleine groep elk bericht', async () => {
  const el = document.querySelector('#ch-nieuw'), b = () => C.berichtenStand(QUIZ).berichten, zeg = tekst => { b().push({ ...b()[1], id: tekst, volgnr: b().at(-1).volgnr + 1, tekst }); el.textContent = ''; zetBerichten(topS()); return el.textContent };
  await scherm(QUIZ); assert.equal(zeg('een'), 'Wouter: een'); assert.deepEqual([zeg('twee'), zeg('drie')], ['', '']);
  rijen[0].leden = 12; await C.laadGesprekken({ opnieuw: true }); assert.deepEqual([zeg('vier'), zeg('vijf')], ['Wouter: vier', 'Wouter: vijf']);
});

// ---------- melden en blokkeren ----------
const paneel = () => document.querySelector('#panel').innerHTML;
/** Een bericht van de server zoals jij het ziet nadat je de schrijver blokkeerde. */
const verberg = b => Object.assign(b, { gebruikersnaam: null, weergavenaam: null, tekst: '', film_id: null, verborgen: true });

test('iemand uit de quizgroep die je niet kent melden en blokkeren: met de naam die je in de chat zag, en daarna zijn zijn berichten weg', async t => {
  let nu = 5000; t.mock.method(performance, 'now', () => nu); flags.melden = true; const lang = 'Wouter de Vries-Haverkamp van Dam', gestuurd = [], wouter = berichten[QUIZ][1]; wouter.weergavenaam = lang;
  stuk = (n, a) => { if (n === 'meld') { gestuurd.push(a); return true } if (n === 'blokkeer') { gestuurd.push(a); verberg(wouter); return true } return null };
  await scherm(QUIZ); const tik = o => handle({ dataset: o }); tik({ bericht: 'b2' }); assert.match(paneel() + document.querySelector('#ch-berichten').innerHTML, /data-meld="bericht" data-meld-doel="b2" data-meld-wie="wouter" data-meld-naam="Wouter de Vries-Haverkamp van Dam"/);
  tik({ meld: 'bericht', meldDoel: 'b2', meldWie: 'wouter', meldNaam: lang }); assert.equal(topS().k, 'melden'); assert.match(paneel(), new RegExp('<div class="sub">' + lang)); assert.doesNotMatch(paneel(), /@wouter/); tik({ meldReden: 'spam' }); dispatch('meldVerstuur'); await wacht();
  assert.equal(topS().klaar, true, 'gemeld'); assert.equal(gestuurd.length, 1); assert.match(paneel(), /data-act="meldBlokkeer"[^>]*>Wouter blokkeren</); dispatch('meldBlokkeer');
  assert.deepEqual([topS().k, topS().naam], ['persoonMenu', 'wouter']); assert.match(paneel(), new RegExp('<h3 class="mq">' + lang)); assert.doesNotMatch(paneel(), /ch-met|persoonOntvriend|data-vriend/, 'niets om hem te schrijven, en geen vriendschap om te beëindigen');
  nu += BEDENKTIJD + 1; vragen = []; dispatch('persoonBlokkeer'); await wacht(30); assert.equal(gestuurd.length, 2); assert.ok(aantal('gesprekken') >= 1); assert.equal(topS().k, 'gesprek', 'terug in de groep, zonder zijn berichten');
  const s = await scherm(QUIZ); assert.doesNotMatch(s.berichten, /Wouter|elf|11 goed/); assert.match(s.berichten, /Bericht verborgen/); assert.doesNotMatch(s.berichten, /data-bericht="b[23]"/, 'een verborgen bericht heeft geen knop meer'); flags.melden = false;
});

test('iemand blokkeren vanuit een gesprek met alleen hem: daar valt niets meer te lezen, dus dan gaat alles dicht', async t => {
  let nu = 5000; t.mock.method(performance, 'now', () => nu); stuk = n => (n === 'blokkeer' ? true : null); await scherm(MILAN); show({ k: 'persoonMenu', naam: 'milan' });
  dispatch('persoonBlokkeer'); assert.equal(topS().bevestig, 'blokkeren'); nu += BEDENKTIJD + 1; dispatch('persoonBlokkeer'); await wacht(30); assert.equal(topS(), undefined);
});

test('een aangetikt bericht wordt weggehaald: ook de tijd en Melden eronder gaan dan weg', async () => {
  flags.melden = true; await scherm(QUIZ); handle({ dataset: { bericht: 'b2' } }); const el = document.querySelector('#ch-berichten'); assert.match(el.innerHTML, /class="bonder".*data-meld-doel="b2"/s);
  Object.assign(berichten[QUIZ][1], { verwijderd: true, tekst: '' }); C.opSein({ soort: 'verwijderd', gesprek: QUIZ, volgnr: 2 }); assert.match(el.innerHTML, /Bericht verwijderd/); assert.doesNotMatch(el.innerHTML, /bonder|data-meld/); flags.melden = false;
});

test('in de quizgroep leidt niets naar een profiel dat er misschien niet is, en van een verwijderd account blijft geen dode knop over', async () => {
  flags.melden = true; berichten[QUIZ].push(bericht(8, { ...mens('evi'), tekst: 'Weg ermee', verwijderd: false })); await scherm(QUIZ); assert.doesNotMatch(paneel(), /data-vriend|data-persoon-menu|data-ch-met/);
  berichten[MILAN][0] = bericht(7, { tekst: 'Hoi' }); rijen[2] = { ...rijen[2], gebruikersnaam: null, weergavenaam: null, kan_sturen: false }; await C.laadGesprekken({ opnieuw: true }); const s = await scherm(MILAN);
  assert.match(s.kop, /Verwijderd account/); assert.doesNotMatch(s.kop, /data-vriend|data-persoon-menu/); assert.doesNotMatch(s.voet, /ch-tekst/); flags.melden = false;
});

// ---------- op slot ----------
/** De server laat de quizgroep los: hij staat niet meer in de lijst, en alles erin geeft 'niet-gevonden'. */
const serverSluit = () => { rijen = rijen.filter(r => r.id !== QUIZ); delete berichten[QUIZ] };
const nietAangekomen = id => C.berichtenStand(id).berichten.filter(b => b.vanMij && b.volgnr == null);
/** De lijst opnieuw, met de quizgroep die over zoveel ms dichtgaat. */
async function sluitOver(ms) { rijen[0].quiz.sluit_op = iso(Date.now() + ms); await C.laadGesprekken({ opnieuw: true }) }

test('de groep gaat dicht: op dat moment uit de lijst en uit Ongelezen, en het open gesprek zegt het, zonder iets aan de server te vragen', async () => {
  await sluitOver(120); await scherm(QUIZ); await B.gelezen(QUIZ); const paneel = document.querySelector('#panel'); assert.ok(rij('quiz')); await wacht(); vragen = [];
  await wacht(160); assert.equal(rij('quiz'), undefined); assert.deepEqual(namen(chatDeel()), ['Fillem', 'Milan']);
  const g = B.gesprek(QUIZ); assert.deepEqual([g.stand, g.dicht, g.kanSturen, g.berichten.length], ['weg', 'Filmquiz: horror', false, 0]); assert.deepEqual(vragen, [], 'geen 250 telefoons die het op dezelfde tel gaan vragen');
  closeSheet(); show({ k: 'gesprek', id: QUIZ }); assert.deepEqual(kopTekst(paneel.innerHTML), ['Filmquiz: horror', '212 mensen'], 'de kop blijft wat hij was, alleen zonder de tijd'); assert.match(paneel.innerHTML, /gteken/);
  assert.match(paneel.innerHTML, /Deze groep is dicht\. Tot de volgende quiz!/); assert.doesNotMatch(paneel.innerHTML, /ch-tekst|Opnieuw/);
  await B.gelezen(QUIZ); await B.meerBerichten(QUIZ); await wacht(); assert.deepEqual(vragen, []); serverSluit(); await C.laadGesprekken({ opnieuw: true }); assert.equal(B.gesprek(QUIZ).dicht, 'Filmquiz: horror', 'ook als de server hem niet meer noemt');
});

test('dit toestel loopt voor, en dat horen we pas als de wekker al gezet is: de groep gaat dicht op de tijd van de server, en het scherm ook', async () => {
  await sluitOver(60); await scherm(QUIZ); stuk = n => n === 'quiz_stand' && { nu: iso(Date.now() - 150), aan: true, mij: {}, quiz: null }; await Q.ververs();
  try { await wacht(110); assert.match(staatEr(), /Ik had 11 goed/, 'volgens dit toestel is het al zover'); await wacht(190); assert.match(staatEr(), /Deze groep is dicht/) } finally { Q.vergeet() }
});

test('wat nog onderweg was of bleef liggen: hooguit één poging, en daarna is het stil', async () => {
  await sluitOver(150); await B.laadGesprek(QUIZ); stuk = n => n === 'stuur' && { code: '503', fout: 'storing' };
  await B.stuur(QUIZ, { tekst: 'Tot volgende week' }); assert.equal(nietAangekomen(QUIZ).length, 1); assert.equal(C.misteIets(QUIZ), true, 'zolang de groep open is, wel nog eens');
  await wacht(180); stuk = null; vragen = []; assert.equal(C.misteIets(QUIZ), false); C.verstuurWachtende(); vangnet(QUIZ); vangnet(undefined); await wacht(); assert.deepEqual(vragen, [], 'dicht: niets blijft het proberen');
});

test('de server sloot eerder dan onze klok: één poging, de lijst wordt vernieuwd, en het gesprek zegt dat de groep dicht is', async () => {
  await sluitOver(5 * 60e3); await B.laadGesprek(QUIZ); await B.gelezen(QUIZ); serverSluit(); vragen = [];
  const r = await B.stuur(QUIZ, { tekst: 'Nog één ding' }); assert.equal(r.fout, 'niet-gevonden'); await wacht(); assert.equal(aantal('stuur'), 1); assert.equal(aantal('gesprekken'), 1); assert.equal(B.gesprek(QUIZ).dicht, 'Filmquiz: horror');
  vragen = []; for (let i = 0; i < 5; i++) { C.verstuurWachtende(); vangnet(QUIZ); await B.gelezen(QUIZ); await wacht(2) } assert.equal(aantal('stuur') + aantal('gelezen'), 0, 'geen lus');
});

test('eruit gezet of afgezegd, uren voor het sluiten: voor jou is de groep dicht, en de kop brengt je naar de quizpagina', async () => {
  const klopt = async wat => {
    closeSheet(); show({ k: 'gesprek', id: QUIZ }); await wacht(); assert.equal(B.gesprek(QUIZ).stand, 'weg', wat); assert.match(staatEr(), /Deze groep is dicht/, wat);
    assert.deepEqual(kopTekst(topS().kop), ['Filmquiz: horror', '212 mensen']);
  };
  await sluitOver(5 * UUR); delete berichten[QUIZ]; await klopt('de berichten merken het eerst'); rijen = rijen.filter(r => r.id !== QUIZ); await C.laadGesprekken({ opnieuw: true }); await klopt('de lijst weet het ook');
});

test('een oude link of melding naar een groep die er niet meer is: het gesprek zegt het, en opnieuw tekenen vraagt niets', async () => {
  serverSluit(); await C.laadGesprekken({ opnieuw: true }); C.vergeetGesprek(QUIZ); vragen = []; closeSheet(); show({ k: 'gesprek', id: QUIZ }); await wacht(60);
  assert.match(document.querySelector('#ch-berichten').innerHTML, /Dit gesprek bestaat niet/); assert.equal(aantal('berichten'), 1); assert.equal(aantal('gesprekken'), 1, 'onze lijst kon oud zijn');
  for (let i = 0; i < 5; i++) { zetBerichten(topS()); await wacht(5) } assert.deepEqual([aantal('berichten'), aantal('gesprekken')], [1, 1]);
});

test('de klok van dit toestel loopt voor: zolang de server de groep noemt, blijft hij gewoon staan', async () => {
  await sluitOver(-10 * 60e3); assert.ok(rij('quiz')); assert.equal(rij('quiz').quiz.sluitOp, null, 'dan zeggen we ook niet wanneer hij dichtgaat');
  await B.laadGesprek(QUIZ); assert.equal(B.gesprek(QUIZ).stand, 'ok'); assert.equal((await B.stuur(QUIZ, { tekst: 'Hoi' })).ok, true); assert.equal((await scherm(QUIZ)).regel, undefined);
  await sluitOver(-10); assert.equal(rij('quiz'), undefined, 'een antwoord dat net onderweg was, brengt hem niet terug');
});

test('geschorst: in de quizgroep en bij Fillem staat waarom je niets kunt sturen, ook als de server het pas bij het versturen zegt', async () => {
  rijen[0].kan_sturen = false; rijen[1].kan_sturen = false; await C.laadGesprekken({ opnieuw: true });
  for (const id of [QUIZ, WINST]) { const { voet } = await scherm(id); assert.match(voet, /Je account is geschorst/); assert.doesNotMatch(voet, /ch-tekst/) }
  setSetting('taal', 'en'); assert.match((await scherm(WINST)).voet, /Your account has been suspended/); setSetting('taal', 'nl');
  rijen[0].kan_sturen = true; await C.laadGesprekken({ opnieuw: true }); await B.laadGesprek(QUIZ); stuk = n => n === 'stuur' && { fout: 'kan-niet-sturen' }; rijen[0].kan_sturen = false; vragen = [];
  assert.equal((await B.stuur(QUIZ, { tekst: 'Hoi' })).fout, 'kan-niet-sturen'); assert.equal(B.gesprek(QUIZ).kanSturen, true, 'we weten nog niet waarom'); await wacht(); assert.equal(aantal('gesprekken'), 1, 'dat zegt de lijst'); assert.match((await scherm(QUIZ)).voet, /Je account is geschorst/);
  C.verstuurWachtende(); await wacht(); assert.equal(aantal('stuur'), 1);
});

test('de quiz wordt afgezegd terwijl je typt: het gesprek is er niet meer, en er staat niet dat jij geschorst bent', async () => {
  await sluitOver(5 * UUR); await scherm(QUIZ); stuk = n => n === 'stuur' && { fout: 'kan-niet-sturen' }; rijen = rijen.filter(r => r.id !== QUIZ); const klaar = B.stuur(QUIZ, { tekst: 'Hoi' }); await wacht(); assert.equal((await klaar).fout, 'kan-niet-sturen');
  assert.equal(B.gesprek(QUIZ).stand, 'weg'); assert.match(staatEr(), /Deze groep is dicht/); assert.doesNotMatch(document.querySelector('.gvoet').outerHTML, /geschorst|ch-tekst/);
});

test('zolang we nog niet alles weten kun je al typen: het invoervak komt en gaat niet, en je cursor blijft waar hij was', async () => {
  const [quiz] = rijen.splice(0, 1); C.vergeetChat(); leegToestel(); await C.laadGesprekken(); rijen.unshift(quiz); traag = n => (n === 'gesprekken' ? 60 : 5); const kon = [], kijk = () => { const g = B.gesprek(QUIZ); kon.push([g.stand, g.kanSturen]) };
  const klaar = B.laadGesprek(QUIZ); for (let i = 0; i < 10; i++) { kijk(); await wacht(8) } await klaar; kijk(); assert.deepEqual([...new Set(kon.map(k => k.join()))], ['laden,true', 'ok,true']); traag = null;
  C.vergeetChat(); leegToestel(); stuk = n => n === 'gesprekken' && { code: '503', fout: 'storing' }; await B.laadGesprek(QUIZ); assert.deepEqual([B.gesprek(QUIZ).stand, B.gesprek(QUIZ).kanSturen], ['fout', true], 'de lijst mislukt: het gesprek is er misschien gewoon');
});

test('in het voorbeeld gaat de groep op dezelfde manier dicht', async () => {
  await DQ.doeMee('demo-0', true); for (let i = 0; i < 3; i++) DQ.volgendMoment(); const id = DV.gesprekken().lijst.find(l => l.soort === 'quiz').id; assert.equal(DV.gesprek(id).stand, 'ok');
  while (DV.gesprek(id).stand === 'ok') DQ.volgendMoment();
  await sluitOver(20); await B.laadGesprek(QUIZ); await wacht(60); const echt = B.gesprek(QUIZ), demo = DV.gesprek(id); assert.deepEqual(sleutels(demo), sleutels(echt)); assert.equal(demo.stand, 'weg'); assert.match(demo.dicht, /^Filmquiz: /); assert.deepEqual([demo.eruit, echt.eruit], [false, false], 'dicht voor iedereen, niet: jij bent eruit');
  for (const deel of ['groep', 'quiz']) assert.deepEqual(sleutels(demo.info[deel]), sleutels(echt.info[deel])); assert.deepEqual(sleutels(demo.info), sleutels(echt.info)); assert.equal(echt.info.groep.aantal, 212); assert.ok(demo.info.groep.leden.length && echt.info.groep.leden.length);
});

test('de groep gaat dicht terwijl je typt: VoiceOver en het toetsenbord gaan verder bij de kop, niet weer bovenaan de app', async () => {
  await sluitOver(80); await scherm(QUIZ); const p = document.querySelector('#panel'), veld = document.querySelector('#ch-tekst'), voet = document.querySelector('.gvoet'), kop = document.querySelector('#panel .kopbalk h1'), was = p.contains; let focus = 0; voet.outerHTML = '';
  Object.assign(veld, { id: 'ch-tekst', matches: x => /textarea/.test(x) }); kop.focus = () => { focus++; document.activeElement = kop }; p.contains = e => (e === veld ? !/^<div class="gvoet"><\/div>$/.test(voet.outerHTML) : e === kop); document.activeElement = veld;
  try { zetBerichten(topS()); assert.equal(focus, 0, 'zolang hij open is blijft de cursor in het vak'); await wacht(130); assert.match(staatEr(), /Deze groep is dicht/); assert.deepEqual([focus, kop.tabIndex], [1, -1]) }
  finally { document.activeElement = null; p.contains = was; Object.assign(veld, { id: undefined, matches: () => false }) }
});

test('met het toetsenbord op \'Oudere berichten\': je blijft daar staan terwijl ze laden, en is hij daarna weg, dan sta je bij de kop', async () => {
  const oud = Array.from({ length: 120 }, (_, i) => bericht(i + 1, { ...mens('femke'), tekst: 'nr ' + (i + 1) })); berichten[QUIZ] = oud;
  stuk = (n, a) => (n === 'berichten' && a.gesprek === QUIZ && a.na_volgnr == null ? oud.filter(b => b.volgnr < (a.voor_volgnr ?? 1e9)).slice(-a.aantal) : null);
  await C.laadGesprekken({ opnieuw: true }); await scherm(QUIZ);
  const p = document.querySelector('#panel'), lijst = document.querySelector('#ch-berichten'), kop = document.querySelector('#panel .kopbalk h1'), was = { contains: p.contains, querySelectorAll: p.querySelectorAll }; let html = '', knop = null;
  // de knop zoals hij in de html staat: bij elke keer tekenen een nieuwe, en de browser haalt de focus van de oude af
  const maak = uit => ({ naam: 'ouder', tagName: 'BUTTON', disabled: uit, isConnected: true, attributes: [{ name: 'data-act', value: 'gesprekMeer' }], matches: s => /button/.test(s), focus() { if (!uit) document.activeElement = this } });
  Object.defineProperty(lijst, 'innerHTML', { configurable: true, get: () => html, set(h) { const m = (html = h).match(/<button[^>]*data-act="gesprekMeer"[^>]*>/), stond = document.activeElement === knop; if (knop) knop.isConnected = false; knop = m && maak(/ disabled/.test(m[0])); if (stond) document.activeElement = document.body } });
  Object.assign(p, { contains: e => e === kop || (!!knop && e === knop), querySelectorAll: s => (s === 'BUTTON' && knop ? [knop] : []) }); Object.assign(kop, { naam: 'kop', focus() { document.activeElement = kop } }); document.activeElement = document.body;
  const waar = () => document.activeElement?.naam, teken = () => { lijst.__kbHtml = null; zetBerichten(topS()) }, haal = async () => { knop.focus(); const r = B.meerBerichten(QUIZ); teken(); const tijdens = [knop.disabled, waar()]; await r; teken(); return [tijdens, waar()] };
  try {
    teken(); assert.ok(knop); assert.deepEqual(await haal(), [[true, undefined], 'ouder'], 'er zijn er nog meer'); assert.deepEqual(await haal(), [[true, undefined], 'kop'], 'dit waren de laatste'); assert.equal(knop, null);
  } finally { delete lijst.innerHTML; Object.assign(p, was); document.activeElement = null }
});

// ---------- de streep 'N nieuw' ----------
/** Boven welk bericht de streep staat, en wat erin staat: 'b4: 2 nieuw'. */
const streepIn = html => { const m = html.match(/<li class="gstreep">(.*?)<\/li>(.*)/s); return m ? `${(m[2].match(/data-(?:bericht|van)="(\w+)"/) || [])[1]}: ${m[1]}` : null };

test('de streep staat boven het eerste dat je nog niet las, en blijft daar staan als er intussen meer binnenkomt', async () => {
  rijen[0].gelezen_tot = 2; await C.laadGesprekken({ opnieuw: true }); assert.equal(streepIn((await scherm(QUIZ)).berichten), 'b4: 2 nieuw', 'een verborgen bericht telt niet mee');
  await wacht(); berichten[QUIZ].push(bericht(8, { ...mens('evi'), tekst: 'Ik ook!' })); C.opSein({ soort: 'bericht', gesprek: QUIZ, volgnr: 8 }); await C.laadBerichten(QUIZ); assert.match(staatEr(), /Ik ook!/); assert.equal(streepIn(staatEr()), 'b4: 2 nieuw');
  rijen[0].gelezen_tot = 8; await C.laadGesprekken({ opnieuw: true }); assert.equal(streepIn((await scherm(QUIZ)).berichten), null, 'de volgende keer is alles gelezen'); await wacht(); assert.equal(streepIn(staatEr()), null);
});

test('in het voorbeeld klopt de streep met de teller in de lijst', () => {
  const l = DV.gesprekken().lijst; assert.ok(l.some(x => x.ongelezen > 1) && l.some(x => !x.ongelezen));
  for (const x of l) { const g = DV.gesprek(x.id), s = streepBij(g.berichten, g.info.las, g.berichten.length); assert.equal(s?.n || 0, x.ongelezen) }
});

test('stonden de berichten er al, dan staat de streep er meteen, en telt mee wat er bij het openen nog binnenkomt', async () => {
  rijen[0].gelezen_tot = 2; await C.laadGesprekken({ opnieuw: true }); await B.laadGesprek(QUIZ); berichten[QUIZ].push(bericht(8, { ...mens('evi'), tekst: 'Ik ook!' })); traag = () => 20;
  closeSheet(); show({ k: 'gesprek', id: QUIZ }); assert.equal(streepIn(document.querySelector('#panel').innerHTML), 'b4: 2 nieuw', 'geen sprong als hij er later bij komt'); await wacht(80); traag = null; assert.equal(streepIn(staatEr()), 'b4: 3 nieuw');
});

test('meer nieuw dan er in één keer laadt: geen streep op de verkeerde plek, maar zodra je zo ver terug bent staat hij er', async () => {
  berichten[QUIZ] = Array.from({ length: 180 }, (_, i) => bericht(i + 1, { ...mens('evi'), tekst: 'Nummer ' + (i + 1) })); const l = () => berichten[QUIZ];
  stuk = (n, a) => (n === 'berichten' && a.gesprek === QUIZ && a.na_volgnr == null ? l().filter(b => b.volgnr < (a.voor_volgnr ?? 1e9)).slice(-a.aantal) : null);
  rijen[0] = quizRij({ ...rijMet(l().at(-1)), ongelezen: 120, gelezen_tot: 60 }); await C.laadGesprekken({ opnieuw: true }); assert.equal(streepIn((await scherm(QUIZ)).berichten), null);
  await B.meerBerichten(QUIZ); assert.equal(streepIn(staatEr()), null, 'vanaf 81'); await B.meerBerichten(QUIZ); assert.equal(streepIn(staatEr()), 'b61: 120 nieuw');
});

test('uit een link of melding, voordat de lijst er is: eerst weten waar je was, dan pas doorgeven dat je het las', async () => {
  rijen[0].gelezen_tot = 2; C.vergeetChat(); leegToestel(); closeSheet(); traag = n => (n === 'gesprekken' ? 40 : 0); vragen = []; show({ k: 'gesprek', id: QUIZ }); await wacht(20); assert.equal(C.berichtenStand(QUIZ).stand, 'ok'); assert.equal(aantal('gelezen'), 0);
  await wacht(60); assert.equal(streepIn(staatEr()), 'b4: 2 nieuw'); assert.equal(aantal('gelezen'), 1); traag = null;
});

test('css geldt overal, en de chat en de groepen noemen hun klassen allebei g…: nooit dezelfde naam', () => {
  const klassen = map => {
    const plek = new URL(`../src/features/${map}/`, import.meta.url), css = readdirSync(plek).filter(f => f.endsWith('.css')).map(f => readFileSync(new URL(f, plek), 'utf8')).join('');
    return new Set(css.replace(/\/\*.*?\*\//gs, '').match(/\.g[\w-]+(?=[^{}]*\{)/g));
  };
  const chat = klassen('chat'), groepen = klassen('groepen'); assert.ok(chat.size > 20 && groepen.size > 20); chat.delete('.groot');   // html.groot: tablet en laptop
  assert.deepEqual([...chat].filter(k => groepen.has(k)), []);
});

test('maten van het gesprek, ook met grote letters: de kop mag over twee regels, een bericht is goed te raken, en de knoppen zijn net zo hoog als het vak', () => {
  const css = ['style', 'gesprek', 'groot'].map(n => readFileSync(new URL(`../src/features/chat/${n}.css`, import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '')).join('');
  /** Wat er in de opmaak staat voor precies deze kiezer → {eigenschap: waarde} */
  const van = kiezer => Object.fromEntries([...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m => m[1].trim() === kiezer).flatMap(m => m[2].split(';')).map(r => r.split(':').map(x => x.trim())));
  const px = maat => maat.split(' ').map(parseFloat), tokens = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8'),
    rem = v => parseFloat(v.replace(/var\((--[\w-]+)\)/, (_, n) => new RegExp(`${n}: ([^;]+);`).exec(tokens)[1])), regel = r => rem(r['font-size']) * r['line-height'];   // regel: zo hoog is één regel tekst, in rem
  assert.equal(van('.gheel')['white-space'], 'normal'); assert.equal(van('.gheel > span').display, 'inline-block', 'de naam, het aantal mensen en de sluittijd breken elk pas af als het echt niet past');
  const bericht = van('.gbub'), [boven, , onder] = px(bericht.padding), rand = -px(van('button.gbub::after').inset)[0]; assert.ok(boven + onder + 16 * regel(bericht) + 2 * rand >= 44, 'een bericht van één regel');
  const vak = van('.ginvoer textarea'), [, minstens, letters, wit] = /^max\((\d+)px, ([\d.]+)rem \+ (\d+)px\)$/.exec(van('.ginvoer')['--regel']).map(Number);
  assert.ok(minstens >= 44); assert.equal(wit, 2 * px(vak.padding)[0]); assert.equal(letters.toFixed(4), regel(vak).toFixed(4), 'ander formaat letters in het vak: reken --regel opnieuw uit');
  assert.deepEqual([vak['min-height'], van('.gplus').height, van('.gstuur').height, van('.gstuur').width], Array(4).fill('var(--regel)'));
  for (const kiezer of ['.gwie', '.gesprek > .vstand']) assert.equal(van(kiezer)['text-wrap'], 'balance', kiezer + ': geen los woord op de tweede regel');
  assert.equal(van('.gb.jij .bonder')['justify-content'], 'flex-end', '\'Niet verstuurd\' staat onder je eigen bericht'); assert.equal(van('.gb.jij:has(.mis)').width, '100%');
  const rij = 'html.groot .vrij[aria-current="true"]'; assert.ok(van(rij).background);
  assert.notEqual(van(rij + ' .stil').background || van('.vteller.stil').background, van(rij).background, 'het stille rondje blijft te zien op de gekozen rij');
});
