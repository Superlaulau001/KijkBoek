// De tabbalk onderin: alleen lijnsymbolen, met een streep boven de open tab. De namen (vertalingen tab.<id>) zijn het label voor VoiceOver.
import { svg } from './icon.js';
import { t } from '../core/i18n/index.js';

/** tabs: [{id, icon}], actief: id van de tab die oplicht. */
export function tabbarHtml(tabs, actief) {
  return tabs.map(({ id, icon }) => {
    const on = id === actief, l = t('tab.' + id);
    return `<button data-tab="${id}" class="${on ? 'on' : ''}" aria-label="${l}"${on ? ' aria-current="page"' : ''}>${svg(icon || id, 1.9)}</button>`;
  }).join('');
}
