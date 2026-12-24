// Het venster 'Doe mee', alleen de eerste keer: dat anderen je naam zien, je leeftijd en de spelregels. Alleen tekenen; wat de knoppen doen staat in meedoen.js.
import { $ } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { button } from '../../ui/button.js';

/** d = {vink, bezig}. De html is altijd dezelfde: het vinkje en de knop worden er los op gezet, dus ze worden nooit vervangen terwijl je tikt. */
export function drawMee(d) {
  openSheet(`<h3 class="mq">${t('quiz.pagina.knop.doeMee')}</h3><p>${t('quiz.mee.naam')}</p>
    <label class="poort-vink qvink"><input type="checkbox" id="q-akkoord"><span>${t('quiz.mee.vink')}</span></label>
    <button class="linkbtn qlees" data-act="quizRegels">${t('quiz.mee.lees')}</button>
    <div class="acts">${button({ label: t('quiz.pagina.knop.doeMee'), act: 'quizMeeJa', variant: 'pri qmeeja', attrs: { 'aria-disabled': 'true' } })}</div>`);
  const vink = $('#q-akkoord'); if (vink) vink.checked = !!d.vink;
  zetMeeKnop(d);
}
/** De knop gaat pas aan met het vinkje, en rust zolang je aanmelding onderweg is. */
export function zetMeeKnop(d) {
  const k = $('[data-act="quizMeeJa"]'); if (!k) return;
  k.setAttribute('aria-disabled', String(!d.vink || !!d.bezig)); k.setAttribute('aria-busy', String(!!d.bezig));
}
// Tik je op de knop terwijl hij nog uit staat, dan wijst hij naar het vinkje: dat licht op en geeft een klein duwtje. (De focus gaat er ook heen, meedoen.js.)
$('#panel').addEventListener('click', e => {
  const vink = e.target.closest?.('.qmeeja[aria-disabled="true"]:not([aria-busy="true"])') && $('.qvink'); if (!vink) return;
  vink.classList.remove('wijs'); void vink.offsetWidth; vink.classList.add('wijs');   // opnieuw beginnen als je nog een keer tikt
});
