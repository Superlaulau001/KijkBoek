// Profiel-tab: tegels, kijklijst, lijsten, favoriete makers, en daaronder Films en Jaaroverzicht.
import { esc, fmtR, fmtDate } from '../../core/format.js';
import { zetHtml } from '../../core/dom.js';
import { colorOf } from '../../core/rating-color.js';
import { IMG } from '../../core/tmdb/images.js';
import { S } from '../../core/shell.js';
import { vensterHtml } from '../../core/venster.js';
import { t } from '../../core/i18n/index.js';
import { svg, starI } from '../../ui/icon.js';
import { card4 } from '../film/parts.js';
import { listsRow } from '../lijsten/screen.js';
import { profileStats, makers, myFilms, years, recentMilestones } from './logic.js';
import { mascotte } from '../../ui/mascotte.js';

function profileTop() {
  const s = profileStats(), mk = makers();
  const chev = svg('chev', 2).replace('<svg', '<svg class="chev"');
  return `<div class="wtools"><button class="pill" id="tset" data-act="settings">${svg('gear', 1.9)}${t('profiel.instellingen')}</button></div><div class="ptiles"><div class="ptile"><span class="num">${s.seen}</span><small>${t('profiel.gezien', { n: s.seen })}</small></div>
    <div class="ptile"><span class="num" style="color:${s.avg ? colorOf(s.avg) : 'var(--mist)'}">${s.avg ? starI + fmtR(s.avg) : '–'}</span><small>${t('profiel.gemiddeld')}</small></div>
    <div class="ptile"><span class="num">${s.inYear}</span><small>${t('profiel.inJaar', { y: s.year })}</small></div></div>
  <button class="plink" data-tab="kijk">${svg('kijk', 1.9)}<span><b>${t('profiel.kijklijst')}</b><small>${t('profiel.films', { n: s.watch })}</small></span>${chev}</button>
  ${listsRow()}
  ${mk.length ? `<h2 class="sec">${t('profiel.makers')}</h2><div class="hscroll">${mk.map(p => `<button class="mk" data-person="${p.id}" data-pname="${esc(p.name)}"><span class="ph">${p.foto ? `<img src="${IMG}w185${p.foto}" alt="" loading="lazy">` : `<i>${esc(p.init)}</i>`}</span><b>${esc(p.name)}</b></button>`).join('')}</div>` : ''}`;
}

function ratingsFilms() {
  const r = myFilms();
  if (!r.length) return `<div class="empty">${mascotte({ staat: 'slapen' })}<b>${t('profiel.nogGeenFilms')}</b>${t('profiel.nogGeenFilmsUitleg')}</div>`;
  return `<div class="csort">${['cijfer', 'datum', 'titel'].map(k => `<button class="pill${S.sort === k ? ' on' : ''}" data-sort="${k}">${t('profiel.sort.' + k)}</button>`).join('')}</div>
  ${vensterHtml('profiel-films', r, d => card4(d.id, d.t, d.rating, d.custom), { cls: 'g4grid' })}`;
}

function ratingsYears() {
  const ys = years();
  if (!ys.length) return `<div class="empty">${mascotte({ staat: 'slapen' })}<b>${t('profiel.nogGeenJaar')}</b>${t('profiel.nogGeenJaarUitleg')}</div>`;
  const chev = svg('back', 2.2).replace('<svg', '<svg style="width:22px;height:22px;transform:rotate(180deg);color:var(--mist)"');
  const ms = recentMilestones();
  return `<div class="ylist">${ys.map(({ y, n }) => `<button class="yearcard" data-wrapped="${y}"><span class="num">${y}</span><span><b>${t('profiel.jaaroverzicht')}</b>${t('profiel.keerGekeken', { n })}</span>${chev}</button>`).join('')}</div>
  ${ms.length ? `<h2 class="sec">${t('profiel.mijlpalen')}</h2>${ms.map(x => `<div class="badge"><i>${x.n}</i><span><b>${esc(x.lbl)}</b><small>${fmtDate(x.d)}</small></span></div>`).join('')}` : ''}`;
}

export function viewRatings(m) {
  if (S.cv !== 'jaren') S.cv = 'films';
  const tabs = `<div class="seg ctabs" role="tablist">${[['films', t('profiel.films0')], ['jaren', t('profiel.jaaroverzicht')]].map(([k, l]) => `<button data-cv="${k}" class="${S.cv === k ? 'on' : ''}" role="tab" aria-selected="${S.cv === k}">${l}</button>`).join('')}</div>`;
  zetHtml(m, profileTop() + tabs + (S.cv === 'jaren' ? ratingsYears() : ratingsFilms()));
}
