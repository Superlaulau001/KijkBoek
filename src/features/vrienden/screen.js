// De Vrienden-tab: vier knoppen (Activiteiten, Chat, Groepen, Ongelezen) en het gekozen deel.
import { zetHtml } from '../../core/dom.js';
import { S } from '../../core/shell.js';
import { t } from '../../core/i18n/index.js';
import { flags } from '../../flags.js';
import { DELEN, ietsNieuws } from './delen.js';
import { activiteitenHtml } from './activiteiten-screen.js';
import { chatDeel, ongelezenDeel } from '../chat/lijst-screen.js';
import { groepenDeel } from '../groepen/kaart-screen.js';

const DEEL = { act: activiteitenHtml, chat: chatDeel, groepen: groepenDeel, nieuw: ongelezenDeel };

const knop = d => `<button role="tab" data-soc="${d}" aria-selected="${S.soc === d}"><span>${t('vrienden.deel.' + d)}${d === 'nieuw' && ietsNieuws() ? `<i role="img" aria-label="${t('vrienden.ietsNieuws')}"></i>` : ''}</span></button>`;

export function viewVrienden(m) {
  const rij = m.querySelector('.vdelen'), opzij = rij ? rij.scrollLeft : 0;
  const nieuw = zetHtml(m, `<h1 class="vo">${t('tab.sociaal')}</h1><div class="vdelen hscroll" role="tablist" aria-label="${t('tab.sociaal')}">${DELEN.map(knop).join('')}</div>
    <div class="vdeel">${DEEL[S.soc]()}${flags.vrienden ? '' : `<p class="vvoorbeeld">${t('vrienden.voorbeeld')}</p>`}</div>`);
  if (nieuw && opzij) m.querySelector('.vdelen').scrollLeft = opzij;
}
