// Alle getallen van Profiel, Dagboek, het jaaroverzicht en de mijlpalen, nagerekend met een domme, losse berekening over verzonnen films:
// zonder datum, zonder cijfer, twee of drie keer gezien, schrikkeldag en jaarwisseling.
import './hulp/browser.js';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
const { store } = await import('../src/core/store/index.js');
const { META } = await import('../src/core/tmdb/meta.js');
const R = await import('../src/features/profiel/reken.js'), D = await import('../src/features/dagboek/logic.js');
const { milestones, recompute, lastDate } = await import('../src/core/films.js');
const F = await import('../src/features/film/logic.js');

let zaad = 7; const rnd = () => (zaad = (zaad * 1103515245 + 12345) % 2147483648) / 2147483648, kies = a => a[Math.floor(rnd() * a.length)], n2 = n => String(n).padStart(2, '0');
const RAND = ['2024-02-29', '2025-12-31', '2026-01-01', '2026-12-31', '2025-02-28', '2024-12-31', ''];
const datum = () => (rnd() < .25 ? kies(RAND) : `${2019 + Math.floor(rnd() * 8)}-${n2(1 + Math.floor(rnd() * 12))}-${n2(1 + Math.floor(rnd() * 28))}`);
let docs, alle, gezien; const som = a => a.reduce((x, y) => x + y, 0), gem = a => som(a) / a.length, bijna = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

before(async () => {
  await store.init(); docs = []; let at = 1;
  for (let i = 1; i <= 1200; i++) {
    const logs = Array.from({ length: kies([0, 1, 1, 1, 1, 2, 3]) }, () => ({ d: datum(), r: rnd() < .1 ? null : 10 + 2 * Math.floor(rnd() * 46), rev: '', at: at++ }));
    const d = { key: 'm' + i, id: i, t: 'Film ' + i, custom: false, rating: null, watch: rnd() < .2, watchAt: at, logs, upd: at }; recompute(d);
    if (logs.length || d.watch) docs.push(d);
    META.set(i, { id: i, t: 'Film ' + i, full: 1, at: Date.now(), rt: rnd() < .1 ? 0 : 80 + Math.floor(rnd() * 60), g: [kies(['Drama', 'Komedie', 'Actie'])], dir: [[1 + Math.floor(rnd() * 40), 'R', '']], cast: [[100 + Math.floor(rnd() * 60), 'A', '', '']], p: '', b: '', rec: [] });
  }
  await store.films.putMany(docs); alle = docs.flatMap(d => d.logs.map(l => ({ d, l }))); gezien = docs.filter(d => d.logs.length);
});
const laatste = d => d.logs.reduce((b, l) => (!b || l.d > b.d || (l.d === b.d && l.at > b.at) ? l : b), null);

test('Profiel: gezien, dit jaar, kijklijst, gemiddelde en de verdeling van je sterren', () => {
  const s = R.statsVan(docs, new Date(2026, 11, 22)), v = R.verdeling(docs), cijfers = gezien.map(d => laatste(d).r).filter(Boolean);
  assert.equal(s.seen, gezien.length); assert.equal(s.inYear, alle.filter(x => x.l.d.startsWith('2026')).length); assert.equal(s.watch, docs.filter(d => d.watch).length);
  bijna(v.avg, gem(cijfers)); bijna(s.avg, gem(cijfers)); assert.equal(v.n, cijfers.length); assert.equal(som(v.aantal), v.n, 'elk cijfer in precies één staafje');
  const per = {}; for (const { l } of alle) if (l.d) per[l.d.slice(0, 4)] = (per[l.d.slice(0, 4)] || 0) + 1;
  assert.deepEqual(R.jarenVan(docs), Object.keys(per).sort().reverse().map(y => ({ y, n: per[y] })));
});

test('Jaaroverzicht: elk jaar klopt met de losse kijkbeurten', () => {
  for (const { y } of R.jarenVan(docs)) {
    const e = alle.filter(x => x.l.d.startsWith(y)), o = D.yearStats(y), rs = e.map(x => x.l.r).filter(Boolean), min = e.map(x => META.get(x.d.id).rt).filter(Boolean), ids = [...new Set(e.map(x => x.d.id))];
    assert.equal(o.n, e.length); assert.equal(o.films, ids.length); assert.equal(o.rated, rs.length); bijna(o.avg, gem(rs)); assert.equal(o.known, min.length); assert.equal(o.hours, Math.round(som(min) / 60));
    const mnd = Array(12).fill(0); e.forEach(x => mnd[+x.l.d.slice(5, 7) - 1]++); assert.deepEqual(o.months.map(m => m.n), mnd); assert.equal(mnd[o.busy], Math.max(...mnd));
    assert.deepEqual(o.top5.map(x => x.r), ids.map(id => Math.max(...e.filter(x => x.d.id === id).map(x => x.l.r || 0))).sort((a, b) => b - a).slice(0, 5));
    const reg = {}; ids.forEach(id => { const p = META.get(id).dir[0][0]; reg[p] = (reg[p] || 0) + 1 }); assert.equal(o.dir.n, Math.max(...Object.values(reg)));
    const l = D.yearLogs(y); assert.equal(l.length, e.length); for (let i = 1; i < l.length; i++) assert.ok(l[i - 1].l.d >= l[i].l.d);
  }
});

test('Dagboek: alles staat er één keer in, zonder datum achteraan, en per film is precies één kijkbeurt niet herkeken', () => {
  const k = D.kijkbeurten(), leeg = k.findIndex(x => !x.l.d); assert.equal(k.length, alle.length); assert.equal(k.filter(x => x.rw).length, alle.length - gezien.length);
  assert.ok(k.slice(leeg).every(x => !x.l.d)); assert.equal(new Set(D.laatstGezien(5).map(x => x.d.id)).size, 5);
  for (const n of [1, 5, 40]) {   // zo ging het eerst: alles op volgorde, en dan de eerste n verschillende films
    const ids = new Set(), eerst = k.filter(x => !ids.has(x.d.id) && ids.add(x.d.id)).slice(0, n);
    assert.deepEqual(D.laatstGezien(n).map(x => [x.d.id, x.l.at]), eerst.map(x => [x.d.id, x.l.at]));
  }
  const op = (srt, f) => { const l = R.gesorteerd(docs, srt); assert.equal(l.length, gezien.length); for (let i = 1; i < l.length; i++) assert.ok(f(l[i - 1]) >= f(l[i]), srt) };
  op('datum', lastDate); op('cijfer', d => d.rating || 0);
});

test('De mijlpaal die je net haalt: ook als die film een datum van jaren terug krijgt, en ook als er die dag al een andere was', async () => {
  await store.wisAlles(); const eigen = (id, d) => ({ key: 'm' + id, id, t: 'F' + id, custom: false, rating: 70, watch: false, logs: [{ d, r: 70, rev: '', at: 1000 + id }] });
  await store.films.putMany(Array.from({ length: 9 }, (_, i) => eigen(i + 1, '2026-06-0' + (i + 1))));
  const zie = async (id, dag) => { const c = F.filmState(id); F.openInvoer(c); c.date = dag; c.rt = 80; const r = await F.bewaar(c); F.sluitInvoer(c); return r.mijlpaal?.lbl };
  assert.equal(await zie(50, '2015-06-01'), '10 films gelogd');
  await store.films.putMany(Array.from({ length: 14 }, (_, i) => eigen(100 + i, '2026-07-01')));
  assert.equal(await zie(200, '2026-07-01'), '25 films gelogd'); assert.equal(await zie(201, '2026-07-01'), '25 films in 2026'); assert.equal(await zie(202, '2026-07-01'), undefined);
  assert.equal(milestones().length, 5);   // 1, 10 en 25 in totaal, 10 en 25 in 2026
});

// Keuring 29 december 2026, nummer 83: twee films samen tien keer zien gaf '10 films gelogd'
test('Mijlpalen tellen films, geen kijkbeurten: opnieuw kijken geeft er geen, en per jaar telt een film ook één keer', async () => {
  await store.wisAlles(); const lbl = () => milestones().map(m => m.lbl).sort(), film = (id, dagen) => ({ key: 'm' + id, id, t: 'F' + id, custom: false, rating: 70, watch: false, logs: dagen.map((d, i) => ({ d, r: 70, rev: '', at: id * 100 + i })) });
  await store.films.putMany([film(1, ['2025-01-01', '2025-02-01', '2025-03-01', '2025-04-01', '2025-05-01']), film(2, ['2026-01-01', '2026-02-01', '2026-03-01', '2026-04-01', '2026-05-01', ''])]);
  assert.deepEqual(lbl(), ['Je eerste film gelogd']);
  await store.films.putMany(Array.from({ length: 8 }, (_, i) => film(10 + i, ['2025-06-0' + (i + 1), '2026-06-0' + (i + 1)])));
  assert.deepEqual(lbl(), ['10 films gelogd', 'Je eerste film gelogd'], 'negen in 2025 en negen in 2026');
  const nu = F.filmState(1); F.openInvoer(nu); nu.date = '2025-12-31'; assert.equal((await F.bewaar(nu)).mijlpaal, undefined, 'een film die je al zag'); F.sluitInvoer(nu);
  const weer = F.filmState(1); F.openInvoer(weer); weer.date = '2026-12-31'; assert.equal((await F.bewaar(weer)).mijlpaal?.lbl, '10 films in 2026', 'dit jaar zag je hem nog niet'); F.sluitInvoer(weer);
  assert.equal(milestones().find(m => m.lbl === '10 films gelogd').d, '2025-06-08', 'op de dag dat je de tiende film voor het eerst zag');
});
