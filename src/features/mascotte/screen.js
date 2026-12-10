// Mascotte: het stuk in Instellingen waar je je maatje kiest. Elke knop toont dat ene maatje (vast figuur).
import { t } from '../../core/i18n/index.js';
import { mascotte } from '../../ui/mascotte.js';
import { maatjeKeuzes } from './logic.js';

export function maatjeKiezer() {
  return `<label class="lab">${t('mascotte.kop')}</label>
  <div class="maatjes">${maatjeKeuzes().map(o => `<button class="maatje${o.aan ? ' on' : ''}" data-maatje="${o.k}" aria-pressed="${o.aan}">${mascotte({ figuur: o.k })}<span>${t('mascotte.naam.' + o.k)}</span></button>`).join('')}</div>
  <p class="small">${t('mascotte.uitleg')}</p>`;
}
