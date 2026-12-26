// Er is geen groep om te tekenen: hij laadt nog, dat ging mis, je zit er niet meer in, of hij bestaat niet. Voor de groep, het menu en de leden hetzelfde. Alleen tekenen.
import { esc } from '../../core/format.js';
import { openSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { groepsTeken } from '../../ui/avatar.js';
import { kopBalk } from '../../ui/balk.js';
import { standHtml } from '../vrienden/stand.js';

const tk = (k, v) => t('groepen.' + k, v);
/** s = wat bron().groep(id) gaf, zonder groep erin. was: de groep zoals je hem kende, als je er niet meer in zit. */
export function drawZonderGroep(s) {
  const kop = s.was ? { teken: groepsTeken(s.was.leden, 44), titel: esc(maskeer(s.was.naam)) } : { titel: tk('groep') };
  openSheet(`${kopBalk(kop)}${standHtml(s, f => tk('fout.' + f), 'groepOpnieuw') || `<p class="vstand" role="status">${tk(s.was ? 'eruit' : 'weg')}</p>`}`, { kaal: true, tabs: true, smal: true });
}
