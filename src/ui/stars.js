// Een cijfer als getal: ster + 3,5. Voor gemiddelden, een eerdere kijkbeurt en een rij zonder affiche;
// op een affiche staat een cijfer als strook (ui/strook.js).
import { starI } from './icon.js';
import { fmtR } from '../core/format.js';

/** Cijfer rechts in een rij. Leeg zonder cijfer. */
export const scoreBadge = r => (r ? `<span class="sc">${starI}${fmtR(r)}</span>` : '');
