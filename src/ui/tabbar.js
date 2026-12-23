// De tabbalk onderin: alleen lijnsymbolen, met een streep boven de open tab. De namen (vertalingen tab.<id>) zijn het label voor VoiceOver.
// Op een groot scherm staat hij links, met de naam van de app erboven en de namen erbij (styles/groot.css).
import { svg } from './icon.js';
import { t } from '../core/i18n/index.js';
import { APP_NAME } from '../app.config.js';

/** De naam van de app, met het pauzeteken los van de rest: op een tablet is er alleen plek voor de twee blokjes. Alleen beeld, want Start staat er vlak onder. */
const merk = () => `<button class="merk" data-tab="zoek" tabindex="-1" aria-hidden="true">${APP_NAME.split('ll').map(deel => `<span>${deel}</span>`).join('<i>l</i><i>l</i>')}</button>`;

/** tabs: [{id, icon}], actief: id van de tab die oplicht. inloggen = er kijkt iemand rond zonder account: op een groot scherm staat 'Inloggen' dan
 *  onderin het menu (op een telefoon is daar geen plek, en staat het bovenaan Start). */
export function tabbarHtml(tabs, actief, { inloggen = false } = {}) {
  return merk() + tabs.map(({ id, icon }) => {
    const on = id === actief, l = t('tab.' + id);
    return `<button data-tab="${id}" class="${on ? 'on' : ''}" aria-label="${l}"${on ? ' aria-current="page"' : ''}>${svg(icon || id, 1.9)}<span aria-hidden="true">${l}</span></button>`;
  }).join('') + (inloggen ? `<button class="tinlog" data-naar-poort="inloggen">${t('ui.inloggen')}</button>` : '');
}
