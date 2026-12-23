// Onderdeel Kijklijst van Profiel: wat je nog wilt zien.
import { fmtDate } from '../../core/format.js';
import { S } from '../../core/shell.js';
import { vensterHtml } from '../../core/venster.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { mascotte } from '../../ui/mascotte.js';
import { filmRow } from '../film/parts.js';
import { heleKijklijst, hasServices, watchSorted, addedOn, dienstenOnbekend } from './logic.js';

const leeg = (kop, uitleg) => `<div class="empty">${mascotte({ staat: 'slapen' })}<b>${t(kop)}</b>${t(uitleg)}</div>`;
export function kijklijstDeel() {
  const alle = heleKijklijst().length; if (!alle) return leeg('kijklijst.leeg', 'kijklijst.leegUitleg');
  const w = watchSorted(), serv = hasServices(), wacht = dienstenOnbekend();
  const kies = S.onMine && !serv ? `<div class="notice"><span>${t('kijklijst.kiesDiensten')}</span><button data-act="services">${t('kijklijst.kiezen')}</button></div>` : '';
  return `<button class="btn pri kpick" data-act="pick">${svg('dice', 2)}${t('kijklijst.watKijken')}</button>
  <div class="kregel"><span>${t('profiel.films', { n: w.length })}</span><label class="switch mini" aria-label="${t('kijklijst.mijnDienstenLabel')}"><b>${t('kijklijst.mijnDiensten')}</b><input type="checkbox" id="onmine"${S.onMine ? ' checked' : ''}><span class="sw"></span></label></div>${kies}`
    + (w.length ? vensterHtml('kijklijst', w, d => filmRow({ id: d.id, t: d.t, custom: d.custom }, t('kijklijst.toegevoegdOp', { datum: fmtDate(addedOn(d)) }), { logos: true }), { tag: 'ul', cls: 'list' })
      : serv && wacht ? `<p class="small">${t(wacht)}</p>` : serv ? leeg('kijklijst.nietsOpDiensten', 'kijklijst.nietsOpDienstenUitleg') : '')
    + (serv ? `<p class="src">${t('kijklijst.bron')}</p>` : '');
}

/** Kop boven een film die uit je kijklijst is gekozen. */
export const watchPickHeader = () => `<div class="pickhead"><span>${t('kijklijst.gekozen')}</span><button class="linkbtn" style="margin:0" data-act="pick">${t('kijklijst.andereKiezen')}</button></div>`;
