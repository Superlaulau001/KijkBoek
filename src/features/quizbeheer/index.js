// Feature quizbeheer (flags.quizBeheer): Laurens zet hier elke week de filmquiz klaar, kijkt hem na en stuurt de kaartjes. Alleen voor een beheerder; de
// server controleert dat bij elk verzoek zelf. Hoe de quiz in elkaar zit: docs/ontwerp/quiz/techniek.md. Vragen laten maken: docs/quizvragen-maken.md.
import './style.css';
import { $ } from '../../core/dom.js';
import { opNavigatie, registerSheet } from '../../core/router.js';
import { registerActions } from '../../core/actions.js';
import { keepTop, show, topS } from '../../core/sheets.js';
import { addTexts } from '../../core/i18n/index.js';
import { bijUitloggen } from '../../core/sessie.js';
import { opOnline, opVoorgrond } from '../../core/levensloop.js';
import { zetAan, zegAf } from '../../core/gedeeld/quizbeheer.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { vergeetBeheer } from './logic.js';
import { vergeetVragen } from './vragen.js';
import { vergeetFilms } from './films.js';
import { plaatjesOpnieuw, vergeetPlaatjes } from './kaartje.js';
import { drawQuizBeheer, quizBlok } from './overzicht-screen.js';
import { drawQuizWeek, drawTijd } from './week-screen.js';
import { drawFilms } from './films-screen.js';
import { drawPlak, drawVragen } from './vragen-screen.js';
import { drawVraag } from './vraag-screen.js';
import { drawNakijk, drawSpeler, drawSpelers } from './uitslag-screen.js';
import { doe, isTop, ververs, wek } from './doen.js';
import './week-actions.js';
import { allesAlsnog } from './vragen-actions.js';
import { vergeetKeuze } from './prijs-actions.js';

addTexts('nl', nl, 'quizbeheer'); addTexts('en', en, 'quizbeheer');
bijUitloggen(() => { vergeetVragen(); vergeetFilms(); vergeetKeuze(); vergeetPlaatjes(); vergeetBeheer() });
registerSettingsPart('acties', quizBlok);
registerSheet('quizBeheer', drawQuizBeheer); registerSheet('quizWeek', drawQuizWeek); registerSheet('qbTijd', drawTijd);
registerSheet('qbFilms', drawFilms); registerSheet('qbVragen', drawVragen); registerSheet('qbVraag', drawVraag); registerSheet('qbPlak', drawPlak);
registerSheet('qbSpelers', drawSpelers); registerSheet('qbSpeler', drawSpeler); registerSheet('qbNakijk', drawNakijk);

registerActions({
  qbOpen() { show({ k: 'quizBeheer' }); ververs() },
  qbLaad() { plaatjesOpnieuw(); ververs() },
  qbOud() { const d = topS(); if (isTop('quizBeheer')) { d.oud = !d.oud; keepTop() } },
  qbOverslaan() { const d = topS(); if (isTop('quizBeheer')) { d.overslaan = !d.overslaan; keepTop() } }
}, { account: 'profiel' });

$('#panel').addEventListener('change', e => {
  const d = topS(), el = e.target; if (d?.k !== 'quizBeheer') return;
  const wil = el.checked, terug = r => { if (!r || r.fout) el.checked = !wil };   // het lukte niet, of er liep al iets: de schakelaar weer zoals het is
  if (el.id === 'qb-aan') doe(d, 'aan', () => zetAan(wil)).then(terug);
  if (el.dataset.qbDoor) doe(d, 'door', () => zegAf(el.dataset.qbDoor, !wil)).then(terug);
});

opNavigatie(wek);
/** Terug in de app, of weer internet: eerst kijken wat er veranderd is, en dan versturen wat nog niet bewaard was. */
async function weer() { plaatjesOpnieuw(); await ververs(); allesAlsnog() }
opVoorgrond(weer); opOnline(weer);
