// Opstartmeting (alleen met flags.meten): het blok in Instellingen en het sheet met de metingen.
import { sectieKop } from '../../ui/balk.js';
import { t } from '../../core/i18n/index.js';
import { esc } from '../../core/format.js';
import { openScherm } from '../../ui/scherm.js';
import { button } from '../../ui/button.js';
import { alleMetingen, metingTekst, meetSeconden } from './logic.js';

/** Instellingen: kop, knop en uitleg. */
export const metingBlok = () => `${sectieKop(t('meting.kop'))}
  <div class="acts">${button({ label: t('meting.bekijken'), act: 'meting' })}</div>
  <p class="small">${t('meting.uitleg', { s: meetSeconden() })}</p>`;

/** Sheet 'meting': elke meting als platte tekst, en een knop om alles te delen. */
export function drawMeting() {
  const l = alleMetingen();
  openScherm({ titel: t('meting.titel') }, `<p class="small">${t('meting.sub')}</p>
  ${l.length ? l.map(m => `<pre class="meting">${esc(metingTekst(m))}</pre>`).join('') : `<p class="small">${t('meting.nogGeen')}</p>`}
  ${l.length ? `<div class="acts">${button({ label: t('meting.delen'), act: 'metingDelen', variant: 'pri' })}</div>` : ''}`, { smal: true });
}
