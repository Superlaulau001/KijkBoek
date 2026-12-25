// De week van de voorbeeldquiz: de tijden, de momenten om naartoe te springen, en een verzonnen uitslag. Rekenwerk.
import { eindVan } from '../klok.js';

const SEC = 1000, MIN = 60 * SEC, UUR = 60 * MIN;
const GENRES = ['sciencefiction', 'horror', 'komedie', 'thriller', 'animatie'];

/** Week n (0 = die van de eerstvolgende zondag, of van vandaag als het zondag is), in de tijd van het toestel. */
export function weekNa(n, vandaag = new Date()) {
  const zondag = new Date(vandaag.getFullYear(), vandaag.getMonth(), vandaag.getDate() + (7 - vandaag.getDay()) % 7 + n * 7);
  const op = (dag, uur, min = 0) => new Date(zondag.getFullYear(), zondag.getMonth(), zondag.getDate() + dag, uur, min).getTime();
  const ma = new Date(op(1, 12)), twee = x => String(x).padStart(2, '0');
  return { id: 'demo-' + n, maandag: `${ma.getFullYear()}-${twee(ma.getMonth() + 1)}-${twee(ma.getDate())}`, genre: GENRES[n % GENRES.length],
    openOp: op(0, 13), dichtOp: op(0, 23, 59), filmsOp: op(1, 12), startOp: op(3, 20), uitslagOp: op(4, 12), sluitOp: op(4, 23, 59) };
}

/** De momenten van de week waar 'Volgende moment' naartoe springt. */
export const MOMENTEN = [
  q => q.openOp + 2 * MIN,          // de groep is net open
  q => q.filmsOp + 5 * MIN,         // de films zijn bekend
  q => q.startOp - 40 * SEC,        // in de zaal, hij begint zo
  q => eindVan(q) + 3 * SEC,        // je punten, en de chat is open
  q => q.uitslagOp + 10 * MIN,      // de top 5
  q => q.sluitOp + 10 * UUR         // de groep is dicht
];

export const TOP = [['demo-zeynep', 1932, 14], ['demo-milan', 1905, 14], ['demo-roos', 1861, 14], ['demo-thijs', 1840, 13], ['demo-puck', 1822, 13]];
/** Zoveel anderen deden er mee, en zoveel daarvan speelden echt. */
export const ANDEREN = 143, SPEELDEN = 131;
/** De punten van wie er na de top 5 komt: van net eronder tot bijna niets. */
const REST = Array.from({ length: SPEELDEN - TOP.length }, (_, i) => Math.round(1800 * (1 - (i / (SPEELDEN - TOP.length)) ** 1.4)));
/** Winnen in het voorbeeld ('Win' in de balk). */
export const WINST = { punten: 1968, goed: 14 };

/** mijn = {punten, goed} of null (niet gespeeld); naamVan(id) → {gebruikersnaam, naam, goud}. → de uitslag zoals de server die geeft */
export function uitslagVan(mijn, naamVan, ik) {
  const anderen = TOP.map(([id, punten, goed]) => { const p = naamVan(id); return { gebruikersnaam: p.gebruikersnaam || id, weergavenaam: p.naam, punten, goed, jij: false, goud: !!p.goud } });
  const alle = [...(mijn?.punten ? [{ ...ik, ...mijn, jij: true }] : []), ...anderen].sort((a, b) => b.punten - a.punten).slice(0, 5);
  const hoger = mijn ? [...TOP.map(x => x[1]), ...REST].filter(p => p > mijn.punten).length : 0;
  return { top: alle.map((p, i) => ({ plek: i + 1, ...p })), plek: mijn ? hoger + 1 : null, gewonnen: !!mijn && !hoger, van: SPEELDEN + (mijn ? 1 : 0) };
}
