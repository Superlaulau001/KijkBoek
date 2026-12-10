// Mascotte: de keuze in Instellingen, het keuzescherm bij de eerste start en (flags.mascottePlekken, om te testen)
// het maatje op Start en Cijfers. Tik op zo'n maatje = de volgende beweging (data-maatje-tik).
import { t } from '../../core/i18n/index.js';
import { flags } from '../../flags.js';
import { openSheet } from '../../core/sheets.js';
import { button } from '../../ui/button.js';
import { mascotte } from '../../ui/mascotte.js';
import { maatjeKeuzes, groet } from './logic.js';

const knoppen = () => maatjeKeuzes().map(o => `<button class="maatje${o.aan ? ' on' : ''}" data-maatje="${o.k}" aria-pressed="${o.aan}">${mascotte({ figuur: o.k })}<span>${t('mascotte.naam.' + o.k)}</span></button>`).join('');

export function maatjeKiezer() {
  return `<label class="lab">${t('mascotte.kop')}</label>
  <div class="maatjes">${knoppen()}</div>
  <p class="small">${t('mascotte.uitleg')}</p>`;
}

/** Sheet 'maatje-kies': het keuzescherm bij de eerste start. */
export function drawKies() {
  openSheet(`<div class="maatje-kies"><h2>${t('mascotte.kies.kop')}</h2><p>${t('mascotte.kies.uitleg')}</p>
  <div class="maatjes groot">${knoppen()}</div>
  ${button({ label: t('mascotte.kies.klaar'), act: 'maatjeKlaar', variant: 'pri' })}</div>`);
}

const tikbaar = (opt, maat) => `<button class="maatje-tik" data-maatje-tik aria-label="${t('mascotte.tik')}">${mascotte({ ...opt, maat })}</button>`;

/** Kaart bovenaan Start: het maatje zwaait één keer per keer dat de app open is. */
export function startGroet() {
  if (!flags.mascotte || !flags.mascottePlekken) return '';
  return `<div class="maatje-groet">${tikbaar({ actie: 'hallo', eenKeer: 'start-groet' }, 'var(--mascotte-groet)')}
  <p class="ballon"><b>${t('mascotte.' + groet())}</b>${t('mascotte.groet.vraag')}</p></div>`;
}

/** Regel bovenaan Cijfers: het maatje juicht één keer per keer dat de app open is. */
export function cijfersMaatje(n) {
  if (!flags.mascotte || !flags.mascottePlekken || !n) return '';
  return `<div class="maatje-groet klein">${tikbaar({ actie: 'juich', eenKeer: 'cijfers-juich' }, 'var(--mascotte-melding)')}
  <p class="ballon">${t('mascotte.cijfers', { n })}</p></div>`;
}
