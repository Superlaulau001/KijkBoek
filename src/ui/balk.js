// Balk bovenaan een scherm: een gekleurd vlak met alleen knoppen, zonder tekst erin (stijl "Aangeplakt", docs/stijl.md).
// Hij hoort bij het scherm en schuift dus mee weg; de rand achter de statusbalk (header.top in index.html) blijft staan.
// Een scherm zonder knoppen (Profiel) heeft geen balk, alleen die rand.
import { svg, vol } from './icon.js';

export const balk = (html = '') => (html ? `<div class="balk">${html}</div>` : '');

/** Ronde knop. attr = kant-en-klare attributen, bijv. 'data-tab="kijk"'; label = voor VoiceOver (al ge-escaped). */
export const balkRond = (icoon, attr, label) => `<button class="rond" ${attr} aria-label="${label}">${svg(icoon, 2.4)}</button>`;

/** Brede knop met symbool en tekst, zoals 'Zoek je film'. */
export const balkKnop = (icoon, attr, tekst) => `<button class="balkknop" ${attr}>${vol(icoon) || svg(icoon, 2.2)}<span>${tekst}</span></button>`;

/** Keuze uit onderdelen: [{attr, tekst, aan}] (tekst mag HTML zijn, bijv. met een teller). */
export const balkKeuze = delen => `<div class="balkkeuze">${delen.map(d => `<button ${d.attr} class="${d.aan ? 'on' : ''}" aria-pressed="${!!d.aan}">${d.tekst}</button>`).join('')}</div>`;
