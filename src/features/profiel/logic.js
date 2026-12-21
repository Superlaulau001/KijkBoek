// Profiel (tab 'profiel'): je getallen, je films gesorteerd, en je jaren.
// Het rekenwerk staat in reken.js (puur); hier met je eigen films. Het profiel van een ander rekent met hetzelfde.
import { S } from '../../core/shell.js';
import { T } from '../../core/tmdb/client.js';
import { milestones } from '../../core/films.js';
import { statsVan, gesorteerd, jarenVan } from './reken.js';
import { likes } from '../persoon/logic.js';

/** Begin-stand van de tab (ook na 2 minuten weg, zie core/tabstand.js). */
export function beginStand() {
  S.sort = 'datum';    // sortering van je films: datum | cijfer | titel
  S.cv = 'films';      // onderdeel: films | lijsten | jaren
}
beginStand();

const eigen = () => [...S.docs.values()];
/** Tegels bovenaan: aantal gezien, gemiddeld cijfer, aantal kijkbeurten dit jaar, kijklijst. */
export const profileStats = (docs = eigen(), nu) => statsVan(docs, nu);
/** Favoriete makers met foto-pad (alleen als TMDB werkt) en initialen. */
export const makers = () => likes().map(p => ({ ...p, foto: T.key && p.ph ? p.ph : '', init: String(p.name).split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() }));

/** Je gekeken films in de gekozen sortering. */
export const myFilms = (docs = eigen(), sort = S.sort) => gesorteerd(docs, sort);
/** Jaren met kijkbeurten, nieuwste eerst: [{y, n}] */
export const years = (docs = eigen()) => jarenVan(docs);
export const recentMilestones = () => milestones().slice(0, 5);
