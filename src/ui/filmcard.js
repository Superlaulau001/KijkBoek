// Filmkaart met knop 'op kijklijst'. Wordt ook gebruikt om films te delen in de chat (fase 2).
import { esc } from '../core/format.js';
import { svg } from './icon.js';
import { t } from '../core/i18n/index.js';

export function filmCard({ id, posterHtml, title, opKijklijst }) {
  const lab = opKijklijst ? t('ui.opKijklijst') : t('ui.zetOpKijklijst');
  return `<div class="rec"><button data-open="${id}" style="text-align:left;width:100%">${posterHtml}<b>${esc(title)}</b></button><button class="addw${opKijklijst ? ' on' : ''}" data-wadd="${id}" aria-label="${lab}">${svg(opKijklijst ? 'check' : 'plus', 2.4)}</button></div>`;
}
