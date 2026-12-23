// Kijk je nu naar iets van Vrienden (de tab, je Profiel of een venster)? Zo niet, dan halen we alleen op wat er nog helemaal niet is: een tab die op de
// achtergrond wordt getekend (core/shell.js, prerender) hoeft niet elke minuut vers van de server te komen.
let fn = () => true;
/** Wie het weet: index.js. Zonder (in de tests) altijd ja. */
export const zetKijkt = f => { fn = f };
export const kijkt = () => fn();
/** Opties voor de ophaal-functies. */
export const ververs = () => ({ eerste: !fn() });
