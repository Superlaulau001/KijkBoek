// Het menu van een film: komt van onder in beeld na een tik op de ronde knop (knop.js). Bovenaan gezien, favoriet en kijklijst; daaronder je review,
// lijsten en delen. Is de film gezien, dan staan de sterren erboven: het venster groeit omhoog, dus de knoppen blijven onder je vinger staan.
// Wat een tik doet staat in menu-actions.js, delen.js en lijsten/actions.js.
import { $, zetHtml, vergeetHtml } from '../../core/dom.js';
import { esc, fmtR, fmtDate, today } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { isBezoeker } from '../../core/bezoek.js';
import { svg } from '../../ui/icon.js';
import { cur } from './logic.js';
import { menuBij, kanWeer } from './gezien.js';
import { sterrenInvoer } from './kijkbeurten.js';
import { paintStars } from './stars.js';
import { naarVriendKan } from './delen.js';
import { werkAchterBij } from './screen.js';

/** De regel onder de sterren: over welke kijkbeurt het gaat, of wat er gebeurt als je nog een keer op 'Gezien' tikt. */
function zegVan({ log, d, confirm }) {
  if (!log) return '';
  if (confirm === 'gezien') return t(log.rev ? 'film.menu.wegReview' : 'film.menu.weg');
  if (confirm === 'meer') return t('film.menu.vaker', { n: d.logs.length });
  if (!log.d) return t('film.menu.zonderDag');
  return log.d === today() ? t('film.menu.vandaag') : t(d.logs.length > 1 ? 'film.menu.laatst' : 'film.menu.op', { datum: fmtDate(log.d) });
}

const aan = c => ({ gezien: !!c.log, fav: !!c.d.fav, watch: !!c.d.watch });
const vak = (c, act, icoon, tekst) => `<button class="fmvak" data-act="${act}" aria-pressed="${aan(c)[act]}">${svg(icoon, act === 'gezien' ? 2.2 : 1.9)}<span>${tekst}</span></button>`;
const rij = (wat, icoon, tekst) => `<button class="fmrij" ${wat}>${svg(icoon)}<span>${tekst}</span></button>`;
const rijenHtml = c => (kanWeer(c) ? rij('data-act="weer"', 'rw', t('film.weerGezien')) : '')
  + rij('data-act="menuReview"', 'pen', t(c.log?.rev ? 'film.menu.pasReview' : 'film.menu.review')) + rij(`data-lpick="${c.f.id}"`, 'lists', t('film.menu.lijst'));

export function drawMenu() {
  const c = cur(); menuBij(c); const zeg = zegVan(c);
  openSheet(`<div class="fmenu${c.log ? ' gezien' : ''}"><h2 class="vo">${esc(c.f.t)}</h2>
  <div class="fmster"><div><p class="fmgetal" aria-hidden="true"><b id="sval" data-leeg="${t('film.hoeveelSterren')}">${c.rt ? fmtR(c.rt) : ''}</b></p>${sterrenInvoer(c.rt)}<p class="fmzeg" aria-hidden="true">${zeg}</p></div></div>
  <p class="vo" id="fmstem" aria-live="polite">${zeg}</p>
  <div class="strook"><div class="fmvakken">${vak(c, 'gezien', 'check', t('film.gezien'))}${vak(c, 'fav', 'heart', t('film.favoriet'))}${vak(c, 'watch', 'kijk', t('ui.kijklijst'))}</div></div>
  ${isBezoeker() ? `<p class="fmzeg">${t('bezoek.film')}</p>` : ''}<div class="fmrijen">${rijenHtml(c)}</div>
  <div class="fmdeel">${naarVriendKan(c.f) ? `<button data-act="naarVriend">${svg('vliegtuig')}<span>${t('film.menu.vriend')}</span></button>` : ''}<button data-act="verhaal">${svg('verhaal')}<span>${t('film.menu.verhaal')}</span></button><button data-act="share">${svg('share')}<span>${t('film.delen')}</span></button></div>
  <button class="fmklaar" data-act="close">${t('film.klaar')}</button></div>`);
}

/** Na een tik in het menu: alleen aanzetten of uitzetten wat veranderde, zodat de sterren rustig in beeld schuiven. weg = de kijkbeurt is net weg. */
export function werkMenuBij(c, weg = false) {
  const m = $('#panel .fmenu'); if (!m || cur() !== c) return; menuBij(c);
  m.classList.toggle('gezien', !!c.log);
  for (const [act, ja] of Object.entries(aan(c))) $(`[data-act="${act}"]`, m).setAttribute('aria-pressed', ja);
  const zeg = zegVan(c), stem = $('#fmstem', m), hoor = weg ? t('film.kijkbeurtWeg') : c.log && !c.rt ? `${zeg}. ${t('film.hoeveelSterren')}` : zeg; if (stem.textContent !== hoor) stem.textContent = hoor;
  if (c.log) { paintStars(c.rt); $('.fmster .fmzeg', m).textContent = zeg }   // anders schuiven ze net weg: dan blijft staan wat er stond
  zetHtml($('.fmrijen', m), rijenHtml(c)); werkAchterBij(c.d);
  vergeetHtml($('#panel'));   // er is los in gewijzigd, dus een volgende keer tekenen vervangt alles
}
