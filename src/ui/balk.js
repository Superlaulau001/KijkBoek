// Balken bovenaan een scherm (docs/stijl.md). Op elke hoofdpagina staat wat het is: op Start de naam van de app (naamBalk), op de andere hun titel
// (titelBalk; bij Zoeken zit hij in de kop met het veld, en op Profiel staat je eigen naam). Een balk met knoppen (balk) heeft geen tekst: die hoort bij
// het scherm en schuift mee weg, terwijl de rand achter de statusbalk (header.top in index.html) blijft staan.
import { t } from '../core/i18n/index.js';
import { svg } from './icon.js';

export const balk = (html = '') => (html ? `<div class="balk">${html}</div>` : '');

/** Smalle balk met de naam van de app, bovenaan Start; deze blijft wel staan. De twee l'en zijn een pauzeteken: echte letters, getekend
 *  als blokjes. Alleen beeld: VoiceOver leest de naam al uit de kop #title (core/shell.js). knop = HTML van een knop rechts (Inloggen). */
export function naamBalk(naam, knop = '') {
  const beeld = naam.replace('ll', '<i>l</i><i>l</i>');
  return knop ? `<div class="naambalk"><span aria-hidden="true">${beeld}</span>${knop}</div>` : `<div class="naambalk" aria-hidden="true">${beeld}</div>`;
}

/** Wat voor pagina dit is, bovenaan een hoofdpagina: dezelfde smalle balk als op Start, en hij blijft ook staan. titel is al ge-escaped. VoiceOver leest de naam
 *  van de tab al uit de kop #title, dus dit is alleen beeld. Zegt de titel iets anders (kop: true), dan is het een echte kop. knop = HTML van een knop rechts. */
export const titelBalk = (titel, { kop = false, knop = '' } = {}) => (kop ? `<div class="naambalk pagtitel"><h1>${titel}</h1>${knop}</div>` : `<div class="naambalk pagtitel" aria-hidden="true">${titel}</div>`);

/** Ronde knop. attr = kant-en-klare attributen, bijv. 'data-tab="kijk"'; label = voor VoiceOver (al ge-escaped). */
export const balkRond = (icoon, attr, label) => `<button class="rond" ${attr} aria-label="${label}">${svg(icoon, 2.4)}</button>`;

/** Keuze uit onderdelen: [{attr, tekst, aan}] (tekst mag HTML zijn, bijv. met een teller). */
export const balkKeuze = delen => `<div class="balkkeuze">${delen.map(d => `<button ${d.attr} class="${d.aan ? 'on' : ''}" aria-pressed="${!!d.aan}">${d.tekst}</button>`).join('')}</div>`;

/** Kop die blijft staan, voor een scherm als een gesprek of een groep.
 *  teken = HTML van de avatar of het groepsteken; titel en onder al ge-escaped; attr = maakt teken en titel samen één knop (met een
 *  pijltje); rechts = {attr, label} van de knop met drie puntjes, of kant-en-klare HTML; kop = 'h1' als de titel de naam van het scherm is.
 *  Zonder titel zijn het alleen de knoppen; de naam staat dan groot op het scherm zelf. familie: zie openScherm in scherm.js. */
export function kopBalk({ terug = 'data-act="back"', teken = '', titel, onder, attr = '', rechts, familie, kop = attr ? 'b' : 'h1' }) {
  const midden = !titel ? '' : `${teken}<span class="kt"><span class="ktitel"><${kop}>${titel}</${kop}>${attr ? svg('chev', 2.4) : ''}</span>${onder ? `<span class="konder">${onder}</span>` : ''}</span>`;
  const r = !rechts ? '' : typeof rechts === 'string' ? rechts : `<button class="kn" ${rechts.attr} aria-label="${rechts.label}">${svg('punten', 2.6)}</button>`;
  return `<header class="kopbalk"${familie ? ` data-familie="${familie}"` : ''}><button class="kn" ${terug} aria-label="${t('ui.terug')}">${svg('back', 2.2)}</button>${attr ? `<button class="kmid" ${attr}>${midden}</button>` : `<div class="kmid">${midden}</div>`}${r}</header>`;
}

/** Kop boven een deel van een scherm. rechts = HTML: een rustige tekst (<span>) of een link (<button>). */
export const sectieKop = (titel, rechts = '') => `<div class="skop"><h2>${titel}</h2>${rechts}</div>`;
