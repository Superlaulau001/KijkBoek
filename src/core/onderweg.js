// Je films staan in je account, maar nog niet op dit toestel (store/binnen.js). Dan klopt 'Nog geen films' niet. Zolang het ophalen bezig is of niet lukt,
// zeggen Start en Profiel dat, met een knop om het nog eens te proberen.
import { t } from './i18n/index.js';
import { $ } from './dom.js';
import { store } from './store/index.js';
import { registerActions } from './actions.js';
import { S, onRender } from './shell.js';
import { button } from '../ui/button.js';
import { mag, vrij } from '../ui/beweeg/basis.js';
import { gloed } from '../ui/beweeg/gloed.js';

let meteen = false;   // na een tik op de knop, of als je het al zag, staat het er meteen; anders pas na een tel (ui.css), want meestal is het zo klaar
/** → html, of '' als alles hier al eens is opgehaald. Alleen vragen als er niets te laten zien is. */
export function onderwegHtml() {
  const stand = store.nogOphalen(); if (!stand) { meteen = false; return '' }
  const mis = stand === 'mislukt', zin = 'ui.onderweg.' + stand; if (mis) meteen = false;
  return `<div class="empty ${mis ? 'storing' : meteen ? '' : 'onderweg'}" role="status"${mis ? '' : ' data-onderweg'}><b>${t(zin + '.titel')}</b>${t(zin + '.uitleg')}${mis ? button({ label: t('ui.opnieuwProberen'), act: 'haalfilms', variant: 'pri' }) : ''}</div>`;
}
registerActions({ haalfilms: () => { meteen = true; store.haalOpnieuw() } });

/* Zolang je dat ziet loopt er een gloed langs de rand van het scherm. Ligt er iets voor, ga je naar een andere tab, of zijn je films er, dan gaat hij uit. */
let klok = 0, uit = null;
function kijk() {
  const el = mag() && $(`#v-${S.tab} [data-onderweg]`);
  if (el && getComputedStyle(el).visibility === 'visible') meteen = true;
  if (el && meteen && vrij()) uit ??= gloed(); else { uit?.(); uit = null }
  if (el) klok = setTimeout(kijk, 200);
}
onRender(() => { clearTimeout(klok); klok = setTimeout(kijk) });
