// Typen op het filmscherm (features/film/actions.js en concept.js): wat je typt staat hooguit even later op het toestel, ook als je doortypt, en ook als de
// app of de pagina weggaat voordat het bij je films stond.
import { mem } from './hulp/browser.js';
import { test, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(globalThis, { screen: { width: 390, height: 844 }, window: globalThis, addEventListener() {}, innerWidth: 390, innerHeight: 844 });
const luister = {}; document.addEventListener = (soort, fn) => { (luister[soort] ||= []).push(fn) };
const sein = (soort, target) => (luister[soort] || []).forEach(fn => fn({ type: soort, target: { closest: () => null, matches: () => false, ...target } }));
document.querySelector('#sheet').hidden = true;
const { store } = await import('../src/core/store/index.js'); await import('../src/features/film/index.js');
const { openFilm } = await import('../src/features/film/actions.js'), { cur, openInvoer, sluitInvoer } = await import('../src/features/film/logic.js'), { noteerAanpassing } = await import('../src/features/film/concept.js');
const echt = globalThis.setTimeout, even = ms => new Promise(r => echt(r, ms)), concept = () => JSON.parse(mem.get('kb-concept') || '[]').map(x => x[1]);
const K1 = '00000000-0000-4000-8000-000000000001', K2 = '00000000-0000-4000-8000-000000000002', beurt = o => ({ id: K1, d: '2026-01-01', r: 60, rev: 'eerste', at: 1, ...o }), film = (id, ...logs) => store.films.put({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: 60, watch: false, logs });
const typ = (rev, id = 'rev') => sein('input', { id, value: rev }), op = id => store.films.get('m' + id).logs[0];
/** Wachten tot het zover is, hooguit 2 seconden: op een drukke computer duurt bewaren soms langer. */
const tot = async klaar => { for (let i = 0; i < 200 && !klaar(); i++) await even(10) };
/** Zolang de klok stilstaat: ms verder, en wat dan bewaard wordt ook echt laten aankomen. */
const verder = async ms => { mock.timers.tick(ms); await even(15) };
const zicht = async stand => { document.visibilityState = stand; sein('visibilitychange'); await even(15) };

before(async () => { await store.init(); mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() }) });   // één klok voor alle tests: na een reset beginnen de nummers opnieuw
beforeEach(() => store.wisAlles());

test('een nieuwe kijkbeurt: een seconde na de eerste toets staat hij op het toestel, ook als je doortypt; na Annuleren niet meer', async () => {
  await film(7, beurt()); openFilm(7); openInvoer(cur());
  typ('E'); await verder(500); typ('Een'); await verder(450); assert.equal(concept().length, 0); typ('Een zin'); await verder(50);
  assert.deepEqual(concept().map(x => x.rev), ['Een zin'], 'zonder pauze, en zonder de app te verlaten');
  typ('Een zin die niet blijft'); sluitInvoer(cur()); await verder(5000); assert.equal(mem.has('kb-concept'), false, 'de klok liep nog');
});

test('een review aanpassen en aan één stuk doortypen: elke paar tellen bewaard, niet pas als je stopt', async () => {
  await film(8, beurt()); openFilm(8); openInvoer(cur(), cur().d.logs[0]);
  for (let i = 1; i <= 5; i++) { typ('woord '.repeat(i)); await verder(500) } assert.equal(op(8).rev, 'eerste');
  typ('woord '.repeat(6)); await verder(500); assert.equal(op(8).rev, 'woord '.repeat(6).trim(), 'na 3 seconden');
  typ('klaar'); await verder(1000); assert.equal(op(8).rev, 'klaar', 'en gewoon een seconde na je laatste toets'); assert.equal(concept().length, 0);
});

test('de app gaat weg terwijl je een kijkbeurt aanpast: meteen bewaard, en er blijft niets achter', async () => {
  await film(9, beurt()); openFilm(9); openInvoer(cur(), cur().d.logs[0]); typ('net getypt'); document.visibilityState = 'hidden'; sein('visibilitychange');
  assert.deepEqual(concept().map(x => x.rev), ['net getypt'], 'meteen, in één keer: een browser die ververst wacht nergens op');
  for (let i = 0; i < 200 && mem.has('kb-concept'); i++) await even(5);   // op een drukke computer duurt bewaren weleens langer dan 15 ms
  assert.equal(op(9).rev, 'net getypt'); assert.equal(mem.has('kb-concept'), false); await zicht('visible');
});

test('de pagina was weg voordat de aanpassing bij je films stond: bij het openen gebeurt dat alsnog, voor wat jij veranderde', async () => {
  await film(10, beurt(), beurt({ id: K2, d: '2026-02-02', at: 2 })); const d = store.films.get('m10');
  noteerAanpassing(d, { ...d.logs[0] }, { r: 60, rev: 'verbeterd', d: '2026-01-01' });
  await film(10, beurt({ r: 80 }), beurt({ id: K2, d: '2026-02-02', at: 2 }));   // intussen een ander cijfer, op je telefoon
  mem.set('kb-concept', mem.get('kb-concept').replace(/]$/, `,["iemand:10#${K2}",{"key":"m10","id":"${K2}","rev":"x","was":{"rev":"eerste"},"nu":{"rev":"van een ander account"}}]]`));
  await store.init(); await tot(() => concept().length === 1); const nu = store.films.get('m10').logs; assert.deepEqual([nu[0].rev, nu[0].r, nu[1].rev], ['verbeterd', 80, 'eerste']);
  assert.deepEqual(concept().map(x => x.rev), ['x'], 'die van het andere account wacht op dat account');
  // de kijkbeurt is intussen weggehaald: dan komt hij niet terug
  noteerAanpassing(d, d.logs[0], { rev: 'te laat' }); await film(10, beurt({ id: K2, d: '2026-02-02', at: 2 })); assert.equal(concept().length, 2); await store.init(); await tot(() => concept().length === 1);
  assert.deepEqual(store.films.get('m10').logs.map(l => l.id), [K2]); assert.equal(concept().length, 1);
});

test('pijltjes op de sterren: een halve ster erbij of eraf, maar met Alt, Ctrl of Cmd zijn ze van de browser', async () => {
  await film(13, beurt()); openFilm(13); openInvoer(cur(), cur().d.logs[0]); let tegen = 0;
  const toets = (key, extra) => luister.keydown.forEach(fn => fn({ type: 'keydown', key, target: { id: 'srow', matches: () => false, closest: () => null }, preventDefault() { tegen++ }, ...extra }));
  for (const k of ['altKey', 'ctrlKey', 'metaKey']) toets('ArrowLeft', { [k]: true }); assert.deepEqual([cur().rt, tegen], [60, 0]);
  toets('ArrowLeft'); assert.deepEqual([cur().rt, tegen], [50, 1]); toets('ArrowUp'); assert.equal(cur().rt, 60);
});

test('de datum leegmaken: weer die van toen je begon, ook Datum onbekend, en het veld laat dat zien', async () => {
  await film(11, beurt()); openFilm(11); openInvoer(cur(), cur().d.logs[0]); typ('2026-03-03', 'dt'); await verder(400); assert.equal(op(11).d, '2026-03-03');
  typ('', 'dt'); await verder(400); assert.equal(op(11).d, '2026-01-01'); const veld = { id: 'dt', value: '' }; luister.focusout.forEach(fn => fn({ target: veld })); assert.equal(veld.value, '2026-01-01');
  // iOS vult bij het openen van de kiezer zelf vandaag in; met Herstel is het weer onbekend
  await film(12, beurt({ d: '' })); openFilm(12); openInvoer(cur(), cur().d.logs[0]); typ('2026-03-03', 'dt'); await verder(400); typ('', 'dt'); await verder(400); assert.equal(op(12).d, '');
  const leeg = { id: 'dt', value: '' }; luister.focusout.forEach(fn => fn({ target: leeg })); assert.equal(leeg.value, '');
});
