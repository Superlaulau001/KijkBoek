// Een backup terugzetten op een toestel dat nog niet weet dat je elders net 'Alles wissen' deed (features/dev). De films uit de backup zijn van vóór dat wissen.
// Zonder eerst te synchroniseren gingen ze bij de volgende ronde weer weg.
import { mem } from './hulp/browser.js';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

const { store } = await import('../src/core/store/index.js'), { importBackup } = await import('../src/features/dev/logic.js');
let stop = () => {}; after(() => stop());
const film = (id, dag) => ({ key: 'm' + id, id, t: 'Film ' + id, rating: 70, watch: false, upd: Date.parse(dag), logs: [{ d: dag, r: 70, rev: 'mooi', at: Date.parse(dag) }] });

test('de backup blijft staan, hier en op de server; wat gewist was blijft weg', async () => {
  mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' })); const server = nepServer({ user_id: 'acc-1', start: Date.now(), loopt: true });
  await store.init(); await store.wisselNaar('acc-1'); stop = store.koppelSync(server); await store.films.put(film(1, '2025-03-01')); await store.syncNu();
  await server.wisAlles(); assert.deepEqual(await importBackup(JSON.stringify({ account: 'acc-1', films: [film(10, '2025-05-05'), film(11, '2025-06-06')] })), { ok: true, added: 2, updated: 0, lijsten: 0 });
  await store.syncNu(); await store.syncNu();
  assert.deepEqual([store.films.all().map(d => d.key).sort(), [...server.tabellen.films.values()].map(r => r.key).sort()], [['m10', 'm11'], ['m10', 'm11']]);
});
