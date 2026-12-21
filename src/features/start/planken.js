// Planken die op jou zijn afgestemd. Ze staan op Ontdek; de gegevens komen uit logic.js en foryou.js.
import { esc, fmtR } from '../../core/format.js';
import { META } from '../../core/tmdb/meta.js';
import { t } from '../../core/i18n/index.js';
import { pimg, phHtml, addwBtn } from '../film/parts.js';
import { hasServices, shelfItems, because } from './logic.js';
import { forYou } from './foryou.js';

const kaart = ({ id, p, t: titel, sub }) => `<div class="rec"><button data-open="${id}" style="text-align:left;width:100%">${p ? `<span class="po">${pimg(p, 'w185')}</span>` : phHtml(titel, false)}<b>${esc(titel)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</button>${addwBtn(id)}</div>`;
const rij = kaarten => `<div class="hscroll shelf">${kaarten.map(kaart).join('')}</div>`;
const plank = (kop, soort) => { const films = shelfItems(soort); return films.length ? `<h2 class="sec">${kop}</h2>${rij(films)}` : '' };

/** 'Voor jou vandaag': elke dag een nieuwe top 10, met erbij waarom. */
export function voorJouPlank() {
  const L = forYou(); if (L.length < 4) return '';
  return `<h2 class="sec">${t('start.voorJou')}</h2>${rij(L.map(x => { const m = META.get(x.id) || {}; return { id: x.id, p: m.p, t: m.t || x.t || '', sub: x.why } }))}`;
}
function dienstenPlank() {
  if (!hasServices()) return `<h2 class="sec">${t('start.nieuwOpDiensten')}</h2><div class="notice"><span>${t('start.kiesDiensten')}</span><button data-act="services">${t('kijklijst.kiezen')}</button></div>`;
  const h = plank(t('start.nieuwOpDiensten'), 'fresh');
  return h && h + `<p class="src">${t('kijklijst.bron')}</p>`;
}
function omdatPlank() {
  const b = because(); if (!b) return '';
  const { d, m, recs } = b;
  return `<button class="bcard" data-open="${d.id}" aria-label="${t('start.omdatLabel', { t: esc(d.t), c: fmtR(d.rating) })}"><span class="bin">${m.p ? `<span class="po">${pimg(m.p, 'w185')}</span>` : phHtml(d.t, false)}<span class="btx"><small>${t('start.omdat', { c: fmtR(d.rating) })}</small><b class="mq">${esc(d.t)}</b></span></span></button>${rij(recs)}`;
}
/** Alles onder de kleine films: je diensten, de bioscoop en 'Omdat je…'. */
export const meerPlanken = () => dienstenPlank() + plank(t('start.inBioscoop'), 'cinema') + plank(t('start.binnenkort'), 'soon') + omdatPlank();
