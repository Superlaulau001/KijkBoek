// Profiel (tab 'profiel'): je getallen, je films gesorteerd, en je jaren.
import { S } from '../../core/shell.js';
import { T } from '../../core/tmdb/client.js';
import { lastDate, allLogs, milestones } from '../../core/films.js';
import { mean } from '../../core/format.js';
import { likes } from '../persoon/logic.js';

/** Begin-stand van de tab (ook na 2 minuten weg, zie core/tabstand.js). */
export function beginStand() {
  S.sort = 'cijfer';   // sortering van je films: cijfer | datum | titel
  S.cv = 'films';      // onderdeel: films | jaren
}
beginStand();

/** Tegels bovenaan: aantal gezien, gemiddeld cijfer, aantal kijkbeurten dit jaar, kijklijst. */
export function profileStats() {
  const all = [...S.docs.values()], seen = all.filter(d => d.logs.length), rated = seen.filter(d => d.rating);
  const y = String(new Date().getFullYear());
  return {
    seen: seen.length, avg: rated.length ? Math.round(mean(rated.map(d => d.rating))) : 0,
    year: y, inYear: allLogs().filter(l => (l.d || '').startsWith(y)).length, watch: all.filter(d => d.watch).length
  };
}
/** Favoriete makers met foto-pad (alleen als TMDB werkt) en initialen. */
export const makers = () => likes().map(p => ({ ...p, foto: T.key && p.ph ? p.ph : '', init: String(p.name).split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() }));

// Eén Collator voor alle vergelijkingen: veel sneller dan localeCompare(…, 'nl') per vergelijking (duizenden films).
const opTitel = new Intl.Collator('nl').compare;
const sorters = {
  cijfer: (a, b) => (b.rating || 0) - (a.rating || 0) || opTitel(a.t, b.t),
  titel: (a, b) => opTitel(a.t, b.t)
};
/** Gelogde films in de gekozen sortering. Op datum: de laatste kijkdatum één keer per film uitrekenen, niet per vergelijking. */
export function myFilms() {
  const l = [...S.docs.values()].filter(d => d.logs.length);
  if (S.sort !== 'datum') return l.sort(sorters[S.sort] || sorters.cijfer);
  const ld = new Map(l.map(d => [d, lastDate(d)]));
  return l.sort((a, b) => { const x = ld.get(a), y = ld.get(b); return (x < y ? 1 : x > y ? -1 : 0) || (b.rating || 0) - (a.rating || 0) });
}

/** Jaren met kijkbeurten, nieuwste eerst: [{y, n}] */
export function years() {
  const L = allLogs(), ys = [...new Set(L.map(l => (l.d || '').slice(0, 4)).filter(Boolean))].sort().reverse();
  return ys.map(y => ({ y, n: L.filter(l => (l.d || '').startsWith(y)).length }));
}
export const recentMilestones = () => milestones().slice(0, 5);
