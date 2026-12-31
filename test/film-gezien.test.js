// Op de pagina van een film kies je al sterren of een datum, en dan tik je in het menu op 'Gezien' in plaats van op Opslaan. Die keuze hoort bij de kijkbeurt die dan in je
// dagboek komt. Eerst keek 'Gezien' alleen of er een review stond, en waren je sterren en datum weg zonder dat de app iets zei (keuring 29 december 2026, nummer 42).
import { show, closeSheet, topS, rust, denk } from './hulp/groepscherm.js';
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
document.hasFocus = () => true; document.querySelector('#panel .fmenu').querySelector = s => document.querySelector('.fmenu ' + s);   // de vakken in het menu, die een tik los bijwerkt
const { store } = await import('../src/core/store/index.js'), { today } = await import('../src/core/format.js'), { dispatch } = await import('../src/core/actions.js');
await import('../src/features/film/index.js'); const { filmState, openInvoer } = await import('../src/features/film/logic.js');

const film = (id, o = {}) => store.films.put({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: null, watch: false, logs: [], ...o });
const nu = id => store.films.get('m' + id), logs = id => nu(id).logs.map(l => [l.d, l.r, l.rev]), 
  wacht = async klaar => { for (let i = 0; i < 200 && !klaar(); i++) await new Promise(r => setTimeout(r, 5)) };   // op een drukke computer duurt bewaren soms langer
/** De pagina van film id met een open invoer waar dit in staat; dan de ronde knop, en in het menu op act. → de pagina en het menu */
async function menu(id, invoer, act = 'gezien') {
  const pagina = filmState(id); show({ k: 'film', cur: pagina }); openInvoer(pagina); Object.assign(pagina, invoer); await rust();
  denk(); dispatch('filmMenu'); await rust(); const c = topS().cur; assert.ok(c.menu, 'het menu ging niet open'); denk(); dispatch(act); await wacht(() => c.log && !pagina.invoer); await rust(); return { pagina, c };
}
before(() => store.init()); beforeEach(async () => { closeSheet(); await store.wisAlles() });

test('sterren en een datum gekozen: die staan in je dagboek, en de invoer op de pagina is dicht (anders kwam er nog een bij)', async () => {
  await film(31, { watch: true, watchAt: 5 }); const { pagina, c } = await menu(31, { rt: 90, date: '2026-01-05' });
  assert.deepEqual([logs(31), nu(31).rating, nu(31).watch], [[['2026-01-05', 90, '']], 90, false]); assert.deepEqual([pagina.invoer, c.rt, c.log.d], [null, 90, '2026-01-05']);
});
test('alleen wat je zelf koos: de sterren die er vanzelf stonden niet, en een leeggemaakte of onmogelijke datum wordt vandaag', async () => {
  await film(32); await menu(32, { date: '2026-01-05' }); assert.deepEqual(logs(32), [['2026-01-05', null, '']]); closeSheet();
  await film(33); await menu(33, { rt: 40, date: '' }); assert.deepEqual(logs(33), [[today(), 40, '']]); closeSheet();
  await film(36); await menu(36, { rt: 40, date: '2999-01-01' }); assert.deepEqual(logs(36), [[today(), 40, '']]); closeSheet();
  await film(37); await menu(37, {}); assert.deepEqual(logs(37), [[today(), null, '']], 'niets gekozen: zoals altijd');
});
test('nog een keer gezien: ook dan je nieuwe sterren, en je oude kijkbeurt blijft zoals hij was', async () => {
  await film(34, { rating: 60, logs: [{ d: '2026-01-01', r: 60, rev: '', at: 1 }] }); await menu(34, { rt: 80 }, 'weer'); assert.deepEqual(logs(34), [['2026-01-01', 60, ''], [today(), 80, '']]);
});
test('typte je al aan een review, dan blijft alles op de pagina staan, met je sterren', async () => {
  await film(35); const { pagina } = await menu(35, { rt: 90, rev: 'Half getypt' }); assert.deepEqual([logs(35), pagina.invoer, pagina.rt, pagina.rev], [[[today(), null, '']], 'nieuw', 90, 'Half getypt']);
});
