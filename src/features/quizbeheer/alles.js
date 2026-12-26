// Alles van het quizbeheer: de schermen, de knoppen en de teksten. index.js haalt dit pas op als een beheerder Instellingen opent, of als er nog iets naar de
// server moet.
import './style.css';
import { $ } from '../../core/dom.js';
import { opNavigatie, registerSheet } from '../../core/router.js';
import { registerActions } from '../../core/actions.js';
import { keepTop, show, topS } from '../../core/sheets.js';
import { addTexts } from '../../core/i18n/index.js';
import { bijUitloggen } from '../../core/sessie.js';
import { opOnline, opVoorgrond } from '../../core/levensloop.js';
import { zetAan, zegAf } from '../../core/gedeeld/quizbeheer.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { vergeetBeheer } from './logic.js';
import { vergeetVragen } from './vragen.js';
import { vergeetFilms } from './films.js';
import { plaatjesOpnieuw, vergeetPlaatjes } from './kaartje.js';
import { drawQuizBeheer } from './overzicht-screen.js';
import { drawQuizWeek, drawTijd } from './week-screen.js';
import { drawFilms } from './films-screen.js';
import { drawPlak, drawVragen, zetProef } from './vragen-screen.js';
import { drawVraag } from './vraag-screen.js';
import { drawNakijk, drawSpeler, drawSpelers } from './uitslag-screen.js';
import { doe, isTop, ververs, wek } from './doen.js';
import { openProef } from '../quiz/spelen.js';
import './week-actions.js';
import { allesAlsnog, waaromHier } from './vragen-actions.js';
import { vergeetKeuze } from './prijs-actions.js';
import { vergeetPost } from './praten.js';
export { quizBlok } from './overzicht-screen.js';
export { allesAlsnog, waaromHier };

addTexts('nl', nl, 'quizbeheer'); addTexts('en', en, 'quizbeheer');
bijUitloggen(() => { vergeetVragen(); vergeetFilms(); vergeetKeuze(); vergeetPost(); vergeetPlaatjes(); vergeetBeheer() });
registerSheet('quizBeheer', drawQuizBeheer); registerSheet('quizWeek', drawQuizWeek); registerSheet('qbTijd', drawTijd);
registerSheet('qbFilms', drawFilms); registerSheet('qbVragen', drawVragen); registerSheet('qbVraag', drawVraag); registerSheet('qbPlak', drawPlak);
zetProef(openProef);
registerSheet('qbSpelers', drawSpelers); registerSheet('qbSpeler', drawSpeler); registerSheet('qbNakijk', drawNakijk);

registerActions({
  qbOpen() { show({ k: 'quizBeheer' }); weer() },
  qbLaad: () => { weer() },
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
/** Het beheer open je net, je bent terug in de app, of er is weer internet: eerst kijken wat er veranderd is, en dan versturen wat nog niet bewaard was. */
async function weer() { plaatjesOpnieuw(); await ververs(); allesAlsnog() }
opVoorgrond(weer); opOnline(weer);
