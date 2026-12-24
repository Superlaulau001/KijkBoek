// De balk van de voorbeeldquiz, bovenaan de quizpagina: hoe laat het is in het voorbeeld, en een knop naar het volgende moment van de week.
import { registerActions } from '../../../core/actions.js';
import { fmtDatum, fmtKlok, t } from '../../../core/i18n/index.js';
import { button } from '../../../ui/button.js';
import { doeAlsofGewonnen, kanWinnen, nu, volgendMoment } from './bron.js';

registerActions({ quizVerder: volgendMoment, quizWon: doeAlsofGewonnen }, { account: 'vrienden' });

export const voorbeeldBalk = () => `<div class="qdemo"><p>${t('quiz.demo.balk', { w: t('quiz.dag.tot', { d: fmtDatum(nu(), { weekday: 'long' }), k: fmtKlok(nu()) }) })}</p>
  <div class="acts">${button({ label: t('quiz.demo.verder'), act: 'quizVerder' })}${kanWinnen() ? button({ label: t('quiz.demo.won'), act: 'quizWon' }) : ''}</div></div>`;
