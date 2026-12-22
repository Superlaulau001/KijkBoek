// Sterren en cijfers. Een cijfer is 10–100 en wordt getoond als 0,5–5,0 sterren; op een affiche staat het linksboven (ui/affiche.js).
import { starI } from './icon.js';
import { fmtR } from '../core/format.js';
import { sterrenTekst } from './affiche.js';

/** Cijfer rechts in een rij: ster + 3,5. Leeg zonder cijfer. ander = van iemand anders (witte ster in plaats van een gekleurde). */
export const scoreBadge = (r, ander = false) => (r ? `<span class="sc${ander ? ' ander' : ''}">${starI}${fmtR(r)}</span>` : '');

/** Ster met cijfer naast een naam of titel. jij = jouw cijfer (geel), anders dat van een ander (wit). */
export const cijferTekst = (r, { jij = false, groot = false } = {}) => (r ? `<span class="ct${jij ? ' jij' : ''}${groot ? ' groot' : ''}"><span class="vo">${sterrenTekst(r)}</span>${starI}<span aria-hidden="true">${fmtR(r)}</span></span>` : '');

// Rij van vijf sterren om op te tikken of over te vegen. Elke ster heeft een vak van 1/5 van de breedte en vult dat op VRIJ na,
// links en rechts. Een deel van een ster loopt dus over de ster zelf, niet over de lege ruimte ernaast (hoort bij --ster in ui.css).
// Een rij met een andere ster (meer lucht eromheen) geeft zijn eigen `vrij` mee.
const VRIJ = .08;
/** Tot waar de sterren gevuld zijn bij cijfer r, als deel (0–1) van de breedte. */
export function plek(r, vrij = VRIJ) {
  const s = r / 20, heel = Math.floor(s + 1e-6), deel = s - heel;
  return (heel + (deel > .001 ? vrij + deel * (1 - 2 * vrij) : 0)) / 5;
}
const CIJFERS = Array.from({ length: 46 }, (_, i) => 10 + i * 2);
/** Het cijfer dat het dichtst bij plek p hoort (vegen: stappen van 0,1 ster). */
export const cijferBij = (p, vrij = VRIJ) => CIJFERS.reduce((a, r) => (Math.abs(plek(r, vrij) - p) < Math.abs(plek(a, vrij) - p) ? r : a));
/** Het cijfer bij een tik op plek p: hele of halve sterren. */
export const halveBij = p => Math.min(100, Math.max(10, Math.ceil(p * 10) * 10));

/** De vijf sterren, gevuld tot cijfer r (0 = leeg). Zet hem in een element met class 'sterren'; --p bijwerken met vulSterren. */
export const sterrenVulling = '<i></i><i></i>';
export const sterrenStijl = r => `--p:${(r ? plek(r) : 0).toFixed(4)}`;
/** Vijf sterren om alleen te lezen (tijdlijn): iets meer lucht ertussen (.sterren.lees in ui.css). */
export const leesSterren = r => `<span class="sterren lees" style="--p:${plek(r, .16).toFixed(4)}" aria-hidden="true">${sterrenVulling}</span>`;
export const vulSterren = (el, r, vrij = VRIJ) => el.style.setProperty('--p', (r ? plek(r, vrij) : 0).toFixed(4));
