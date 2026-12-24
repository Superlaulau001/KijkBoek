// De kaart bij een bericht van Fillem in de chat (b.kaart): 'uitslag' in de quizgroep; 'gewonnen', 'doorgegeven' en 'kaartjes' in het gesprek met de winnaar.
// (Eerste versie: alleen de tekst.)
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';

const SOORTEN = ['uitslag', 'gewonnen', 'doorgegeven', 'kaartjes'];
/** b = het bericht, gesprek = het id van het gesprek. → HTML, of '' voor een soort die deze versie van de app niet kent */
export const kaartHtml = (b, gesprek) => (SOORTEN.includes(b.kaart) ? `<div class="qpkaart" data-gesprek-van="${esc(gesprek)}"><p>${t('quizprijs.' + b.kaart)}</p></div>` : '');
/** Eén regel in de lijst met gesprekken. */
export const kaartRegel = b => (SOORTEN.includes(b.kaart) ? t('quizprijs.lijst.' + b.kaart) : '');
