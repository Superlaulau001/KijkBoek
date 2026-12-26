// Berichten van een winnaar waar je niets op hoeft te antwoorden ('Dank je wel!'). De server onthoudt dat niet: die wacht tot je iets terugschrijft. Daarom staat
// het op dit toestel. Ook de kaartjes die vanaf dit toestel gingen staan erbij: dan weten we wat je toen gelezen had (openBerichten in taken.js). Alleen de
// nummers van de berichten, niet wat erin staat.
import { cacheDel, cacheGet, cacheSet } from '../../core/cache.js';
import { store } from '../../core/store/index.js';

/** Een gesprek blijft na het versturen nog 90 dagen staan: dertien weken, met een paar nummers per week. */
const SLEUTEL = 'kb-quizstil', HOOGUIT = 100;
export const isStil = id => cacheGet(SLEUTEL, []).includes(id);
export const zetStil = id => cacheSet(SLEUTEL, [id, ...cacheGet(SLEUTEL, []).filter(x => x !== id)].slice(0, HOOGUIT));
store.subscribe(e => { if (e.type === 'wis' || e.type === 'weg') cacheDel(SLEUTEL) });
