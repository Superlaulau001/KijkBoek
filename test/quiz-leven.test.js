// De filmquiz in beeld: waar kijkt iemand, wanneer tekent het scherm opnieuw, en wanneer haalt het iets op.
import { mem } from './hulp/browser.js';
import { test, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { flags } from '../src/flags.js';
import { dispatch } from '../src/core/actions.js';
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {}, matchMedia: q => ({ matches: /reduced-motion/.test(q) }) });   // zonder beweging: een venster is meteen dicht
const { S, render } = await import('../src/core/shell.js');
const { closeSheet, show, topS } = await import('../src/core/sheets.js');
await import('../src/features/quiz/index.js');
const D = await import('../src/features/quiz/demo/bron.js');
const { waar, zetInZaal } = await import('../src/features/quiz/leven.js');
const { bron, quizAan } = await import('../src/features/quiz/bron.js'), E = await import('../src/features/quiz/echt.js'), { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const { quizKaart } = await import('../src/features/quiz/kaart-screen.js');
const { laadProfiel, vergeetProfiel } = await import('../src/core/gedeeld/profiel.js'), { viewVrienden } = await import('../src/features/vrienden/screen.js');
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

/** De echte quiz met een nagemaakte server, op deze tijd. roep = wanneer er iets opgehaald werd. Een antwoord duurt een tiende seconde. server.anders = wat er anders is in de stand,
 *  server.profiel = je profiel, of null. */
async function metServer(tijd, proef) {
  const eerst = { ...flags }, server = { anders: {}, profiel: { gebruikersnaam: 'jij' } }, roep = [], stil = async () => { for (let i = 0; i < 10; i++) await new Promise(r => setImmediate(r)) }, START = Date.parse('2027-01-13T19:00:00Z'), op = min => new Date(START + min * 60_000).toISOString();
  const stand = () => ({ nu: new Date().toISOString(), aan: true, max: 250, minimum: 5, films_nodig: 50, mij: { profiel: true, gezien: 312, akkoord: true }, volgende: [], prijs: null, quiz: { id: 'q0', maandag: '2027-01-11', genre: 'horror', open_op: op(-4740), dicht_op: op(-4081), films_op: op(-3360),
    start_op: op(0), uitslag_op: op(960), sluit_op: op(1679), bezet: 143, meedoen: true, punten: Date.now() >= START + 225_000 ? { punten: 1486, goed: 12, van: 15 } : null }, ...server.anders });
  await new Promise(r => setTimeout(r, 5));   // het venster van de vorige test is dan helemaal dicht: anders maakte dat straks het scherm van deze leeg
  Object.assign(flags, { vrienden: true, chat: true, groepen: true, quiz: true, vriendenDemo: false, quizDemo: false }); mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));
  mock.timers.enable({ apis: ['Date', 'setTimeout'], now: tijd(START) }); mock.method(Math, 'random', () => 0.5);
  zetClientVoorTest({ from: () => ({ select: () => ({ maybeSingle: async () => ({ data: server.profiel, error: null }) }) }), rpc: async naam => { if (naam === 'quiz_stand') roep.push(Date.now() - START); await new Promise(r => setTimeout(r, 100)); return naam === 'quiz_stand' ? { data: stand(), error: null } : { data: null, error: { message: 'x' } } }, channel: () => ({ on() { return this }, subscribe() { return this } }), removeChannel() {} });
  const tik = async (ms, stap = 50) => { for (let over = ms; over > 0; over -= stap) { mock.timers.tick(Math.min(stap, over)); await stil() } };
  try { E.vergeet(); assert.equal(bron(), E); await proef({ roep, tik, server }) } finally {
    closeSheet(); S.tab = 'zoek'; await tik(1100);   // niemand kijkt meer: de klok van leven.js stopt vanzelf
    E.vergeet(); mock.timers.reset(); mock.restoreAll(); mem.delete('kb-account'); mem.delete('kb-quizkaart'); vergeetProfiel(); Object.assign(flags, eerst);   // de nagemaakte server blijft staan: zonder zou de app de echte opzoeken
  }
}
test('open je Vrienden, dan halen we de stand vast op: op Groepen staat de kaart er dan meteen', () => metServer(start => start - 3600e3, async ({ roep, tik }) => {
  S.tab = 'zoek'; render(false); await tik(300); assert.equal(roep.length, 0, 'wie niet naar Vrienden gaat, vraagt niets');
  S.tab = 'sociaal'; S.soc = 'act'; render(false); render(false); await tik(300); assert.equal(roep.length, 1); await tik(120e3, 5000); render(false); await tik(300); assert.equal(roep.length, 1, 'bijhouden doen we pas als je kijkt');
  S.soc = 'groepen'; assert.match(quizKaart(), /Filmquiz: horror.*Je doet mee/s, 'de eerste keer tekenen al goed');
}));
test('een lege kaart houdt de plek vast terwijl we ophalen, maar niet als er de vorige keer geen quiz was: dan kwam hij en ging hij weer', () => metServer(start => start - 3600e3, async ({ tik, server }) => {
  S.tab = 'sociaal'; S.soc = 'groepen'; const leeg = /<b>Filmquiz<span/, opnieuw = async () => { E.vergeet(); const eerst = quizKaart(); await tik(300); return [eerst, quizKaart()] };
  const [a, b] = await opnieuw(); assert.match(a, leeg, 'de eerste keer weten we nog niets'); assert.match(b, /Filmquiz: horror/);
  server.anders = { aan: false, quiz: null }; const [c, d] = await opnieuw(); assert.match(c, leeg); assert.equal(d, '');
  const [e, f] = await opnieuw(); assert.deepEqual([e, f], ['', '']);
  server.anders = {}; const [g, h] = await opnieuw(); assert.equal(g, ''); assert.match(h, /Filmquiz: horror/); assert.match((await opnieuw())[0], leeg, 'en vanaf dan weer wel');
}));
test('nog geen profiel: de kaart staat boven \'Eerst een profiel\', en wordt bijgehouden', () => metServer(start => start - 4735 * 60e3, async ({ roep, tik, server }) => {   // zondag, vijf minuten nadat de groep openging
  server.profiel = null; await laadProfiel(); S.tab = 'sociaal'; S.soc = 'act'; const vak = document.querySelector('#v-sociaal'), tab = () => { viewVrienden(vak); return vak.innerHTML };
  assert.equal(waar(), 'lijst', 'er zijn dan nog geen delen'); tab(); await tik(300); assert.match(tab(), /Filmquiz: horror.*data-act="profielMaken"/s); const n = roep.length; await tik(70e3, 1000); assert.ok(roep.length > n);
  dispatch('quiz', {}, {}); await tik(50); assert.deepEqual([S.soc, topS()?.k], ['groepen', 'quiz'], 'kies je daar een naam, dan sta je straks bij Groepen, met de kaart'); closeSheet(); S.soc = 'act';
  server.profiel = { gebruikersnaam: 'jij', weergavenaam: 'Jij' }; await laadProfiel(); assert.equal(waar(), null, 'met een profiel begin je bij Activiteiten, en daar staat hij niet');
  dispatch('quiz', {}, {}); await tik(50); assert.deepEqual([S.soc, topS()?.k], ['act', 'quiz'], 'vanaf een melding: Vrienden blijft waar je was');
}));
test('op de laatste tel tekent de pagina meteen, maar ophalen doet elk toestel op zijn eigen moment', () => metServer(start => start + 225_000 - 5000, async ({ roep, tik }) => {
  const EIND = 225_000, html = () => document.querySelector('#panel').innerHTML; show({ k: 'quiz' }); await tik(1000); roep.length = 0; assert.match(html(), /De quiz is bezig/);
  await tik(4100); assert.match(html(), /De quiz is voorbij.*Je punten komen zo\./s); assert.deepEqual(roep, [], 'anders kwam iedereen op dezelfde tel');
  await tik(2600); assert.equal(roep.length, 1); assert.ok(Math.abs(roep[0] - EIND - 2500) <= 100, 'opgehaald op ' + (roep[0] - EIND) + ' ms'); assert.match(html(), /1\.486/);
}));

test("herinneringen: op de website geen blok in Instellingen, en de knop voor je agenda geeft een bestand", async () => {
  const { herinnerBlok } = await import('../src/features/quiz/herinner-screen.js'), { afspraakVan } = await import('../src/features/quiz/agenda.js'), { beeldVan } = await import('../src/features/quiz/logic.js');
  assert.equal(herinnerBlok(), '');
  const beeld = () => beeldVan(D.stand(), D.nu()); assert.equal(afspraakVan(beeld()).begin, D.stand().volgende[0].openOp);
  await D.doeMee(D.stand().quiz.id, true); assert.equal(afspraakVan(beeld()).begin, D.stand().quiz.startOp);
});
