// Het proefbalkje rechtsboven, alleen op de testserver: spring naar een moment van de avond, dan hoef je geen kwartier te wachten.
import { registerAttrs } from '../../../core/actions.js';
import { t } from '../../../core/i18n/index.js';
import { FILM, OPEN } from '../klok.js';

/** De momenten, in seconden na de begintijd (negatief = ervoor). */
export const momenten = duur => ({ dicht: -OPEN - 300, open: -OPEN, bijna: -60, begin: -5, bezig: 240, einde: FILM + duur - 20 });

/** naar(begin) zet de begintijd (ms). */
export function maakProef(vak, film, naar) {
  const lijst = momenten(film.duur), T = sleutel => t('bioscoopavond.' + sleutel);
  vak.insertAdjacentHTML('beforeend', `<div class="bproef" role="group" aria-label="${T('proefbalk')}"><span aria-hidden="true">${T('proefbalk')}</span>${Object.keys(lijst).map(k => `<button data-proef="${k}">${T('moment.' + k)}</button>`).join('')}</div>`);
  registerAttrs({ proef: (el, e, k) => naar(Date.now() - lijst[k] * 1000) });
}
