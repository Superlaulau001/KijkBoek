// De filmquiz in beeld: waar kijkt iemand, wanneer tekent het scherm opnieuw, en het adres /quiz.
import './hulp/browser.js';
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { flags } from '../src/flags.js';
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {} });
const { S } = await import('../src/core/shell.js');
const { closeSheet, show, topS } = await import('../src/core/sheets.js');
await import('../src/features/quiz/index.js');
const D = await import('../src/features/quiz/demo/bron.js');
const { waar, zetInZaal } = await import('../src/features/quiz/leven.js');
const { quizAan } = await import('../src/features/quiz/bron.js');
const { quizKaart } = await import('../src/features/quiz/kaart-screen.js');
afterEach(() => { closeSheet(); D.vergeet(); zetInZaal(() => false); S.tab = 'zoek' });

test('waar iemand kijkt: nergens, de lijst, de pagina of de zaal', () => {
  assert.equal(quizAan(), true); assert.equal(waar(), null);
  S.tab = 'sociaal'; S.soc = 'chat'; assert.equal(waar(), null); S.soc = 'groepen'; assert.equal(waar(), 'lijst');
  show({ k: 'quiz' }); assert.equal(topS().k, 'quiz'); assert.equal(waar(), 'pagina'); zetInZaal(() => true); assert.equal(waar(), 'zaal');
});
test('zonder het voorbeeld, en zonder de echte: geen kaart en geen quiz', () => {
  assert.match(quizKaart(), /data-act="quiz"/);
  const eerst = flags.quizDemo; flags.quizDemo = false; try { assert.equal(quizKaart(), ''); assert.equal(waar(), null) } finally { flags.quizDemo = eerst }
});

test("herinneringen: op de website geen blok in Instellingen, en 'Zet in je agenda' geeft een bestand", async () => {
  const { herinnerBlok } = await import('../src/features/quiz/herinner-screen.js'), { afspraakVan } = await import('../src/features/quiz/agenda.js'), { beeldVan } = await import('../src/features/quiz/logic.js');
  assert.equal(herinnerBlok(), '');
  const beeld = () => beeldVan(D.stand(), D.nu()); assert.equal(afspraakVan(beeld()).begin, D.stand().volgende[0].openOp);
  await D.doeMee(D.stand().quiz.id, true); assert.equal(afspraakVan(beeld()).begin, D.stand().quiz.startOp);
});
