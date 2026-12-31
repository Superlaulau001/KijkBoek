// De quizpagina in beeld, met de voorbeeldquiz: elk moment van de week tekent, het vinkje vóór 'Doe mee', en afmelden in twee tikken.
import './hulp/browser.js';
import { registerHooks } from 'node:module';
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { nepQuiz, zetStand } from '../tools/rooktest/nepquiz.mjs';
registerHooks({ load: (url, ctx, next) => { const source = nepQuiz(url, './bron.js'); return source ? { format: 'module', source, shortCircuit: true } : next(url, ctx) } });   // standen die het voorbeeld zelf niet heeft
import { flags } from '../src/flags.js';
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {} });
const { BEDENKTIJD, WACHT_NA, dispatch, listen } = await import('../src/core/actions.js');
const { closeSheet, openSheet, show, stapel, topS } = await import('../src/core/sheets.js'), { registerSheet } = await import('../src/core/router.js');
const { setSetting } = await import('../src/core/settings.js');
await import('../src/features/quiz/index.js');
const D = await import('../src/features/quiz/demo/bron.js');
const { quizKaart } = await import('../src/features/quiz/kaart-screen.js');
flags.quizDemo = true; globalThis.matchMedia = q => ({ matches: /reduced-motion/.test(q) });   // zonder beweging
// een klein venster schuift de pagina zolang in een tweede vak (core/sheets.js)
const vak = document.querySelector('#panel'), tweede = () => ({ ...vak, append() {}, remove() {}, childNodes: [], scrollTop: 0 });
document.createElement = tweede; vak.replaceChildren = () => {}; document.querySelector('#sheet').prepend = () => {};
const html = () => document.querySelector('#panel').innerHTML, even = (ms = 0) => new Promise(r => setTimeout(r, ms));
const doe = async naam => { dispatch(naam, {}, {}); await even() };
/** Geen vergeten sleutel, geen open plek, niets dat 'undefined' of 'NaN' heet. */
const schoon = h => { assert.doesNotMatch(h, /quiz\.[a-z]|\{\w+\}|undefined|NaN|null/); return h };
const tekstVan = s => document.querySelector(s).textContent || '';
beforeEach(() => { setSetting('taal', 'nl'); D.vergeet(); show({ k: 'quiz' }) }); afterEach(() => { closeSheet(); globalThis.__quizNep = null; D.vergeet() });

test('elk moment van de week tekent, met en zonder meedoen, in twee talen', async () => {
  for (const taal of ['nl', 'en']) for (const mee of [false, true]) {
    setSetting('taal', taal); D.vergeet(); if (mee) await D.doeMee('demo-0', true);
    for (let i = 0; i < 6; i++) { show({ k: 'quiz' }, { replace: true }); schoon(html()); schoon(quizKaart()); D.volgendMoment() }
  }
  setSetting('taal', 'nl'); D.vergeet(); await D.doeMee('demo-0', true); for (let i = 0; i < 3; i++) D.volgendMoment();
  D.doeAlsofGewonnen(); show({ k: 'quiz' }, { replace: true }); assert.match(schoon(html()), /Je hebt gewonnen!.*Vul je kaartje in.*1, Jij, 1\.968 punten/s);
});

test("'Doe mee': de eerste keer met het vinkje, daarna in één tik", async () => {
  await doe('quizDoeMee'); assert.equal(topS().k, 'quizMee'); assert.match(schoon(html()), /Ik ben 18 jaar of ouder.*aria-disabled="true"/s);
  await doe('quizMeeJa'); assert.equal(D.stand().quiz.meedoen, false, 'zonder vinkje gebeurt er niets'); assert.equal(topS().k, 'quizMee');
  topS().vink = true; await doe('quizMeeJa'); assert.equal(topS().k, 'quiz'); assert.equal(D.stand().quiz.meedoen, true); assert.match(html(), /Je doet mee.*Meld je af/s);
  await even(130); assert.equal(tekstVan('#toast'), '', 'het staat al op de pagina'); assert.equal(tekstVan('#zeg'), 'Je doet mee', 'maar je hoort het wel');
  await D.meldAf(); await doe('quizDoeMee'); assert.equal(D.stand().quiz.meedoen, true, 'de spelregels ken je al'); assert.equal(topS().k, 'quiz');
});

/** Het venster staat open, met het vinkje aan. keren = hoe vaak er een aanmelding naar de bron ging, antwoord = wat die zegt. */
async function venster(antwoord = (echt, ...a) => echt(...a)) {
  await zetStand('open', D); document.querySelector('#toast').textContent = ''; closeSheet(); show({ k: 'quiz' }); const zie = { keren: 0 }, nep = globalThis.__quizNep; nep.doeMee = async (...a) => { zie.keren++; return antwoord(...a) };
  await doe('quizDoeMee'); assert.equal(topS().k, 'quizMee'); topS().vink = true; return zie;
}
test("'Doe mee' in het venster doet altijd iets, ook als er intussen iets veranderde", async () => {
  for (const [stand, waar, melding, pagina] of [['niet', 'quiz', 'Opgeven kan nu niet.', /Opgeven kan zondag om/], ['mee', 'quiz', '', /Je doet mee.*Meld je af/s], ['offline', 'quizMee', 'Dat lukte niet. Probeer het nog eens.', /Doe mee/]]) {
    const zie = await venster(); await zetStand(stand, D); globalThis.__quizNep.doeMee = async () => { zie.keren++; return {} };   // de groep ging dicht, je meldde je op een ander toestel aan, of het internet viel weg
    await doe('quizMeeJa'); assert.deepEqual([topS().k, tekstVan('#toast'), zie.keren], [waar, melding, 0], stand); assert.match(html(), pagina, stand);
  }
});
test('wat de server zegt als je je opgeeft: bij vol gaat het venster dicht, zonder internet blijft het staan', async () => {
  for (const [fout, waar, melding] of [['vol', 'quiz', 'De groep is net vol.'], ['gewonnen', 'quiz', 'Meedoen kan nu niet.'], ['oude-app', 'quiz', 'De spelregels zijn veranderd. Werk Fillem bij om mee te doen.'], ['offline', 'quizMee', 'Je hebt geen internet.'], ['server', 'quizMee', 'Dat lukte niet. Probeer het nog eens.']]) {
    const zie = await venster(() => ({ fout })); await doe('quizMeeJa'); assert.deepEqual([topS().k, tekstVan('#toast'), zie.keren, !!topS().bezig], [waar, melding, 1, false], fout);
  }
});
test('twee keer tikken is één aanmelding', async () => {
  let los; const zie = await venster(async (echt, ...a) => { await new Promise(r => { los = r }); return echt(...a) });
  dispatch('quizMeeJa', {}, {}); dispatch('quizMeeJa', {}, {}); await even(); assert.deepEqual([zie.keren, topS().bezig], [1, true]); los(); await even(); await even(); assert.deepEqual([zie.keren, topS().k, D.stand().quiz.meedoen], [1, 'quiz', true]);
});
test("'Je doet mee' hoor je één keer: van de kop waar de focus op komt, en anders apart", async () => {
  await D.doeMee('demo-0', true); await D.meldAf(); show({ k: 'quiz' }, { replace: true }); const { zeg } = await import('../src/core/toast.js');
  for (const [focus, hoort] of [[{ closest: s => (s === '.qstand' ? {} : null) }, ''], [{ closest: () => null }, 'Je doet mee'], [null, 'Je doet mee']]) {
    zeg(''); await D.meldAf(); show({ k: 'quiz' }, { replace: true }); document.activeElement = focus; try { await doe('quizDoeMee'); await even(130) } finally { document.activeElement = null }
    assert.equal(D.stand().quiz.meedoen, true); assert.deepEqual([tekstVan('#zeg'), tekstVan('#toast')], [hoort, '']);
  }
});

test('afmelden: pas na de tweede tik, en een snelle dubbeltik is geen ja', async () => {
  await D.doeMee('demo-0', true); show({ k: 'quiz' }, { replace: true });
  await doe('quizAfmelden'); assert.match(html(), /Ja, meld me af.*Je stoel komt dan vrij voor iemand anders/s);
  await doe('quizAfmelden'); assert.equal(D.stand().quiz.meedoen, true); await even(BEDENKTIJD + 20); await doe('quizAfmelden');
  assert.equal(D.stand().quiz.meedoen, false); assert.match(html(), /data-act="quizDoeMee"|data-act="swipe"/); assert.doesNotMatch(html(), /Ja, meld me af/);
});

// Keuring 29 december 2026, nummers 111 en 115
test('afmelden terwijl de server niet antwoordt: de knop blijft staan en laat zien dat hij bezig is, en de melding gaat over het afmelden', async () => {
  for (const [fout, melding] of [['server', 'Dat lukte niet. Probeer het nog eens.'], ['offline', 'Je hebt geen internet.'], ['uitgesloten', 'Afmelden kan nu niet.']]) {
    await zetStand('mee', D); document.querySelector('#toast').textContent = ''; show({ k: 'quiz' }, { replace: true }); let los, keren = 0;
    globalThis.__quizNep.meldAf = () => { keren++; return new Promise(r => { los = r }) };
    await doe('quizAfmelden'); await even(BEDENKTIJD + 20); await doe('quizAfmelden');
    assert.match(html(), /Ja, meld me af/, "hij springt niet terug naar 'Meld je af'"); assert.equal(topS().bezig, true); await doe('quizAfmelden'); assert.equal(keren, 1);
    los({ fout }); await even(); assert.deepEqual([topS().bezig, tekstVan('#toast')], [false, melding], fout); assert.doesNotMatch(html(), /Ja, meld me af/);
  }
});
test('duurt het afmelden langer dan even, dan knippert de knop tot het klaar is', async t => {
  let klik, los; listen({ addEventListener: (soort, fn) => { klik = fn } }); globalThis.CSS ??= { escape: s => s };
  const klas = new Set(), knop = { dataset: { act: 'quizAfmelden' }, tagName: 'BUTTON', classList: { add: k => klas.add(k), remove: k => klas.delete(k) }, setAttribute() {}, removeAttribute() {} };
  t.mock.method(document, 'querySelectorAll', kies => (kies === '[data-act="quizAfmelden"]' ? [knop] : [])); const tik = () => klik({ target: { closest: () => knop }, detail: 0 });
  await zetStand('mee', D); show({ k: 'quiz' }, { replace: true }); globalThis.__quizNep.meldAf = () => new Promise(r => { los = r });
  tik(); await even(BEDENKTIJD + 20); assert.equal(klas.has('wacht'), false); tik(); await even(WACHT_NA + 50); assert.equal(klas.has('wacht'), true); los({ ok: true }); await even(); assert.equal(klas.has('wacht'), false);
});

test('van de quizpagina naar de chat of je kaartje en weer terug: er stapelt niets op', async () => {
  const rij = () => stapel().map(d => d.k); registerSheet('gesprek', () => openSheet('<p>het gesprek</p>'));   // de chat zelf hoort bij een andere proef
  await D.doeMee('demo-0', true); for (let i = 0; i < 6 && !D.stand().prijs; i++) { D.volgendMoment(); D.doeAlsofGewonnen() }
  show({ k: 'quiz' }, { replace: true });
  for (const knop of ['quizChat', 'quizPrijs', 'quizChat']) {
    await doe(knop); assert.deepEqual(rij(), ['quiz', 'gesprek'], knop); await doe('quiz'); await even(30); assert.deepEqual(rij(), ['quiz'], 'terug van ' + knop);
  }
});
