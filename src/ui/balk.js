// Balk bovenaan een scherm: alleen knoppen, zonder tekst erin (docs/stijl.md). Alleen Start heeft er een met de naam (naamBalk).
// Hij hoort bij het scherm en schuift dus mee weg; de rand achter de statusbalk (header.top in index.html) blijft staan.
// Een scherm zonder knoppen (Profiel) heeft geen balk, alleen die rand.
import { t } from '../core/i18n/index.js';
import { svg } from './icon.js';

export const balk = (html = '') => (html ? `<div class="balk">${html}</div>` : '');

/** Smalle balk met de naam van de app, bovenaan Start; deze blijft wel staan. De twee l'en zijn een pauzeteken: echte letters, getekend
 *  als blokjes. Alleen beeld: VoiceOver leest de naam al uit de kop #title (core/shell.js). knop = HTML van een knop rechts (Instellingen, of Inloggen als je rondkijkt). */
export function naamBalk(naam, knop = '') {
  const beeld = naam.replace('ll', '<i>l</i><i>l</i>');
  return knop ? `<div class="naambalk"><span aria-hidden="true">${beeld}</span>${knop}</div>` : `<div class="naambalk" aria-hidden="true">${beeld}</div>`;
}

/** Ronde knop. attr = kant-en-klare attributen, bijv. 'data-tab="kijk"'; label = voor VoiceOver (al ge-escaped). */
export const balkRond = (icoon, attr, label) => `<button class="rond" ${attr} aria-label="${label}">${svg(icoon, 2.4)}</button>`;

/** Keuze uit onderdelen: [{attr, tekst, aan}] (tekst mag HTML zijn, bijv. met een teller). */
export const balkKeuze = delen => `<div class="balkkeuze">${delen.map(d => `<button ${d.attr} class="${d.aan ? 'on' : ''}" aria-pressed="${!!d.aan}">${d.tekst}</button>`).join('')}</div>`;

/** Kop die blijft staan, voor een scherm als een gesprek of een groep.
 *  teken = HTML van de avatar of het groepsteken; titel en onder al ge-escaped; attr = maakt teken en titel samen één knop (met een
 *  pijltje); rechts = {attr, label} van de knop met drie puntjes, of kant-en-klare HTML; kop = 'h1' als de titel de naam van het scherm is. */
export function kopBalk({ terug = 'data-act="back"', teken = '', titel, onder, attr = '', rechts, kop = attr ? 'b' : 'h1' }) {
  const midden = `${teken}<span class="kt"><span class="ktitel"><${kop}>${titel}</${kop}>${attr ? svg('chev', 2.4) : ''}</span>${onder ? `<span class="konder">${onder}</span>` : ''}</span>`;
  const r = !rechts ? '' : typeof rechts === 'string' ? rechts : `<button class="kn" ${rechts.attr} aria-label="${rechts.label}">${svg('punten', 2.6)}</button>`;
  return `<header class="kopbalk"><button class="kn" ${terug} aria-label="${t('ui.terug')}">${svg('back', 2.2)}</button>${attr ? `<button class="kmid" ${attr}>${midden}</button>` : `<div class="kmid">${midden}</div>`}${r}</header>`;
}

/** Kop boven een deel van een scherm. rechts = HTML: een rustige tekst (<span>) of een link (<button>). */
export const sectieKop = (titel, rechts = '') => `<div class="skop"><h2>${titel}</h2>${rechts}</div>`;
