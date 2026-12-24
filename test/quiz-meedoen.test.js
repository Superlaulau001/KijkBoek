// De quizpagina in beeld, met de voorbeeldquiz: elk moment van de week tekent, het vinkje vóór 'Doe mee', en afmelden in twee tikken.
import './hulp/browser.js';
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { flags } from '../src/flags.js';
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {} });
const { BEDENKTIJD, dispatch } = await import('../src/core/actions.js');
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
beforeEach(() => { setSetting('taal', 'nl'); D.vergeet(); show({ k: 'quiz' }) }); afterEach(() => { closeSheet(); D.vergeet() });

test('elk moment van de week tekent, met en zonder meedoen, in twee talen', async () => {
  for (const taal of ['nl', 'en']) for (const mee of [false, true]) {
    setSetting('taal', taal); D.vergeet(); if (mee) await D.doeMee('demo-0', true);
    for (let i = 0; i < 6; i++) { show({ k: 'quiz' }, { replace: true }); schoon(html()); schoon(quizKaart()); D.volgendMoment() }
  }
  setSetting('taal', 'nl'); D.vergeet(); await D.doeMee('demo-0', true); for (let i = 0; i < 3; i++) D.volgendMoment();
  D.doeAlsofGewonnen(); show({ k: 'quiz' }, { replace: true }); assert.match(schoon(html()), /Je hebt gewonnen!.*Vul je kaartje in.*Je hebt gewonnen, met 1\.968 punten/s);
});

test("'Doe mee': de eerste keer met het vinkje, daarna in één tik", async () => {
  await doe('quizDoeMee'); assert.equal(topS().k, 'quizMee'); assert.match(schoon(html()), /Ik ben 18 jaar of ouder.*aria-disabled="true"/s);
  await doe('quizMeeJa'); assert.equal(D.stand().quiz.meedoen, false, 'zonder vinkje gebeurt er niets'); assert.equal(topS().k, 'quizMee');
  topS().vink = true; await doe('quizMeeJa'); assert.equal(topS().k, 'quiz'); assert.equal(D.stand().quiz.meedoen, true); assert.match(html(), /Je doet mee.*Meld je af/s);
  await even(130); const tekstVan = s => document.querySelector(s).textContent || '';
  assert.equal(tekstVan('#toast'), '', 'het staat al op de pagina'); assert.equal(tekstVan('#zeg'), 'Je doet mee', 'maar je hoort het wel');
  await D.meldAf(); await doe('quizDoeMee'); assert.equal(D.stand().quiz.meedoen, true, 'de spelregels ken je al'); assert.equal(topS().k, 'quiz');
});

test('afmelden: pas na de tweede tik, en een snelle dubbeltik is geen ja', async () => {
  await D.doeMee('demo-0', true); show({ k: 'quiz' }, { replace: true });
  await doe('quizAfmelden'); assert.match(html(), /Je stoel komt dan vrij voor iemand anders.*Ja, meld me af/s);
  await doe('quizAfmelden'); assert.equal(D.stand().quiz.meedoen, true); await even(BEDENKTIJD + 20); await doe('quizAfmelden');
  assert.equal(D.stand().quiz.meedoen, false); assert.match(html(), /data-act="quizDoeMee"|data-act="swipe"/); assert.doesNotMatch(html(), /Ja, meld me af/);
});

test('van de quizpagina naar de chat of je kaartje en weer terug: er stapelt niets op', async () => {
  const rij = () => stapel().map(d => d.k); registerSheet('gesprek', () => openSheet('<p>het gesprek</p>'));   // de chat zelf hoort bij een andere proef
  await D.doeMee('demo-0', true); for (let i = 0; i < 6 && !D.stand().prijs; i++) { D.volgendMoment(); D.doeAlsofGewonnen() }
  show({ k: 'quiz' }, { replace: true });
  for (const knop of ['quizChat', 'quizPrijs', 'quizChat']) {
    await doe(knop); assert.deepEqual(rij(), ['quiz', 'gesprek'], knop); await doe('quiz'); await even(30); assert.deepEqual(rij(), ['quiz'], 'terug van ' + knop);
  }
});
