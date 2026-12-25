// De balk van de voorbeeldquiz, onderaan de quizpagina: hoe laat het is in het voorbeeld, en een knop naar het volgende moment van de week.
import { registerActions } from '../../../core/actions.js';
import { $ } from '../../../core/dom.js';
import { fmtDatum, fmtKlok, t } from '../../../core/i18n/index.js';
import { doeAlsofGewonnen, kanWinnen, nu, volgendMoment } from './bron.js';

registerActions({ quizVerder: volgendMoment, quizWon: doeAlsofGewonnen }, { account: 'vrienden' });

// op een smalle telefoon komt het moment onder 'Voorbeeld:', nooit in tweeën
const nuTekst = () => t('quiz.demo.balk', { w: t('quiz.dag.tot', { d: fmtDatum(nu(), { weekday: 'long' }), k: fmtKlok(nu()) }).replace(/ /g, '\u00a0') });
/** 'Volgende moment' staat altijd rechtsonder: anders kwam 'Win' onder je duim terwijl je doortikt. Winnen kan ook zonder te spelen: zo zie je wat de winnaar ziet
 *  zonder steeds vier minuten te hoeven quizzen. */
const knop = (act, wat) => `<button data-act="${act}">${t('quiz.demo.' + wat)}</button>`;
export const voorbeeldBalk = () => `<div class="qdemo"><p></p>${kanWinnen() ? knop('quizWon', 'won') : ''}${knop('quizVerder', 'verder')}</div>`;
/** Hoe laat het is in het voorbeeld. Los van de html: anders werd de knop elke minuut vervangen, ook als je er net op tikt. */
export function zetBalk() { const p = $('.qdemo p'), tekst = nuTekst(); if (p && p.textContent !== tekst) p.textContent = tekst }
