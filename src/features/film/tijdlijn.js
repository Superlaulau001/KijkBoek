// De tijdlijn van een film: welke kijkbeurten er staan en wat het maatje erbij zegt. Puur: geen DOM en geen opslag (test/tijdlijn.test.js).
import { byDate } from '../../core/films.js';

export const EERST = 4;   // zoveel kijkbeurten zie je; de rest na 'Toon alle'

/** De kijkbeurten van nieuw naar oud: [{l, i}], i = plek in d.logs. */
export const opVolgorde = logs => logs.map((l, i) => ({ l, i })).sort((a, b) => byDate(b.l, a.l));

/** Staat kijkbeurt l verder naar achteren dan wat je eerst ziet? */
export const verderop = (logs, l) => opVolgorde(logs).findIndex(x => x.l === l) >= EERST;

/**
 * Wat het maatje zegt: {soort, n, verschil} of null. De eerste die past: hoger dan de vorige keer, lager, net bewaard, 5,0.
 * n = de hoeveelste keer, verschil = op de schaal 10–100, net = je hebt net een nieuwe kijkbeurt bewaard.
 */
export function zinVan(logs, net = false) {
  const [nu, vorige] = opVolgorde(logs).map(x => x.l); if (!nu) return null;
  const verschil = nu.r && vorige?.r ? nu.r - vorige.r : 0, n = logs.length;
  if (verschil > 0) return { soort: 'hoger', n, verschil };
  if (verschil < 0) return { soort: 'lager', n, verschil: -verschil };
  if (net) return { soort: 'net', n, verschil };
  return nu.r === 100 ? { soort: 'vijf', n, verschil } : null;
}
