// Waar Vrienden zijn gegevens vandaan haalt. Een scherm vraagt alles aan bron() en weet niet of dat het voorbeeld is of het echte.
// De vormen staan in docs/ontwerp/stappen/vrienden-vormen.md.
import * as demo from './demo/bron.js';
import * as echt from './echt-bron.js';
import { echtAan } from './echt-logic.js';

export const bron = () => (echtAan() ? echt : demo);
/** fn(wat) na elke verandering: teken dan alleen je eigen stuk opnieuw. wat = 'film' of 'zoek' als alleen dat veranderde (echt-bron.js). */
export const opWijziging = fn => { demo.opWijziging(fn); echt.opWijziging(fn) };
