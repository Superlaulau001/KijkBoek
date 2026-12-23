// Dagboek: je kijkbeurten per jaar en het jaaroverzicht ('Jouw 2026').
import { S } from '../../core/shell.js';
import { T } from '../../core/tmdb/client.js';
import { META } from '../../core/tmdb/meta.js';
import { byDate, milestones } from '../../core/films.js';
import { toDate, mean } from '../../core/format.js';

/** Nieuwste kijkbeurt eerst; op dezelfde dag telt wat je het laatst invoerde. Zonder datum: achteraan. a en b zijn {l}. */
const nieuwste = (a, b) => { const x = a.l.d || '', y = b.l.d || ''; return (x < y ? 1 : x > y ? -1 : 0) || (b.l.at || 0) - (a.l.at || 0) };
/** Al je kijkbeurten, nieuwste eerst: [{d, l, rw}] (rw = herkeken). */
export function kijkbeurten() {
  const ent = [];
  for (const d of S.docs.values()) { const first = d.logs.length > 1 ? [...d.logs].sort(byDate)[0] : d.logs[0]; d.logs.forEach(l => ent.push({ d, l, rw: l !== first })) }
  return ent.sort(nieuwste);
}
/** Kijkbeurten in jaar y, nieuwste eerst. */
export const yearLogs = y => kijkbeurten().filter(x => (x.l.d || '').startsWith(y));
/** De laatste n verschillende films die je zag, elk met de nieuwste kijkbeurt: [{d, l}]. Alleen de beste n bijhouden: dit staat op je Profiel en
 *  gebeurt dus bij elke wijziging. */
export function laatstGezien(n) {
  const uit = [];
  for (const d of S.docs.values()) {
    if (!d.logs.length) continue;
    const x = { d, l: d.logs.reduce((b, l) => (nieuwste({ l: b }, { l }) > 0 ? l : b)) };
    let i = uit.length; while (i && nieuwste(uit[i - 1], x) > 0) i--;
    if (i < n) { uit.splice(i, 0, x); if (uit.length > n) uit.pop() }
  }
  return uit;
}

/** Alle getallen voor het jaaroverzicht van jaar y. */
export function yearStats(y) {
  const ent = [];
  S.docs.forEach(d => d.logs.forEach(l => { if ((l.d || '').startsWith(y)) ent.push({ d, l }) }));
  const films = new Map(); ent.forEach(({ d, l }) => { const e = films.get(d.id); if (!e || (l.r || 0) > (e.r || 0)) films.set(d.id, { d, r: l.r }) });
  const rs = ent.map(e => e.l.r).filter(Boolean), avg = mean(rs);
  let mins = 0, known = 0; ent.forEach(({ d }) => { const m = META.get(d.id); if (m && m.rt) { mins += m.rt; known++ } });
  const mo = Array.from({ length: 12 }, () => ({ n: 0, r: [] })); ent.forEach(({ l }) => { const k = toDate(l.d).getMonth(); mo[k].n++; if (l.r) mo[k].r.push(l.r) });
  const mx = Math.max(1, ...mo.map(x => x.n)), busy = mo.reduce((b, x, i) => x.n > mo[b].n ? i : b, 0);
  const top5 = [...films.values()].filter(x => x.r).sort((a, b) => b.r - a.r).slice(0, 5).map(x => ({ ...x, p: T.key && META.get(x.d.id)?.p || '' }));
  const dir = new Map(), act = new Map(), gen = new Map();
  films.forEach(({ d, r }) => {
    const m = META.get(d.id); if (!m || !m.full) return;
    m.dir.forEach(p => { const e = dir.get(p[0]) || { id: p[0], name: p[1], ph: p[2], n: 0, sum: 0, c: 0 }; e.n++; if (r) { e.sum += r; e.c++ } dir.set(p[0], e) });
    m.cast.slice(0, 6).forEach(p => { const e = act.get(p[0]) || { id: p[0], name: p[1], ph: p[3], n: 0, sum: 0, c: 0 }; e.n++; if (r) { e.sum += r; e.c++ } act.set(p[0], e) });
    (m.g || []).forEach(g => gen.set(g, (gen.get(g) || 0) + 1));
  });
  const best = map => [...map.values()].sort((a, b) => b.n - a.n || (b.c ? b.sum / b.c : 0) - (a.c ? a.sum / a.c : 0))[0];
  return {
    n: ent.length, films: films.size, rated: rs.length, avg, hours: known ? Math.round(mins / 60) : null, known,
    months: mo.map(x => ({ n: x.n, h: x.n ? Math.max(6, x.n / mx * 100) : 3, avg: x.r.length ? mean(x.r) : null })), busy,
    top5, dir: best(dir), act: best(act), genre: [...gen.entries()].sort((a, b) => b[1] - a[1])[0],
    milestones: milestones().filter(x => (x.d || '').startsWith(y)), tmdb: !!T.key
  };
}
