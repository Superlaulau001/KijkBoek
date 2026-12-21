// De strook: een cijfer als strook papier over het affiche (stijl "Aangeplakt", docs/stijl.md). Hoe langer, hoe meer sterren.
// Cijfers zijn 10–100 en worden getoond als 0,5–5,0 sterren. Tekenen en trekken gebruiken allebei plek().
import { t } from '../core/i18n/index.js';
import { fmtR } from '../core/format.js';

// Elke ster heeft een vak van 1/5 van het affiche; de ster zelf vult dat vak op VRIJ na, links en rechts. Een deel van een
// ster loopt dus van zijn linkerpunt tot zijn rechterpunt, niet over de lege ruimte ernaast (hoort bij het masker in ui.css).
const VRIJ = .08;

/** Waar de strook bij cijfer r is afgeknipt, als deel (0–1) van de breedte van het affiche. */
export function plek(r) {
  const s = r / 20, heel = Math.floor(s + 1e-6), deel = s - heel;
  return (heel + (deel > .001 ? VRIJ + deel * (1 - 2 * VRIJ) : 0)) / 5;
}
const CIJFERS = Array.from({ length: 46 }, (_, i) => 10 + i * 2);
/** Het cijfer waarvan de strook het dichtst bij plek p eindigt (trekken: stappen van 0,1 ster). */
export const cijferBij = p => CIJFERS.reduce((a, r) => (Math.abs(plek(r) - p) < Math.abs(plek(a) - p) ? r : a));
/** Het cijfer bij een tik op plek p: hele of halve sterren. */
export const halveBij = p => Math.min(100, Math.max(10, Math.ceil(p * 10) * 10));

export const sterrenTekst = r => t('ui.sterren', { c: fmtR(r) });

/** Kale strook, zonder tekst voor VoiceOver. wit = niet jouw cijfer; tekst = links van het affiche (al ge-escaped). */
export const strookHtml = (r, { wit = false, tekst = '', id = '' } = {}) =>
  `<span class="strook${wit ? ' wit' : ''}${r >= 100 ? ' vol' : ''}" style="--p:${plek(r).toFixed(4)}" aria-hidden="true">${tekst ? `<b${id ? ` id="${id}"` : ''}>${tekst}</b>` : ''}<i></i></span>`;

/** Affiche met jouw strook erop. Zonder cijfer: alleen het affiche. wit = het cijfer van iemand anders. */
export const affiche = (posterHtml, r, wit = false) => (posterHtml ? `<span class="aff">${posterHtml}${r ? strookHtml(r, { wit }) + `<span class="vo">${sterrenTekst(r)}</span>` : ''}</span>` : '');

/** Affiche met een witte strook met tekst, bijvoorbeeld een datum (tekst al ge-escaped). */
export const afficheBericht = (posterHtml, tekst) => `<span class="aff">${posterHtml}<span class="bericht">${tekst}</span></span>`;
