// De uitleg achter 'Stuur je film in' (sheet `talent`), en wat Ontdek toont als er nog geen inhoud is.
import { zetHtml } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { openScherm } from '../../ui/scherm.js';
import { sectieKop, titelBalk } from '../../ui/balk.js';
import { mascotte } from '../../ui/mascotte.js';
import { stuurIn } from './delen.js';

/** Zonder bron (bron.js): een korte pagina met alleen de knop om je film in te sturen. */
export const viewLeeg = m => zetHtml(m, `${titelBalk(t('ontdek.titel'))}<div class="empty">${mascotte({ staat: 'rust' })}<b>${t('ontdek.leeg')}</b>${t('ontdek.leegUitleg')}</div>${stuurIn()}`);

export function drawTalent() {
  const li = k => `<ul class="tlist">${t('ontdek.talentSheet.' + k).split('|').map(x => `<li>${x}</li>`).join('')}</ul>`;
  openScherm({ titel: t('ontdek.talent') }, `<p class="small">${t('ontdek.talentSheet.sub')}</p>
  ${sectieKop(t('ontdek.talentSheet.krijgKop'))}${li('krijg')}
  ${sectieKop(t('ontdek.talentSheet.vraagKop'))}${li('vraag')}
  <p class="small">${t('ontdek.talentSheet.binnenkort')}</p>`, { smal: true });
}
