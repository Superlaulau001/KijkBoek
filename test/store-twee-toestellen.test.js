// Twee toestellen veranderen tegelijk iets aan dezelfde film: je logt hem op je telefoon, en haalt hem op je laptop, die dat nog niet weet, van je kijklijst.
// Dan is de film daar leeg en gaat hij weg. De kijkbeurt van je telefoon mag daar niet mee verdwijnen (core/store/records.js, levendDoc). De telefoon schrijft
// hier rechtstreeks op de nep-server; dit toestel is de echte opslag met de echte sync.
import './hulp/browser.js';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

const { store } = await import('../src/core/store/index.js');
console.warn = () => {};   // 'Sync mislukt: netwerk' hoort bij de laatste proef
const server = nepServer({ user_id: 'acc-1' }), uuid = () => crypto.randomUUID(), T = '2026-12-20T10:00:00.000Z';
const opServer = (tabel, pred) => [...server.tabellen[tabel].values()].filter(pred), filmOp = key => opServer('films', r => r.key === key)[0], logsOp = key => opServer('kijkbeurten', r => r.film_key === key && !r.deleted_at);
/** Op de telefoon: de film gelogd, dus van de kijklijst af. */
async function telefoonLogt(id, rev, r = 80) {
  const f = filmOp('m' + id);
  await server.stuur('films', [{ ...(f || { id: uuid(), key: 'm' + id, film_id: id, custom: false, created_at: T, extra: {} }), watch: false, watch_at: null, rating: r, deleted_at: null }]);
  await server.stuur('kijkbeurten', [{ id: uuid(), film_key: 'm' + id, d: '2026-12-22', r, rev, at: 5, openbaar: false, extra: {}, created_at: T, deleted_at: null }]);
}
const zetOpKijklijst = id => store.films.put({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: null, watch: true, watchAt: 7, logs: [] }, { leegWeg: true });
/** Zoals de knop op het filmscherm: een eigen kopie, en die bewaren. */
const vanKijklijst = async id => { const d = store.films.kopie(store.films.get('m' + id)); d.watch = false; delete d.watchAt; await store.films.put(d, { leegWeg: true }) };
const ronde = async (n = 1) => { while (n--) { await store.syncNu(); await new Promise(r => setTimeout(r, 5)) } };
/** Opnieuw van het toestel lezen geeft hetzelfde als wat er in beeld is. */
const foto = () => JSON.stringify(store.films.all().map(d => [d.key, d.watch, d.fav ?? null, d.rating ?? null, d.logs]).sort());
async function klopt() { const voor = foto(); await store.wisselNaar('acc-1'); assert.equal(foto(), voor, 'geheugen = toestel') }

let stop;
before(async () => { await store.init(); await store.wisselNaar('acc-1'); stop = store.koppelSync(server); await ronde() });
after(() => stop && stop());

test('van de kijklijst gehaald terwijl je hem net op je telefoon logde: de kijkbeurt blijft in beeld, en de film komt ook op de server terug', async () => {
  await zetOpKijklijst(1); await store.films.put({ ...store.films.kopie(store.films.get('m1')), fav: 9 }); await ronde(); await telefoonLogt(1, 'Prachtig, twee uur aan geschreven');
  { const d = store.films.kopie(store.films.get('m1')); d.watch = false; delete d.fav; delete d.watchAt; await store.films.put(d, { leegWeg: true }) }
  assert.equal(store.films.has('m1'), false, 'dit toestel wist nog van niets');
  await ronde(); assert.ok(filmOp('m1').deleted_at, 'de laatste wint: op de server is de film nu weg');
  const d = store.films.get('m1'); assert.ok(d, 'maar er is een kijkbeurt, dus staat hij er'); assert.deepEqual([d.watch, d.fav, d.rating, d.logs.map(l => l.rev)], [false, undefined, 80, ['Prachtig, twee uur aan geschreven']]);
  await klopt(); await ronde(3);
  assert.deepEqual([filmOp('m1').deleted_at, filmOp('m1').watch, filmOp('m1').rating, logsOp('m1').length], [null, false, 80, 1], 'ook op de server weer gewoon een film: anders ziet een nieuw toestel hem niet');
  assert.equal(store.status().nietVerstuurd, 0); await klopt();
});

test('hem daarna weghalen haalt alles weg, en hij komt niet terug', async () => {
  await store.films.remove('m1'); assert.equal(store.films.has('m1'), false); await ronde(4);
  assert.equal(store.films.has('m1'), false); assert.ok(filmOp('m1').deleted_at); assert.equal(logsOp('m1').length, 0); await klopt();
});

test('weghalen vóór het herstel: ook de kijkbeurt van de telefoon gaat weg', async () => {
  await zetOpKijklijst(2); await ronde(); await telefoonLogt(2, 'van de telefoon'); await vanKijklijst(2); await ronde(); assert.ok(store.films.has('m2'));
  await store.films.remove('m2'); assert.equal(store.films.has('m2'), false); await ronde(4); assert.equal(store.films.has('m2'), false); assert.equal(logsOp('m2').length, 0); await klopt();
});

test('de film hier opnieuw toevoegen wist de kijkbeurt van je telefoon niet, ook niet op een toestel dat de film nog niet kende', async () => {
  await zetOpKijklijst(3); await ronde(); await telefoonLogt(3, 'van de telefoon'); await vanKijklijst(3);
  await zetOpKijklijst(3);   // nog voor de sync
  await ronde(2); assert.deepEqual([store.films.get('m3').watch, store.films.get('m3').logs.map(l => l.rev)], [true, ['van de telefoon']]); await klopt();
  // een film die hier nooit stond, met een kijkbeurt van een weggehaalde film
  await server.stuur('films', [{ id: uuid(), key: 'm4', film_id: 4, custom: false, rating: null, watch: false, extra: {}, created_at: T, deleted_at: T }]);
  await server.stuur('kijkbeurten', [{ id: uuid(), film_key: 'm4', d: '2026-12-01', r: 60, rev: 'ooit', at: 3, openbaar: false, extra: {}, created_at: T, deleted_at: null }]);
  await ronde(); assert.equal(store.films.has('m4'), false);
  const d = { key: 'm4', id: 4, t: 'Film 4', custom: false, rating: 90, watch: false, logs: [{ d: '2026-12-21', r: 90, rev: 'nieuw', at: 8 }] }; await store.films.put(d, { leegWeg: true });
  assert.deepEqual(store.films.get('m4').logs.map(l => l.rev), ['ooit', 'nieuw']); assert.equal(store.films.get('m4').rating, 90); await ronde(); assert.equal(logsOp('m4').length, 2); await klopt();
});

test('valt de verbinding weg tussen de kijkbeurten en de film, dan denkt je andere toestel niet dat er een kijkbeurt bij kwam', async () => {
  await store.films.put({ key: 'm5', id: 5, t: 'Film 5', custom: false, rating: 70, watch: false, logs: [{ d: '2026-12-02', r: 70, rev: '', at: 4 }] }); await ronde();
  const volgorde = []; await store.films.remove('m5'); server.voorStuur(tabel => { volgorde.push(tabel); if (volgorde.length > 1) throw new Error('netwerk') });
  await ronde(); server.voorStuur(null); assert.deepEqual(volgorde, ['kijkbeurten', 'films'], 'eerst de kijkbeurt, dan de film');
  assert.deepEqual([filmOp('m5').deleted_at, logsOp('m5').length], [null, 0]); await ronde(); assert.ok(filmOp('m5').deleted_at); await klopt();
});

const gelogd = (id, rev, o = {}) => ({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: 80, watch: false, logs: [{ d: '2026-12-02', r: 80, rev, at: id }], ...o });
/** Op de laptop weggehaald: alleen de kijkbeurten, of ook de film. */
const laptopHaaltWeg = async (id, { film = true, op = T } = {}) => {
  await server.stuur('kijkbeurten', logsOp('m' + id).map(l => ({ ...l, deleted_at: op }))); if (film) await server.stuur('films', [{ ...filmOp('m' + id), deleted_at: op }]);
};
const hartje = async (id, fav) => { const d = store.films.kopie(store.films.get('m' + id)); if (fav) d.fav = fav; else delete d.fav; await store.films.put(d, { leegWeg: true }) };

test('op je laptop weggehaald, en hier tik je nog op het hartje: geen cijfer zonder kijkbeurt, en gaat het hartje uit, dan is hij weg', async () => {
  await store.films.put(gelogd(6, 'mooi')); await ronde(); await laptopHaaltWeg(6); await hartje(6, 5); await ronde();
  const beeld = () => { const d = store.films.get('m6'); return [d.rating, d.logs.length, d.fav] };
  assert.deepEqual(beeld(), [null, 0, 5]); await klopt(); await ronde(3); assert.deepEqual([filmOp('m6').rating, filmOp('m6').deleted_at], [null, null], 'ook op de server'); assert.deepEqual(beeld(), [null, 0, 5]);
  await hartje(6); assert.equal(store.films.has('m6'), false); await ronde(3); assert.ok(filmOp('m6').deleted_at); assert.equal(store.films.has('m6'), false); await klopt();
});

test('al zijn kijkbeurten zijn weg en er staat verder niets in: niet in beeld, en de film gaat ook op de server weg', async () => {
  await store.films.put(gelogd(7, 'weg')); await store.films.put(gelogd(8, 'weg', { watch: true, watchAt: 3 })); await ronde();
  await laptopHaaltWeg(7, { film: false }); await laptopHaaltWeg(8, { film: false }); await ronde();
  assert.equal(store.films.has('m7'), false); assert.deepEqual([store.films.get('m8').rating, store.films.get('m8').watch], [null, true], 'op je kijklijst blijft hij staan'); await klopt();
  await telefoonLogt(14, 'van de telefoon'); await ronde(); assert.ok(store.films.has('m14')); await laptopHaaltWeg(14, { film: false }); await ronde(); assert.equal(store.films.has('m14'), false);
  await ronde(3); assert.ok(filmOp('m7').deleted_at); assert.ok(filmOp('m14').deleted_at, 'ook een film die dit toestel nooit zelf verstuurde'); assert.deepEqual([filmOp('m8').rating, filmOp('m8').watch, filmOp('m8').deleted_at], [null, true, null]); assert.equal(store.status().nietVerstuurd, 0);
});

test('een cijfer zonder dat er ooit een kijkbeurt was (oude gegevens) blijft gewoon staan', async () => {
  await store.films.put(gelogd(9, '', { rating: 70, logs: [] })); await ronde(4); assert.deepEqual([store.films.get('m9').rating, filmOp('m9').rating, filmOp('m9').deleted_at], [70, 70, null]); await klopt();
});

test('hier gelogd, en op je iPad al een maand geleden weggehaald (dat komt nu pas binnen): je kijkbeurt blijft in beeld, en de film komt terug', async () => {
  await store.films.put(gelogd(10, 'twee uur aan geschreven')); await ronde();
  await server.stuur('films', [{ ...filmOp('m10'), rating: null, deleted_at: new Date(Date.now() - 35 * 864e5).toISOString() }]);
  await ronde(); assert.equal(store.films.get('m10')?.logs[0].rev, 'twee uur aan geschreven'); await klopt();
  await ronde(3); assert.deepEqual([filmOp('m10').deleted_at, filmOp('m10').rating], [null, 80]); assert.equal(store.films.get('m10').logs.length, 1); await klopt();
});

test('een film weghalen terwijl er net iets anders wordt verstuurd: hij gaat samen met zijn kijkbeurt, nooit alleen', async () => {
  await store.films.put(gelogd(11, 'eerste')); await ronde(); await store.films.put(gelogd(12, 'onderweg'));
  const weg = []; let een = true;
  server.voorStuur(async (tabel, rijen) => { rijen.filter(r => r.deleted_at).forEach(r => weg.push(tabel + ' ' + (r.key || r.film_key))); if (tabel === 'kijkbeurten' && een) { een = false; await store.films.remove('m11') } });
  await ronde(); assert.deepEqual([een, weg, filmOp('m11').deleted_at], [false, [], null], 'de film wacht: anders dacht je andere toestel dat er een kijkbeurt bij kwam');
  await ronde(); server.voorStuur(null); assert.deepEqual(weg, ['kijkbeurten m11', 'films m11']); assert.equal(store.films.has('m11'), false); await klopt();
});

test('een kijkbeurt die de server niet wil hebben, houdt zijn film niet tegen', async () => {
  server.weiger((tabel, r) => (tabel === 'kijkbeurten' && r.film_key === 'm13' ? '23514' : null)); await store.films.put(gelogd(13, 'geweigerd')); await ronde();
  assert.equal(filmOp('m13').deleted_at, null); await store.films.remove('m13'); await ronde(); assert.ok(filmOp('m13').deleted_at); server.weiger(null);
});
