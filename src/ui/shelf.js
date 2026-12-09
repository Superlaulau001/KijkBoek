// Plank: titel met een rij die horizontaal scrollt (Start, Ontdek).
// Een gesponsorde plank krijgt altijd het label 'Gesponsord' (alleen met flags.gesponsord).
import { esc } from '../core/format.js';
import { t } from '../core/i18n/index.js';

export function shelf({ title, itemsHtml, sponsored = false }) {
  if (!itemsHtml) return '';
  const label = sponsored ? ` <span class="label-gesponsord">${t('ui.gesponsord')}</span>` : '';
  return `<h2 class="sec">${esc(title)}${label}</h2><div class="hscroll shelf">${itemsHtml}</div>`;
}
