// De tabbalk onderin. Labels komen uit de vertalingen (tab.<id>).
import { svg } from './icon.js';
import { t } from '../core/i18n/index.js';

/** tabs: [{id, icon}], actief: id van de tab die oplicht. */
export function tabbarHtml(tabs, actief) {
  return tabs.map(({ id, icon }) => {
    const on = id === actief, l = t('tab.' + id);
    return `<button data-tab="${id}" class="${on ? 'on' : ''}" aria-label="${l}"${on ? ' aria-current="page"' : ''}><span class="ic">${svg(icon || id, on ? 2.2 : 1.8)}</span><span>${l}</span></button>`;
  }).join('');
}
