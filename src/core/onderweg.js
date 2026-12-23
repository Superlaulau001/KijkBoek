// Je films staan in je account, maar nog niet op dit toestel (store/binnen.js). Dan klopt 'Nog geen films' niet. Zolang het ophalen bezig is of niet lukt,
// zeggen Start en Profiel dat, met een knop om het nog eens te proberen.
import { t } from './i18n/index.js';
import { store } from './store/index.js';
import { registerActions } from './actions.js';
import { button } from '../ui/button.js';

let getikt = false;   // na een tik op de knop meteen iets laten zien; anders pas na een tel (ui.css), want meestal is het zo klaar
/** → html, of '' als alles hier al eens is opgehaald. Alleen vragen als er niets te laten zien is. */
export function onderwegHtml() {
  const stand = store.nogOphalen(); if (!stand) return '';
  const mis = stand === 'mislukt', zin = 'ui.onderweg.' + stand; if (mis) getikt = false;
  return `<div class="empty ${mis ? 'storing' : getikt ? '' : 'onderweg'}" role="status"><b>${t(zin + '.titel')}</b>${t(zin + '.uitleg')}${mis ? button({ label: t('ui.opnieuwProberen'), act: 'haalfilms', variant: 'pri' }) : ''}</div>`;
}
registerActions({ haalfilms: () => { getikt = true; store.haalOpnieuw() } });
