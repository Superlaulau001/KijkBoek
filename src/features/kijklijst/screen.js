// Kijklijst-pagina (tab 'kijk', zonder knop in de tabbalk; je komt er via Cijfers).
import { fmtDate } from '../../core/format.js';
import { zetHtml } from '../../core/dom.js';
import { S } from '../../core/shell.js';
import { vensterHtml } from '../../core/venster.js';
import { t } from '../../core/i18n/index.js';
import { balk, balkRond, balkKnop } from '../../ui/balk.js';
import { filmRow } from '../film/parts.js';
import { listsRow } from '../lijsten/screen.js';
import { lists } from '../lijsten/logic.js';
import { watchCount, hasServices, watchSorted, addedOn, wantWatchMeta } from './logic.js';
import { mascotte } from '../../ui/mascotte.js';

export function viewWatch(m) {
  const nW = watchCount(), van = S.kijkFrom || 'browse';
  const kop = balk(balkRond('back', `data-tab="${van}"`, t('ui.terugNaar', { naam: t('tab.' + van) })) + (nW ? balkKnop('dice', 'data-act="pick"', t('kijklijst.watKijken')) : ''));
  const seg = kop + (lists().length ? listsRow() : '') + (nW ? `<div class="whead"><h2 class="sec">${t('kijklijst.omNogTeKijken')}</h2><label class="switch mini" aria-label="${t('kijklijst.mijnDienstenLabel')}"><b>${t('kijklijst.mijnDiensten')}</b><input type="checkbox" id="onmine"${S.onMine ? ' checked' : ''}><span class="sw"></span></label></div>` : `<h2 class="sec">${t('kijklijst.omNogTeKijken')}</h2>`);
  if (!nW) { zetHtml(m, seg + `<div class="empty" style="padding-top:28px">${mascotte({ staat: 'slapen' })}<b>${t('kijklijst.leeg')}</b>${t('kijklijst.leegUitleg')}</div>`); return }
  const w = watchSorted(), serv = hasServices();
  const note = S.onMine && !serv ? `<div class="notice"><span>${t('kijklijst.kiesDiensten')}</span><button data-act="services">${t('kijklijst.kiezen')}</button></div>` : '';
  zetHtml(m, seg + note + (w.length ? vensterHtml('kijklijst', w, d => filmRow({ id: d.id, t: d.t, custom: d.custom }, t('kijklijst.toegevoegdOp', { datum: fmtDate(addedOn(d)) }), { logos: true }), { tag: 'ul', cls: 'list' })
    : (serv ? `<div class="empty"><b>${t('kijklijst.nietsOpDiensten')}</b>${t('kijklijst.nietsOpDienstenUitleg')}</div>` : ''))
    + (serv ? `<p class="src">${t('kijklijst.bron')}</p>` : ''));
  wantWatchMeta();
}

/** Kop boven een film die uit je kijklijst is gekozen. */
export const watchPickHeader = () => `<div class="pickhead"><span>${t('kijklijst.gekozen')}</span><button class="linkbtn" style="margin:0" data-act="pick">${t('kijklijst.andereKiezen')}</button></div>`;
