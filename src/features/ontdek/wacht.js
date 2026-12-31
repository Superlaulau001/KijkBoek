// Ontdek terwijl de makers nog onderweg zijn (bron.js): lege vakken in dezelfde maten. Lukt het ophalen niet, dan een melding met een knop; de app probeert
// het ook zelf opnieuw (actions.js).
import { zetHtml } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { titelBalk } from '../../ui/balk.js';
import { button } from '../../ui/button.js';
import { openScherm } from '../../ui/scherm.js';
import { lukteNiet } from './bron.js';
import { plaats } from './banen.js';

const VAK = '<span class="po"></span>', BANEN = 3;
const vakken = () => `<div class="mkwacht" role="status" aria-label="${t('ui.laden')}"><div class="foto skelet" aria-hidden="true">${VAK}</div>
  <div class="mkbanen" aria-hidden="true"><span class="skelet-regel"></span><ul>${Array.from({ length: BANEN }, (_, i) => `<li class="${plaats(i, BANEN)}"><div class="baan skelet">${VAK}</div></li>`).join('')}</ul></div></div>`;
const melding = () => `<div class="empty"><b>${t('ontdek.mis')}</b>${t('ontdek.misUitleg')}${button({ label: t('ui.opnieuwProberen'), act: 'ontdekWeer', variant: 'pri' })}</div>`;

const wacht = () => (lukteNiet() ? melding() : vakken());
export const viewWacht = sec => zetHtml(sec, titelBalk(t('ontdek.titel')) + wacht());
/** De pagina van de maker van de week, als je er via een link meteen heen ging. */
export const drawWacht = () => openScherm({ titel: '' }, wacht());
