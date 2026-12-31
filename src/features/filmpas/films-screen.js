// Je vier films: hoe ze op de pas staan, en het venster 'pasFilm' waarin je er een uitzoekt. Een tik = kiezen, en meteen terug naar je pas. Alleen tekenen; welke films het
// zijn: films.js.
import { $, zetHtml } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { zeg } from '../../core/toast.js';
import { kopBalk, sectieKop } from '../../ui/balk.js';
import { pasFilm } from '../../ui/pas.js';
import { zoekVeld } from '../chat/nieuw-screen.js';
import { bigPoster, phHtml } from '../film/parts.js';
import { melding } from '../zoeken/melding.js';
import { keuze, plekken } from './films.js';

const tp = (k, v) => t('filmpas.' + k, v);
/** De vier plekken op een open pas: een tik op een film haalt hem eraf, een tik op een plus kiest er een. */
export const pasFilms = () => plekken().map(f => (!f ? pasFilm({ naam: tp('kies'), attr: 'data-act="pasKies"' })
  : pasFilm({ naam: tp('weghalen', { titel: f.titel }), attr: `data-pas-film="${esc(f.id)}"`, beeld: f.custom ? phHtml(f.titel, false) : bigPoster(f.id, f.titel) })));

const raster = films => `<div class="fkgrid">${films.map(f => `<button data-pas-nieuw="${f.id}">${bigPoster(f.id, f.t)}<span class="vo">${esc(f.t)}</span></button>`).join('')}</div>`;
const zin = tekst => `<p class="nleeg" role="status">${tekst}</p>`;
const MIS = { offline: () => zin(t('chat.zoekOffline')), uit: () => zin(t('zoeken.sleutelWerktNiet')), fout: () => `<div role="status">${melding(t('zoeken.zoekFout'), 'pasZoekWeer')}</div>` };
const ZIN = { dubbel: () => tp('kiezer.dubbel'), niets: () => t('zoeken.nietsGevondenKort'), zoekt: () => t('zoeken.zoeken') };
function inhoud(d) {
  const { stand, films, oud, mis } = keuze(d), waarom = mis ? MIS[mis]() : '';
  if (stand === 'leeg') return `<p class="nleeg">${tp('kiezer.leeg')}</p>`;
  if (stand === 'sterren' || stand === 'gezien') return sectieKop(stand === 'gezien' ? t('chat.laatstGezien') : tp('kiezer.sterren')) + raster(films);
  if (films.length) return `<div class="fpgevonden${oud ? ' verouderd' : ''}">${raster(films)}</div>${waarom}`;
  return waarom || zin(ZIN[stand]());
}
/** Tijdens het typen verandert alleen de lijst: het veld en het toetsenbord blijven staan. */
export function zetKeuze(d) {
  const el = $('#fp-films'); if (!el || !zetHtml(el, inhoud(d))) return;
  const { stand, films, oud } = keuze(d); zeg(stand === 'gevonden' && !oud ? t('zoeken.gevonden', { n: films.length }) : '');
}
export function drawPasFilm(d) {
  openSheet(`${kopBalk({ titel: tp('kies') })}<div class="kiesvak">${zoekVeld('fp-zoek', t('chat.zoekFilm'), d.q)}<div id="fp-films">${inhoud(d)}</div></div>`, { kaal: true, smal: true });
}
