// Een korte melding in Zoeken, met rechts een knop als je er iets aan kunt doen.
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';

export const melding = (tekst, act, knop = 'zoeken.opnieuw') => `<div class="zfout"><span>${esc(tekst)}</span>${act ? `<button data-act="${act}">${t(knop)}</button>` : ''}</div>`;
