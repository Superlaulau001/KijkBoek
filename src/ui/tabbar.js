// De tabbalk onderin: alleen symbolen. De namen (vertalingen tab.<id>) zijn het label voor VoiceOver.
import { svg, vol } from './icon.js';
import { t } from '../core/i18n/index.js';

/** tabs: [{id, icon}], actief: id van de tab die oplicht. */
export function tabbarHtml(tabs, actief) {
  return tabs.map(({ id, icon }) => {
    const on = id === actief, l = t('tab.' + id);
    return `<button data-tab="${id}" class="${on ? 'on' : ''}" aria-label="${l}"${on ? ' aria-current="page"' : ''}>${vol(icon || id) || svg(icon || id, 2)}</button>`;
  }).join('');
}
