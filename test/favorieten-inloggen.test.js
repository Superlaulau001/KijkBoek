// Vier favorieten zonder account, en vier andere in het account waarmee je inlogt: dan blijven er vier over, en dat zegt de app ook (bij nummer 84 van de keuring van
// 29 december 2026). Eerst gebeurde dat pas als er later iets van een ander toestel kwam, en noemde de melding hooguit één film, soms zonder titel.
import { mem } from './hulp/browser.js';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nepServer } from './hulp/nepserver.js';
import { addTexts } from '../src/core/i18n/index.js';

const { store } = await import('../src/core/store/index.js'), { favs } = await import('../src/core/films.js'), { favTeVeel } = await import('../src/features/film/logic.js');
addTexts('nl', JSON.parse(readFileSync(new URL('../src/features/film/nl.json', import.meta.url), 'utf8')), 'film');
const gezegd = []; store.subscribe(e => { const tekst = favTeVeel(e); if (tekst) gezegd.push(tekst) });   // zoals features/film/index.js
let stop = () => {}; after(() => stop());
const daar = (server, id, fav, o) => server.stuur('films', [{ id: crypto.randomUUID(), key: 'm' + id, film_id: id, custom: false, rating: null, watch: false, upd: fav, fav, extra: {}, deleted_at: null, ...o }]);

test('vier hier en vier in je account: na het inloggen zijn het er meteen vier, de eerste die je koos', async () => {
  const server = nepServer({ user_id: 'acc-1', start: Date.now(), loopt: true }); for (const id of [1, 2, 3, 4]) await daar(server, id, 1000 + id);
  await store.init(); for (const id of [11, 12, 13, 14]) await store.films.put({ key: 'm' + id, id, t: 'F' + id, custom: false, rating: null, watch: false, logs: [], fav: 2000 + id });
  mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' })); assert.equal((await store.zetOverNaar('acc-1', server)).fout, undefined);
  stop = store.koppelSync(server); await store.syncNu(); await store.syncNu();
  assert.deepEqual(favs().map(d => d.id), [1, 2, 3, 4]); assert.deepEqual([...server.tabellen.films.values()].filter(r => r.fav && !r.deleted_at).map(r => r.film_id).sort(), [1, 2, 3, 4]);
  assert.deepEqual(gezegd.splice(0), ['Je had op twee toestellen samen meer dan 4 favorieten. De eerste 4 staan er nog.']);

  await daar(server, 5, Date.now() + 5000); await store.syncNu();   // op je laptop koos je een film die dit toestel nog niet kent: dan weten we de titel nog niet
  assert.deepEqual(gezegd.splice(0), ['Je had op twee toestellen samen meer dan 4 favorieten. De eerste 4 staan er nog.']);
  await daar(server, 6, Date.now() + 5000, { custom: true, t: 'Vakantiefilm' }); await store.syncNu();
  assert.deepEqual(gezegd, ['Je had op twee toestellen samen meer dan 4 favorieten. Vakantiefilm is er geen meer.']); assert.deepEqual(favs().map(d => d.id), [1, 2, 3, 4]);
});
