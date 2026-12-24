// De balk van de voorbeeldquiz, onderaan de quizpagina: hoe laat het is in het voorbeeld, en een knop naar het volgende moment van de week.
import { registerActions } from '../../../core/actions.js';
import { $ } from '../../../core/dom.js';
import { fmtDatum, fmtKlok, t } from '../../../core/i18n/index.js';
import { doeAlsofGewonnen, kanWinnen, nu, volgendMoment } from './bron.js';

registerActions({ quizVerder: volgendMoment, quizWon: doeAlsofGewonnen }, { account: 'vrienden' });

// op een smalle telefoon komt het moment onder 'Voorbeeld:', nooit in tweeën
const nuTekst = () => t('quiz.demo.balk', { w: t('quiz.dag.tot', { d: fmtDatum(nu(), { weekday: 'long' }), k: fmtKlok(nu()) }).replace(/ /g, '\u00a0') });
export const voorbeeldBalk = () => `<div class="qdemo"><p></p><button data-act="quizVerder">${t('quiz.demo.verder')}</button>${kanWinnen() ? `<button data-act="quizWon">${t('quiz.demo.won')}</button>` : ''}</div>`;
/** Hoe laat het is in het voorbeeld. Los van de html: anders werd de knop elke minuut vervangen, ook als je er net op tikt. */
export function zetBalk() { const p = $('.qdemo p'), tekst = nuTekst(); if (p && p.textContent !== tekst) p.textContent = tekst }
