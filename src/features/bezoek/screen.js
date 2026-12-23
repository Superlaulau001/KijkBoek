// 'Daar heb je een account voor nodig': als korte vraag na een tik, en als uitleg op de plek van een tab of een venster.
import { CONTACT } from '../../app.config.js';
import { zetHtml } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { button } from '../../ui/button.js';
import { svg } from '../../ui/icon.js';
import { openScherm } from '../../ui/scherm.js';

/** Hier staat iets anders dan 'zo blijft alles bewaard'. */
const EIGEN_UITLEG = ['profiel', 'vrienden', 'melden'], ICOON = { profiel: 'profiel', vrienden: 'sociaal' };
const kop = wat => t('bezoek.kop.' + wat), uitleg = wat => t('bezoek.uitleg.' + (EIGEN_UITLEG.includes(wat) ? wat : 'gewoon'), { mail: CONTACT });
const knoppen = () => `<div class="bzknoppen">${button({ label: t('bezoek.maken'), variant: 'pri', attrs: { 'data-naar-poort': 'registreren' } })}
  ${button({ label: t('ui.inloggen'), attrs: { 'data-naar-poort': 'inloggen' } })}</div>`;

export const drawVraag = ({ wat }) => openSheet(`<h3 class="mq bzkop">${kop(wat)}</h3><p class="bzuitleg">${uitleg(wat)}</p>${knoppen()}
  <button class="linkbtn bzniet" data-act="close">${t('bezoek.nietNu')}</button>`);

const blok = wat => `<div class="bznodig">${ICOON[wat] ? svg(ICOON[wat], 1.4) : ''}<h2>${kop(wat)}</h2><p>${uitleg(wat)}</p>${knoppen()}`;
export const drawVenster = wat => openScherm({ titel: t('bezoek.titel') }, blok(wat) + '</div>', { smal: true });
/** m = het vak van de tab. Op Profiel ook de weg naar Instellingen: daar kies je de taal en staat wat er over de app te weten is. */
export const tekenPagina = (m, wat) => zetHtml(m, `<h1 class="vo">${t(wat === 'profiel' ? 'tab.profiel' : 'tab.sociaal')}</h1>${blok(wat)}${
  wat === 'profiel' ? `<button class="linkbtn" data-act="settings">${t('profiel.instellingen')}</button>` : ''}</div>`);
