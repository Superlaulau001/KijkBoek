// Waar Vrienden zijn gegevens vandaan haalt. Een scherm vraagt alles aan bron() en weet niet of dat het voorbeeld is of het echte.
// De vormen staan in docs/ontwerp/stappen/vrienden-vormen.md.
import * as demo from './demo/bron.js';

export const bron = () => demo;   // de echte bron komt erbij in stap 10 (echt-bron.js)
/** fn() na elke verandering: teken dan alleen je eigen stuk opnieuw. */
export const opWijziging = fn => demo.opWijziging(fn);
