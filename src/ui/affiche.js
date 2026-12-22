// Een affiche met iets erop: linksboven een cijfer, of onderaan een witte strook met tekst (een datum).
import { t } from '../core/i18n/index.js';
import { fmtR } from '../core/format.js';
import { starI } from './icon.js';

/** Een cijfer (10–100) voor VoiceOver: '4,2 van 5 sterren'. */
export const sterrenTekst = r => t('ui.sterren', { c: fmtR(r) });

/** Affiche met linksboven jouw cijfer. Zonder cijfer: alleen het affiche. ander = het cijfer van iemand anders (witte ster in plaats van een gekleurde). */
export const affiche = (posterHtml, r, ander = false) => (posterHtml ? `<span class="aff">${posterHtml}${r ? `<span class="cijfer${ander ? ' ander' : ''}" aria-hidden="true">${starI}${fmtR(r)}</span><span class="vo">${sterrenTekst(r)}</span>` : ''}</span>` : '');

/** Affiche met een witte strook met tekst, bijvoorbeeld een datum (tekst al ge-escaped). */
export const afficheBericht = (posterHtml, tekst) => `<span class="aff">${posterHtml}<span class="bericht">${tekst}</span></span>`;
