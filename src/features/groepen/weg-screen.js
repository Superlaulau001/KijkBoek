// Er is geen groep om te tekenen: hij laadt nog, dat ging mis, of hij is er niet (meer). Voor de groep, het menu en de leden hetzelfde. Alleen tekenen.
import { openSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { kopBalk } from '../../ui/balk.js';
import { standHtml } from '../vrienden/stand.js';

const tk = (k, v) => t('groepen.' + k, v);
/** s = wat bron().groep(id) gaf, zonder groep erin. */
export function drawZonderGroep(s) {
  openSheet(`${kopBalk({ titel: tk('groep') })}${standHtml(s, f => tk('fout.' + f), 'groepOpnieuw') || `<p class="vstand">${tk('weg')}</p>`}`, { kaal: true, tabs: true, smal: true });
}
