// De quizgroep en het gesprek met Fillem in de chat: rijen zoals migratie 39 ze geeft worden precies dezelfde vormen als het voorbeeld, en alles wat er in
// een gesprek mis kan gaan (net open, dicht, geschorst, leeg). Geen netwerk: een nep-Supabase. Honderd berichten tegelijk: chat-drukte.test.js.
import './hulp/browser.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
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
const DQ = await import('../src/features/quiz/demo/bron.js');
const { vergeetGroepen } = await import('../src/features/groepen/echt-bron.js');
const { FILLEM } = await import('../src/features/vrienden/ik.js');

const UUR = 36e5, QUIZ = '33333333-0000-4000-8000-000000000001', WINST = '33333333-0000-4000-8000-000000000002', MILAN = '33333333-0000-4000-8000-000000000003';
const iso = ms => new Date(ms).toISOString(), wacht = (ms = 15) => new Promise(r => setTimeout(r, ms));
const mens = n => ({ gebruikersnaam: n, weergavenaam: n[0].toUpperCase() + n.slice(1), goud: false });
const leeg = { gebruikersnaam: null, weergavenaam: null, kan_sturen: true, ongelezen: 0, gelezen_tot: 0, ander_gelezen_tot: null, laatste_volgnr: null, laatste_van_mij: false, laatste_tekst: null, laatste_film_id: null,
  laatste_verwijderd: false, laatste_verborgen: false, laatste_van: null, laatste_van_naam: null, laatste_kaart: null, naam: null, leden: null, gezichten: null, gedempt: false, quiz: null };
const bericht = (volgnr, uit) => ({ id: 'b' + volgnr, volgnr, van_mij: false, gebruikersnaam: null, weergavenaam: null, tekst: '', film_id: null, created_at: iso(Date.now() - 9e5 + volgnr * 6e4), verwijderd: false, verborgen: false, kaart: null, ...uit });
/** Het laatste bericht zoals het in de rij van gesprekken() staat. */
const rijMet = b => ({ laatste_volgnr: b.volgnr, laatste_van_mij: b.van_mij, laatste_tekst: b.tekst, laatste_film_id: b.film_id, laatste_van: b.gebruikersnaam, laatste_van_naam: b.weergavenaam, laatste_verwijderd: b.verwijderd,
  laatste_verborgen: b.verborgen, laatste_kaart: b.verborgen ? null : b.kaart, laatste_moment: b.created_at });

let rijen, berichten, vragen, stuk;
const quizRij = (uit = {}) => ({ ...leeg, id: QUIZ, soort: 'quiz', leden: 212, gezichten: ['anna', 'femke', 'milan'].map(mens), laatste_moment: iso(Date.now() - UUR),
  quiz: { id: 'q1', genre: 'horror', maandag: '2026-12-28', open_op: iso(Date.now() - UUR), sluit_op: iso(Date.now() + UUR) }, ...uit });
const fillemRij = (uit = {}) => ({ ...leeg, id: WINST, soort: 'fillem', quiz: { id: 'q1', genre: 'horror', maandag: '2026-12-28', open_op: null, sluit_op: null }, ...uit });
const antwoord = {
  gesprekken: () => rijen, mijn_groepen: () => [], vrienden: () => [{ ...mens('milan'), status: 'vrienden', sinds: '2025-01-01T00:00:00Z' }], gelezen: () => true,
  berichten: a => { const l = berichten[a.gesprek]; return l ? l.filter(b => b.volgnr > (a.na_volgnr || 0)).slice(0, a.aantal) : { fout: 'niet-gevonden' } },
  stuur: a => (berichten[a.gesprek] ? [{ volgnr: 99, created_at: iso(Date.now()) }] : { fout: 'niet-gevonden' })
};
zetClientVoorTest({
  rpc: async (naam, a = {}) => { vragen.push(naam); const r = stuk?.(naam, a) || antwoord[naam]?.(a) || null; return r?.fout ? { data: null, error: { code: r.code || 'P0001', message: r.fout } } : { data: r, error: null } },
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
  vragen = []; stuk = null; C.vergeetChat(); vergeetGroepen(); DQ.vergeet(); DV.vergeet();
  await laadProfiel(); B.vrienden(); await C.laadGesprekken(); B.groepen(); await wacht();
});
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
  const [quiz] = rijen.splice(0, 1); C.vergeetChat(); await C.laadGesprekken(); vragen = []; rijen.unshift(quiz);
  const klaar = B.laadGesprek(QUIZ); assert.equal(B.gesprek(QUIZ).stand, 'laden'); await klaar;
  const s = B.gesprek(QUIZ); assert.equal(s.stand, 'ok'); assert.equal(s.info.groep.naam, 'Filmquiz: horror'); assert.equal(s.berichten.length, 5);
  assert.deepEqual([aantal('gesprekken'), aantal('berichten')], [1, 1]); await B.laadGesprek(QUIZ); assert.equal(aantal('gesprekken'), 1, 'daarna niet steeds opnieuw');
});

test('een quizgroep waar nog niemand iets schreef: hij staat in de lijst, en opent gewoon', async () => {
  berichten[QUIZ] = []; rijen[0] = quizRij(); await C.laadGesprekken({ opnieuw: true }); await B.laadGesprek(QUIZ);
  assert.equal(rij('quiz').laatste, null); assert.equal(rij('quiz').moment, Date.parse(rijen[0].laatste_moment)); const s = B.gesprek(QUIZ); assert.deepEqual([s.stand, s.berichten, s.kanSturen], ['ok', [], true]);
  DV.zetGesprek({ id: 'quiz-groep', soort: 'quiz', met: null, leden: [], aantal: 1, quiz: { genre: 'horror' }, nieuw: 0, gemaakt: 1, b: [] }); assert.equal(DV.gesprekken().lijst.some(l => l.id === 'quiz-groep'), true, 'in het voorbeeld ook');
});
