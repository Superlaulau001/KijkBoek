// Je kijklijst: wat je nog wilt zien. Hij staat vooraan bij je lijsten (Profiel, onderdeel Lijsten).
import { S } from '../../core/shell.js';
import { titelVan } from '../../core/films.js';
import { onderwegHtml } from '../../core/onderweg.js';
import { vensterHtml } from '../../core/venster.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { mascotte } from '../../ui/mascotte.js';
import { openScherm } from '../../ui/scherm.js';
import { afficheKnop } from '../film/parts.js';
import { heleKijklijst, hasServices, watchSorted, dienstenOnbekend, haalOp } from './logic.js';

const leeg = (kop, uitleg) => `<div class="empty">${mascotte({ staat: 'slapen' })}<b>${t(kop)}</b>${t(uitleg)}</div>`;
function inhoud(films) {
  const serv = hasServices(), wacht = dienstenOnbekend();
  const kies = S.onMine && !serv ? `<div class="notice"><span>${t('kijklijst.kiesDiensten')}</span><button data-act="services">${t('kijklijst.kiezen')}</button></div>` : '';
  return `<button class="btn pri kpick" data-act="pick">${svg('dice', 2)}${t('kijklijst.watKijken')}</button>
  <div class="kregel"><label class="switch mini" aria-label="${t('kijklijst.mijnDienstenLabel')}"><b>${t('kijklijst.mijnDiensten')}</b><input type="checkbox" id="onmine"${S.onMine ? ' checked' : ''}><span class="sw"></span></label></div>${kies}`
    + (films.length ? vensterHtml('kijklijst', films, d => afficheKnop(d.id, titelVan(d), { custom: d.custom }), { cls: 'drie wand' })
      : serv && wacht ? `<p class="small">${t(wacht)}</p>` : serv ? leeg('kijklijst.nietsOpDiensten', 'kijklijst.nietsOpDienstenUitleg') : '')
    + (serv ? `<p class="src">${t('kijklijst.bron')}</p>` : '');
}
/** Venster 'kijklijst': posters naast elkaar, net als een eigen lijst. */
export function drawKijklijst() {
  haalOp();
  const alle = heleKijklijst().length, films = watchSorted();
  openScherm({ titel: t('ui.kijklijst'), onder: t('lijsten.aantal', { n: films.length }) }, alle ? inhoud(films) : onderwegHtml() || leeg('kijklijst.leeg', 'kijklijst.leegUitleg'));
}

/** Kop boven een film die uit je kijklijst is gekozen. */
export const watchPickHeader = () => `<div class="pickhead"><span>${t('kijklijst.gekozen')}</span><button class="linkbtn" style="margin:0" data-act="pick">${t('kijklijst.andereKiezen')}</button></div>`;
