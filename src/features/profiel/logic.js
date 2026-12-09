// Profiel (tab 'cijfers'): je getallen, je films gesorteerd, en je jaren.
import { S } from '../../core/shell.js';
import { T } from '../../core/tmdb/client.js';
import { lastDate, allLogs, milestones } from '../../core/films.js';
import { mean } from '../../core/format.js';
import { likes } from '../persoon/logic.js';

S.sort = 'cijfer';   // sortering van je films: cijfer | datum | titel
S.cv = 'films';      // onderdeel: films | jaren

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

const sorters = {
  cijfer: (a, b) => (b.rating || 0) - (a.rating || 0) || a.t.localeCompare(b.t, 'nl'),
  datum: (a, b) => lastDate(b).localeCompare(lastDate(a)) || (b.rating || 0) - (a.rating || 0),
  titel: (a, b) => a.t.localeCompare(b.t, 'nl')
};
/** Gelogde films in de gekozen sortering. */
export const myFilms = () => [...S.docs.values()].filter(d => d.logs.length).sort(sorters[S.sort] || sorters.cijfer);

/** Jaren met kijkbeurten, nieuwste eerst: [{y, n}] */
export function years() {
  const L = allLogs(), ys = [...new Set(L.map(l => (l.d || '').slice(0, 4)).filter(Boolean))].sort().reverse();
  return ys.map(y => ({ y, n: L.filter(l => (l.d || '').startsWith(y)).length }));
}
export const recentMilestones = () => milestones().slice(0, 5);
