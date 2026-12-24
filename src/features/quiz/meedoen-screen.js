// Het venster 'Doe mee', alleen de eerste keer: de leeftijd, de spelregels, en dat anderen je naam zien. Alleen tekenen; de knoppen staan in meedoen.js.
import { $ } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { button } from '../../ui/button.js';

const kan = d => !!d.vink && !d.bezig;
/** d = {vink, bezig} */
export function drawMee(d) {
  openSheet(`<h3 class="mq">${t('quiz.pagina.knop.doeMee')}</h3><p>${t('quiz.mee.naam')}</p>
    <label class="poort-vink"><input type="checkbox" id="q-akkoord"${d.vink ? ' checked' : ''}><span>${t('quiz.mee.vink')}</span></label>
    <p class="qregels"><button class="linkbtn" data-act="quizRegels">${t('quiz.regels')}</button></p>
    <div class="acts">${button({ label: t('quiz.pagina.knop.doeMee'), act: 'quizMeeJa', variant: 'pri', attrs: { 'aria-disabled': String(!kan(d)) } })}</div>`);
}
/** Na een tik op het vinkje: alleen de knop. */
export const zetMeeKnop = d => $('[data-act="quizMeeJa"]')?.setAttribute('aria-disabled', String(!kan(d)));
