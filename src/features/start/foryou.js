// 'Voor jou vandaag' en 'Je maand' (Start).
import { S } from '../../core/shell.js';
import { T } from '../../core/tmdb/client.js';
import { META, want, tmdbRustig } from '../../core/tmdb/meta.js';
import { docOf, lastDate, favs } from '../../core/films.js';
import { pad, mean, daysAgo } from '../../core/format.js';
import { appDay, dayRng, shuffle } from '../../core/tijd.js';
import { seasonNow } from '../../core/seizoenen.js';
import { t } from '../../core/i18n/index.js';
import { seasonItems } from './logic.js';

let vorige = null;   // {dag, lijst}: de laatst getoonde top 10

/**
 * Elke dag om 00:00 (NL) een nieuwe top 10: aanraders uit je hoge cijfers, oude kijklijstfilms en iets voor het seizoen.
 * Komen er nog veel TMDB-gegevens binnen (bijv. na een import), dan blijft de lijst van vandaag staan in plaats van bij elke
 * lading te husselen; als het weer rustig is, wordt hij nog één keer goed berekend.
 */
export function forYou() {
  if (!T.key) return [];
  const dag = appDay();
  if (vorige && vorige.dag === dag && vorige.lijst.length >= 4 && !tmdbRustig()) return vorige.lijst;
  const lijst = berekenVoorJou();
  vorige = { dag, lijst };
  return lijst;
}

function berekenVoorJou() {
  const rnd = dayRng('voorjou-' + appDay()), mix = a => shuffle(a, rnd);
  const skip = id => { const d = docOf(id); return !!(d && (d.logs.length || d.watch)) };
  const score = new Map(), why = new Map();
  for (const d of S.docs.values()) {
    if (d.custom || (d.rating || 0) < 70 || !d.logs.length) continue;
    const m = META.get(d.id); if (!m || !m.full || !m.rec) continue;
    const w = (d.rating - 60) / 40;
    m.rec.forEach((id, i) => {
      if (skip(id)) return; const r = META.get(id); if (!r || !r.p) return;
      const v = w * (1 - i / 24); score.set(id, (score.get(id) || 0) + v); const b = why.get(id); if (!b || v > b.v) why.set(id, { v, t: d.t });
    });
  }
  const recs = [...score.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([id, s]) => ({ id, k: s * (.55 + rnd() * .9) })).sort((a, b) => b.k - a.k).slice(0, 7)
    .map(x => ({ id: x.id, why: t('start.lijktOp', { t: why.get(x.id).t }) }));
  const now = Date.now();
  const old = mix([...S.docs.values()].filter(d => d.watch && !d.logs.length && !d.custom && now - (d.watchAt || d.upd || now) > 42 * 864e5).sort((a, b) => String(a.id).localeCompare(String(b.id)))).slice(0, 2)
    .map(d => { const days = daysAgo(d.watchAt || d.upd), mo = Math.floor(days / 30); return { id: d.id, t: d.t, why: mo >= 2 ? t('start.maandenOpKijklijst', { n: mo }) : t('start.wekenOpKijklijst', { n: Math.floor(days / 7) }) } });
  const sn = seasonNow(), sc = seasonItems(), ids = new Set([...recs, ...old].map(x => x.id));
  const sea = sn && sc && sc.k === sn.k ? mix(sc.items.filter(x => !skip(x.id) && !ids.has(x.id))).slice(0, 2).map(x => { if (!META.has(x.id)) META.set(x.id, { id: x.id, t: x.t, ot: '', y: x.y, p: x.p }); return { id: x.id, why: sn.t } }) : [];
  const order = ['r', 'r', 's', 'r', 'o', 'r', 'r', 's', 'r', 'o', 'r'], q = { r: recs, s: sea, o: old }, out = [];
  for (const k of order) { const x = q[k].shift(); if (x) out.push(x); if (out.length === 10) break }
  for (const k of ['r', 's', 'o']) while (out.length < 10 && q[k].length) out.push(q[k].shift());
  return out;
}

/** 'Je maand': aantal kijkbeurten, gemiddelde en beste film van deze maand. → null als je nog niets keek. */
export function monthStats() {
  const now = new Date(), key = now.getFullYear() + '-' + pad(now.getMonth() + 1);
  const ent = []; S.docs.forEach(d => d.logs.forEach(l => { if ((l.d || '').startsWith(key)) ent.push({ d, l }) }));
  if (!ent.length) return null;
  const rs = ent.map(e => e.l.r).filter(Boolean);
  const best = ent.filter(e => e.l.r).sort((a, b) => b.l.r - a.l.r || (b.l.d || '').localeCompare(a.l.d || ''))[0];
  return { month: now.getMonth(), n: ent.length, rated: rs.length, avg: Math.round(mean(rs)), best };
}

/** Laatst gezien (12 met TMDB, anders 6). */
export const recentFilms = () => [...S.docs.values()].filter(d => d.logs.length).sort((a, b) => lastDate(b).localeCompare(lastDate(a)) || (b.upd || 0) - (a.upd || 0)).slice(0, T.key ? 12 : 6);
/** Je 4 favorieten (vraagt de posters op). */
export function favFilms() { const f = favs(); f.forEach(d => { if (!d.custom) want(d.id, false) }); return f }
