// Het filmscherm terwijl dezelfde film ergens anders verandert (ander tabblad, of je telefoon via de sync): features/film/logic.js, haalBij.
// Het scherm krijgt de nieuwe stand, wat je net invulde blijft staan, en bij het bewaren gaat alleen dat mee.
import { tabblad, tot } from './hulp/tabblad.js';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

globalThis.document = { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], documentElement: { lang: 'nl', dataset: {}, style: {} } };
let a, b, L, id = 0;   // a = het tabblad met het filmscherm (L = zijn logica), b = het andere
const log = (d, r, o = {}) => ({ d, r, rev: '', at: Date.now() + (++id), ...o });
before(async () => { a = await tabblad(); b = await tabblad(); L = await a.module('features/film/logic.js') });

/** Een film met deze kijkbeurten, en zijn filmscherm in A. pas = de kijkbeurt (op datum) die je aan het aanpassen bent. */
async function scherm(logs, pas) {
  const x = ++id, key = 'm' + x;
  await a.store.films.put({ key, id: x, t: 'Film', custom: false, rating: logs.at(-1).r, watch: false, logs }); await tot(() => b.store.films.has(key));
  const c = L.filmState(x); if (pas) L.openInvoer(c, c.d.logs.find(l => l.d === pas));
  assert.equal(L.eldersVeranderd(c), false, 'net geopend: niets veranderd'); return c;
}
/** In B iets aan deze film veranderen, en wachten tot A dat weet. */
async function inB(c, doe) {
  const d = b.store.films.kopie(b.store.films.get(c.d.key)); doe(d, dag => d.logs.find(l => l.d === dag)); await b.store.films.put(d, { leegWeg: true });
  await tot(() => L.eldersVeranderd(c), 'A weet het'); L.haalBij(c); assert.equal(L.eldersVeranderd(c), false, 'daarna is het scherm bij');
}
const opToestel = async c => (await tabblad()).store.films.get(c.d.key);

test('niets aan het invullen: het scherm toont de nieuwe stand', async () => {
  const c = await scherm([log('2026-01-01', 40)]); c.open = 0; c.confirm = 'log0';
  await inB(c, (d, l) => { l('2026-01-01').r = 90; d.fav = 5; d.logs.unshift(log('2026-02-02', 60, { at: 1 })) });
  assert.deepEqual([c.d.fav, c.d.rating, c.d.logs.length, c.invoer], [5, 60, 2, null]);
  assert.deepEqual([c.open, c.confirm], [null, null], '"nogmaals" wees een plek in de rij aan: niet de verkeerde kijkbeurt verwijderen');
});

test('je typt een review, daar verandert het cijfer: allebei blijven, op het scherm en op het toestel', async () => {
  const c = await scherm([log('2026-01-01', 40)], '2026-01-01'); c.rev = 'Prachtig, maar';
  await inB(c, (d, l) => { l('2026-01-01').r = 90 });
  assert.deepEqual([c.rt, c.rev, c.date], [90, 'Prachtig, maar', '2026-01-01']); assert.ok(L.automatisch(c), 'hij bewaart nog steeds zichzelf');
  c.rev += ' lang'; await L.bewaar(c);
  const d = await opToestel(c); assert.deepEqual([d.logs[0].r, d.logs[0].rev, d.logs.length], [90, 'Prachtig, maar lang', 1]);
});

test('je veranderde het cijfer (nog niet bewaard), daar ook: het jouwe telt, de rest komt van daar', async () => {
  const c = await scherm([log('2026-01-01', 40)], '2026-01-01'); c.rt = 20;
  await inB(c, (d, l) => { Object.assign(l('2026-01-01'), { r: 90, rev: 'Van daar' }) });
  assert.deepEqual([c.rt, c.rev], [20, 'Van daar']); await L.bewaar(c);
  const [l] = (await opToestel(c)).logs; assert.deepEqual([l.r, l.rev], [20, 'Van daar']);
});

test('daar alleen voor jezelf gemaakt: verder typen maakt hem niet weer openbaar', async () => {
  const c = await scherm([log('2026-01-01', 40, { rev: 'Mooi', openbaar: true })], '2026-01-01'); assert.equal(c.openbaar, true); c.rev = 'Mooier';
  await inB(c, (d, l) => { l('2026-01-01').openbaar = false }); assert.equal(c.openbaar, false);
});

test('de kijkbeurt is daar weggehaald: niets ingevuld = invoer dicht, wel iets ingevuld = hij komt terug', async () => {
  const twee = () => [log('2026-01-01', 40), log('2026-02-02', 60)], weg = d => { d.logs = d.logs.filter(l => l.d !== '2026-01-01') };
  const c = await scherm(twee(), '2026-01-01'); await inB(c, weg);
  assert.deepEqual([c.invoer, c.log, c.d.logs.length], [null, null, 1]);
  const e = await scherm(twee(), '2026-01-01'); e.rev = 'Toch bewaren'; await b.store.films.put(b.store.films.kopie(b.store.films.get(e.d.key)));
  const d = b.store.films.kopie(b.store.films.get(e.d.key)); weg(d); await b.store.films.put(d); await tot(() => L.eldersVeranderd(e)); L.haalBij(e);
  assert.ok(L.automatisch(e)); await L.bewaar(e);
  assert.deepEqual((await opToestel(e)).logs.map(l => [l.d, l.rev]).sort(), [['2026-01-01', 'Toch bewaren'], ['2026-02-02', '']]);
});

test('de film is daar helemaal weggehaald: het scherm is leeg, en je kunt hem gewoon weer toevoegen', async () => {
  const c = await scherm([log('2026-01-01', 40)]); await inB(c, d => { d.logs = []; d.rating = null });
  assert.deepEqual([c.d.logs.length, c.d.rating, c.d.watch], [0, null, false]);
  assert.equal(await L.toggleWatch(c.d), true); const d = await opToestel(c); assert.deepEqual([d.watch, d.logs.length], [true, 0]);
});

test('een nieuwe kijkbeurt aan het invullen: die blijft staan zoals hij is', async () => {
  const c = await scherm([log('2026-01-01', 40)]); L.openInvoer(c); Object.assign(c, { rt: 100, rev: 'Weer gezien' });
  await inB(c, (d, l) => { l('2026-01-01').r = 90 }); assert.deepEqual([c.invoer, c.rt, c.rev, c.d.rating], ['nieuw', 100, 'Weer gezien', 90]);
  await L.bewaar(c); assert.deepEqual((await opToestel(c)).logs.map(l => l.r).sort(), [100, 90]);
});

test('alleen wat de server er zelf van maakt (openbaar: false, lege tekst) is geen wijziging: niets opnieuw tekenen', async () => {
  const c = await scherm([{ d: '2026-01-01', r: 40, at: 5 }]), { pasAan, recordsVan } = await a.module('core/store/geheugen.js');
  const terug = recordsVan('logs').filter(l => l.film_key === c.d.key).map(l => ({ ...l, rev: '', openbaar: false, dirty: 0, updated_at: '2026-12-22T10:00:00Z' }));
  pasAan({ schrijf: { logs: terug } }, 'lokaal'); assert.equal(a.store.films.get(c.d.key).logs[0].openbaar, false);
  assert.equal(L.eldersVeranderd(c), false);
});

test('instellingen: elk tabblad past er één aan, allebei blijven ze bewaard', async () => {
  const [ia, ib] = await Promise.all([a, b].map(t => t.module('core/settings.js')));
  ia.setSetting('geluid', false); ib.setSetting('trillen', false);
  const { geluid, trillen } = (await (await tabblad()).module('core/settings.js')).alleInstellingen(); assert.deepEqual([geluid, trillen], [false, false]);
});
