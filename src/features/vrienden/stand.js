// Een deel van Vrienden zonder inhoud: leeg, aan het laden of een fout. Overal hetzelfde.
import { t } from '../../core/i18n/index.js';
import { button } from '../../ui/button.js';
import { mascotte } from '../../ui/mascotte.js';

const LAADFOUTEN = ['offline', 'server', 'niet-beschikbaar', 'geen-profiel', 'te-veel-gezocht'];
/** Waarom ophalen (of weghalen) niet lukte, in een zin. */
export const laadFout = f => t('vrienden.echt.fout.' + (LAADFOUTEN.includes(f) ? f : 'onbekend'));

/** Een leeg deel: het maatje, een korte zin, een uitleg en een knop. */
export const leegHtml = ({ staat = 'rust', kop: k, tekst = '', knop = '' }) => `<div class="vleeg">${mascotte({ staat, maat: 132, klasse: 'vmaatje' })}<p><b>${k}</b></p>${tekst ? `<p>${tekst}</p>` : ''}${knop}</div>`;
/** Zonder profiel kan niemand je vinden: eerst een profiel maken. */
export const geenProfiel = () => leegHtml({ kop: t('vrienden.echt.geenProfielKop'), tekst: t('vrienden.echt.geenProfiel'), knop: button({ label: t('vrienden.echt.profielMaken'), act: 'profielMaken', variant: 'pri' }) });
/** Laden of een fout, voor elk deel hetzelfde. act = wat 'Opnieuw' doet. Leeg als er niets aan de hand is. */
export function standHtml(s, foutTekst, act) {
  if (s.stand === 'laden') return `<p class="vstand" role="status">${t('ui.laden')}</p>`;
  return s.stand === 'fout' ? `<div class="vstand"><p>${foutTekst(s.fout)}</p>${button({ label: t('vrienden.echt.opnieuw'), act })}</div>` : '';
}
