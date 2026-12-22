// De delen van de Vrienden-tab. S.soc is het open deel.
import { S } from '../../core/shell.js';
import { bron } from './bron.js';

/** Welke delen er zijn: zonder chat alleen Activiteiten, zonder groepen geen Groepen. */
export function delen() { const k = bron().kan(); return ['act', ...(k.chat ? ['chat'] : []), ...(k.groepen ? ['groepen'] : []), ...(k.chat ? ['nieuw'] : [])] }
export const EERSTE_DEEL = 'act';

/** Begin-stand van de tab (ook na 2 minuten weg, zie core/tabstand.js). */
export function beginStand() { S.soc = EERSTE_DEEL }
beginStand();

/** De stip bij Ongelezen: er is iets ongelezen (een gedempte groep telt niet mee) of iemand wil vrienden worden. */
export const ietsNieuws = () => bron().verzoeken().length > 0 || bron().gesprekken().lijst.some(l => l.ongelezen && !l.gedempt);
