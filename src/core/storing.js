// Als er iets misgaat bij het openen: uitleg en een knop, in plaats van een spoel die eeuwig blijft staan of een app die leeg lijkt.
// En als één scherm niet getekend kan worden: een melding op die plek, terwijl de rest van de app gewoon werkt (shell.js, sheets.js).
import { $ } from './dom.js';
import { t } from './i18n/index.js';
import { registerActions } from './actions.js';
import { button } from '../ui/button.js';

/** Na zoveel tellen (van `tel` ms) uitleg geven. Alleen tellen als je de app ziet: op de achtergrond kan hij stilstaan. */
export const TRAAG = { na: 10, tel: 1000 };

/** soort: zie ui.storing in core/i18n (titel en uitleg). act: wat de knop doet. */
export const storingHtml = (soort, act) => `<div class="empty storing"><b>${t(`ui.storing.${soort}.titel`)}</b>${t(`ui.storing.${soort}.uitleg`)}${button({ label: t('ui.opnieuwProberen'), act, variant: 'pri' })}</div>`;

/** Over het hele scherm, ook over het openingsscherm. De knop laadt de app opnieuw. */
export function toonStoring(soort) {
  const el = $('#storing') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'storing' }));
  el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', t(`ui.storing.${soort}.titel`));
  el.innerHTML = storingHtml(soort, 'opnieuwladen');
}

/**
 * Bij het openen aanroepen. Duurt het te lang, dan komt er uitleg; gaat het daarna alsnog door, dan verdwijnt die vanzelf.
 * → klaar(soort): het openen is voorbij. Met soort: het lukte niet, en dat blijft staan tot je het opnieuw probeert.
 */
export function bewaakOpenen() {
  let n = 0;
  const klok = setInterval(() => { if (document.visibilityState !== 'hidden' && ++n >= TRAAG.na && !$('#storing')) toonStoring('traag') }, TRAAG.tel);
  return soort => { clearInterval(klok); if (soort) toonStoring(soort); else $('#storing')?.remove() };
}

registerActions({ opnieuwladen: () => location.reload() });
