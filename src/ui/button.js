// Knoppen. variant: '' (gewoon), 'pri' (hoofdknop), 'ghost', 'dng' (gevaarlijk, bijv. wissen).
import { svg } from './icon.js';
import { esc } from '../core/format.js';

/** {naam: waarde} als attributen in de html, met een spatie ervoor. */
export const attrs = a => Object.entries(a || {}).map(([k, v]) => ` ${k}="${esc(v)}"`).join('');

/** Knop met tekst: button({label, act, variant, attrs}). label is al vertaald. icoon = een teken ervoor. */
export const button = ({ label, act, variant = '', icoon, attrs: a }) =>
  `<button class="btn${variant ? ' ' + variant : ''}${icoon ? ' metteken' : ''}"${act ? ` data-act="${act}"` : ''}${attrs(a)}>${icoon ? `${svg(icoon, 2.2)}<span>${esc(label)}</span>` : esc(label)}</button>`;

/** Ronde icoonknop: iconButton({icon, label, act}). label is verplicht (VoiceOver). */
export const iconButton = ({ icon, label, act, attrs: a }) =>
  `<button class="iconbtn"${act ? ` data-act="${act}"` : ''} aria-label="${esc(label)}"${attrs(a)}>${svg(icon, 2)}</button>`;
