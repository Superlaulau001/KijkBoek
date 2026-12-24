// Het gordijn van het spel is de klok: het schuift in tien seconden dicht. Alleen rekenwerk: spelen.js zegt hoeveel tijd er nog is, spel.css beweegt.
// Het gaat seconde voor seconde: steeds naar waar het aan het eind van deze seconde hoort te zijn, in precies de tijd die daar nog voor is. Zette een iPhone de
// beweging even stil (de app was verborgen) of bleef het toestel hangen, dan klopt het dus binnen een seconde weer.
import { TIJD } from './klok.js';

/** Bij tien seconden zie je aan elke kant nog net een rand van het gordijn. */
const RAND = .07;
/** Zo lang (ms) doet het gordijn erover om open te gaan: bij een nieuwe vraag, en op de film. */
export const NAAR_VRAAG = 420, NAAR_FILM = 480;

/** Hoe ver het gordijn dicht is als je nog `over` ms hebt: 0 is open, 1 is dicht. */
export const dichtBij = over => 1 - (1 - RAND) * over / TIJD;

/**
 * Waar het gordijn nu heen gaat. hoe: 'klok' (de tijd loopt), 'open' of 'dicht'. over = ms die je nog hebt.
 * → doel: verandert dit, dan krijgt het gordijn een nieuw doel. dicht: daar gaat het heen, in duur ms. nu: daar hoort het op dit moment te staan, voor wie net
 *   binnenkomt. stap: met 'Verminder beweging' aan verspringt het gordijn elke seconde hierheen, en beweegt er niets.
 */
export function gordijnNaar(hoe, over) {
  if (hoe !== 'klok') { const dicht = hoe === 'open' ? 0 : 1; return { doel: hoe, dicht, nu: dicht, stap: dicht, duur: NAAR_FILM, soort: 'cubic-bezier(.3, 0, .2, 1)' } }
  const s = Math.max(1, Math.ceil(over / 1000)), eind = (s - 1) * 1000, vast = { nu: dichtBij(over), stap: dichtBij(s * 1000) }, tot = TIJD - NAAR_VRAAG;
  // eerst open, naar waar het na die halve seconde al had moeten zijn: daarna loopt het in één tempo door
  if (over > tot) return { ...vast, doel: 'vraag', dicht: dichtBij(tot), duur: over - tot, soort: 'ease-out' };
  return { ...vast, doel: s, dicht: dichtBij(eind), duur: over - eind, soort: 'linear' };
}
