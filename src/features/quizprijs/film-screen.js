// Het venster 'quizFilm': een film uitzoeken voor op het kaartje. desc: {gesprek, welke: 1 of 2, q, op: wanneer het in beeld kwam}. Een tik = kiezen, en meteen
// terug naar het kaartje. Alleen tekenen; welke films het zijn: filmkeuze.js.
import { esc } from '../../core/format.js';
import { $, zetHtml } from '../../core/dom.js';
import { openSheet } from '../../core/sheets.js';
import { zeg } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { kopBalk, sectieKop } from '../../ui/balk.js';
import { button } from '../../ui/button.js';
import { zoekVeld } from '../chat/nieuw-screen.js';
import { bigPoster } from '../film/parts.js';
import { filmkeuze } from './filmkeuze.js';

const tp = (k, v) => t('quizprijs.' + k, v);
const film = f => `<button data-qp-kies="${f.id}" aria-pressed="${f.aan}">${bigPoster(f.id, f.t)}<span class="vo">${esc(f.t)}${f.jaar ? ' ' + esc(f.jaar) : ''}</span></button>`;
const ZIN = { laden: () => t('ui.laden'), niets: () => tp('nietGevonden'), dubbel: () => tp('staatErAl'), fout: () => tp('laadfout.anders'), offline: () => tp('laadfout.offline') };

function inhoud(d) {
  const { stand, films, oud } = filmkeuze(d);
  if (films.length) return `${stand === 'draait' ? sectieKop(tp('nuTeZien')) : ''}<div class="qpfilms${oud ? ' verouderd' : ''}">${films.map(film).join('')}</div>`;
  if (stand === 'begin') return '';   // het zoekveld erboven zegt al wat je doet
  return `<p class="qpzin" role="status">${ZIN[stand]()}</p>${['fout', 'offline'].includes(stand) ? button({ label: tp('opnieuw'), act: 'qpFilmsWeer' }) : ''}`;
}
export function zetFilms(d) {
  const el = $('#qp-films'); if (!el || !zetHtml(el, inhoud(d))) return;
  const { stand, films, oud } = filmkeuze(d);
  zeg(stand === 'gevonden' && !oud ? t('zoeken.gevonden', { n: films.length }) : '');   // leeg: een aantal dat nog moest komen, geldt niet meer. De rest zegt de regel zelf (role=status)
}
export function drawFilms(d) {
  openSheet(`${kopBalk({ titel: tp(d.welke === 2 ? 'tweede' : 'vraag.film') })}<div class="kiesvak">${zoekVeld('qp-zoek', tp('zoekFilm'), d.q)}<div id="qp-films">${inhoud(d)}</div></div>`, { kaal: true, smal: true });
  d.op = performance.now();
}
