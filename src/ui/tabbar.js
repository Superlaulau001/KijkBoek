// De tabbalk onderin: alleen lijnsymbolen, met een streep boven de open tab. De namen (vertalingen tab.<id>) zijn het label voor VoiceOver.
// Op een groot scherm staat hij links, met de naam van de app erboven en de namen erbij (styles/groot.css). Een link naar een andere pagina van de
// website (de bioscoopzaal) staat alleen daar: onderin een telefoon is er geen plek voor.
import { svg } from './icon.js';
import { t } from '../core/i18n/index.js';
import { APP_NAME } from '../app.config.js';

/** De naam van de app, met het pauzeteken los van de rest: op een tablet is er alleen plek voor de twee blokjes. Alleen beeld, want Start staat er vlak onder. */
function merk(href) {
  const attrs = 'class="merk" tabindex="-1" aria-hidden="true"', beeld = APP_NAME.split('ll').map(deel => `<span>${deel}</span>`).join('<i>l</i><i>l</i>');
  return href ? `<a href="${href}" ${attrs}>${beeld}</a>` : `<button data-tab="zoek" ${attrs}>${beeld}</button>`;
}

/** tabs: [{id, icon, href}], actief: id van de tab die oplicht. href = dit is een andere pagina, dus een echte link; sta je daar al, dan doet hij niets
 *  (anders begint die pagina opnieuw). inloggen = er kijkt iemand rond zonder account: op een groot scherm staat 'Inloggen' dan
 *  onderin het menu (op een telefoon is daar geen plek, en staat het bovenaan Start). */
export function tabbarHtml(tabs, actief, { inloggen = false } = {}) {
  return merk(tabs.find(x => x.id === 'zoek')?.href) + tabs.map(({ id, icon, href }) => {
    const on = id === actief, l = t('tab.' + id);
    const rest = `class="${on ? 'on' : ''}" aria-label="${l}"${on ? ' aria-current="page"' : ''}>${svg(icon || id, 1.9)}<span aria-hidden="true">${l}</span>`;
    return href ? `<a ${on ? 'role="link" aria-disabled="true"' : `href="${href}"`} ${rest}</a>` : `<button data-tab="${id}" ${rest}</button>`;
  }).join('') + (inloggen ? `<button class="tinlog" data-naar-poort="inloggen">${t('ui.inloggen')}</button>` : '');
}
