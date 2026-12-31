// Het venster 'filmKies': een film uitzoeken (om te sturen, of voor een stemming). desc: {q, gesprek}. Een tik = meteen kiezen.
import { esc } from '../../core/format.js';
import { $, zetHtml } from '../../core/dom.js';
import { openSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { kopBalk, sectieKop } from '../../ui/balk.js';
import { bigPoster } from '../film/parts.js';
import { melding } from '../zoeken/melding.js';
import { titelStand } from '../zoeken/titels.js';
import { laatstGezien, opKijklijst, eigenTreffers } from './filmkies-logic.js';
import { zoekVeld } from './nieuw-screen.js';

const tk = (k, v) => t('chat.' + k, v);
const raster = films => `<div class="fkgrid">${films.map(f => `<button data-stuur-film="${f.id}">${bigPoster(f.id, f.t)}<span class="vo">${esc(f.t)}</span></button>`).join('')}</div>`;

function inhoud(d) {
  if (!d.q?.trim()) {
    const delen = [[laatstGezien(), t('chat.laatstGezien')], [opKijklijst(), tk('opKijklijst')]].filter(([f]) => f.length);
    return delen.length ? delen.map(([f, kop]) => sectieKop(kop) + raster(f)).join('') : `<p class="nleeg">${tk('zoekEenFilm')}</p>`;
  }
  const s = titelStand(d.q), films = eigenTreffers(d.q, s.films), mis = waarom(s);
  if (films.length) return `<div class="${s.oud ? 'verouderd' : ''}" style="margin-top:var(--ruimte-4)">${raster(films)}</div>${mis}`;
  return mis || zin(t(s.klaar ? 'zoeken.nietsGevondenKort' : 'zoeken.zoeken'));
}
const zin = tekst => `<p class="nleeg" role="status">${tekst}</p>`;
/** Er is niet overal gezocht: waarom, en een knop als opnieuw proberen kan helpen. Zonder deze regel denk je dat de film niet bestaat. Leeg als er niets aan de hand is. */
const waarom = s => (s.offline ? zin(tk('zoekOffline')) : s.uit ? zin(t('zoeken.sleutelWerktNiet')) : s.fout ? `<div role="status">${melding(t('zoeken.zoekFout'), 'filmsWeer')}</div>` : '');
export function zetFilmKies(d) { const el = $('#fk-uit'); if (el) zetHtml(el, inhoud(d)) }
export function drawFilmKies(d) {
  openSheet(`${kopBalk({ titel: tk('filmSturen') })}<div class="kiesvak">${zoekVeld('fk-zoek', tk('zoekFilm'), d.q)}<div id="fk-uit">${inhoud(d)}</div></div>`, { kaal: true, smal: true });
}
