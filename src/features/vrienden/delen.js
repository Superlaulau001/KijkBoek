// De delen van de Vrienden-tab. S.soc is het open deel.
import { S } from '../../core/shell.js';
import { bron } from './bron.js';

/** Welke delen er zijn: zonder chat alleen Activiteiten, zonder groepen geen Groepen. */
export function delen() { const k = bron().kan(); return ['act', ...(k.chat ? ['chat'] : []), ...(k.groepen ? ['groepen'] : []), ...(k.chat ? ['nieuw'] : [])] }
export const EERSTE_DEEL = 'act';

/** Begin-stand van de tab (ook na 2 minuten weg, zie core/tabstand.js). */
export function beginStand() { S.soc = EERSTE_DEEL }
beginStand();

/** Telt niet mee bij wat ongelezen is: een gedempte groep, en de quizgroep. Daar schrijven tot 250 mensen in, en hij is na een dag weer weg. */
export const isStil = l => l.gedempt || l.soort === 'quiz';
/** De stip bij Ongelezen: er is iets ongelezen dat meetelt, of iemand wil vrienden worden. */
export const ietsNieuws = () => bron().verzoeken().length > 0 || bron().gesprekken().lijst.some(l => l.ongelezen && !isStil(l));
