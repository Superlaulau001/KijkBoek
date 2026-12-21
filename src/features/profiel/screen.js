// Profiel-tab: je films als een wand van affiches met jouw stroken. Kijklijst, Lijsten en Jaren zitten achter de knoppen
// bovenaan; Lijsten en Jaren zijn onderdelen van deze tab (S.cv) met een terugknop in de balk.
import { esc, fmtR, fmtDate, maanden } from '../../core/format.js';
import { zetHtml } from '../../core/dom.js';
import { IMG } from '../../core/tmdb/images.js';
import { S } from '../../core/shell.js';
import { vensterHtml } from '../../core/venster.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { balk, balkRond, balkKnop } from '../../ui/balk.js';
import { afficheKnop } from '../film/parts.js';
import { listsGrid } from '../lijsten/screen.js';
import { monthStats, favFilms } from '../start/foryou.js';
import { profileStats, makers, myFilms, years, recentMilestones } from './logic.js';
import { mascotte } from '../../ui/mascotte.js';

const terug = () => balkRond('back', 'data-cv="films"', t('ui.terugNaar', { naam: t('tab.profiel') }));
const leeg = (kop, uitleg) => `<div class="empty">${mascotte({ staat: 'slapen' })}<b>${t('profiel.' + kop)}</b>${t('profiel.' + uitleg)}</div>`;

function filmsDeel() {
  const s = profileStats(), films = myFilms();
  const knoppen = `<div class="pknoppen"><button class="pill" data-tab="kijk">${t('profiel.kijklijst')}</button><button class="pill" data-cv="lijsten">${t('profiel.lijsten')}</button><button class="pill" data-cv="jaren">${t('profiel.jaren')}</button>
  <button class="iconbtn" id="tset" data-act="settings" aria-label="${t('profiel.instellingen')}">${svg('gear', 1.9)}</button></div>`;
  if (!films.length) return knoppen + leeg('nogGeenFilms', 'nogGeenFilmsUitleg');
  const sorteer = `<label class="psort"><span class="vo">${t('profiel.sorteren')}</span><select id="psort">${['datum', 'cijfer', 'titel'].map(k => `<option value="${k}"${S.sort === k ? ' selected' : ''}>${t('profiel.sort.' + k)}</option>`).join('')}</select>${svg('down', 2.4)}</label>`;
  return `${knoppen}<div class="pregel"><span>${t('profiel.films', { n: s.seen })}${s.avg ? t('profiel.metGemiddeld', { c: fmtR(s.avg) }) : ''}</span>${sorteer}</div>
  ${vensterHtml('profiel-films', films, d => afficheKnop(d.id, d.t, { custom: d.custom }), { cls: 'drie wand' })}`;
}

function lijstenDeel() {
  const fav = favFilms(), mk = makers();
  return balk(terug() + balkKnop('plus', 'data-act="lmake"', t('lijsten.nieuweLijst'))) + `<h2 class="sec">${t('lijsten.mijnLijsten')}</h2>${listsGrid()}
  ${fav.length ? `<h2 class="sec">${t('start.favorieten')}</h2><div class="favs">${fav.map(d => afficheKnop(d.id, d.t, { custom: d.custom })).join('')}</div>` : ''}
  ${mk.length ? `<h2 class="sec">${t('profiel.makers')}</h2><div class="hscroll">${mk.map(p => `<button class="mk" data-person="${p.id}" data-pname="${esc(p.name)}"><span class="ph">${p.foto ? `<img src="${IMG}w185${p.foto}" alt="" loading="lazy">` : `<i>${esc(p.init)}</i>`}</span><b>${esc(p.name)}</b></button>`).join('')}</div>` : ''}`;
}

/** 'Je maand': hoeveel je keek, je gemiddelde en je beste film. */
function maandDeel() {
  const s = monthStats(); if (!s) return '';
  const b = s.best;
  return `<h2 class="sec">${t('start.jeMaand')}</h2><div class="maand">${b ? afficheKnop(b.d.id, b.d.t, { custom: b.d.custom }) : ''}<div>
    <p><b class="num">${s.n}</b> ${t('start.gekekenIn', { n: s.n, maand: maanden()[s.month] })}</p>${s.rated ? `<p><b class="num">${fmtR(s.avg)}</b> ${t('start.gemiddeldMaand')}</p>` : ''}${b ? `<p class="zacht">${t('start.besteVanMaand')}: ${esc(b.d.t)}</p>` : ''}</div></div>`;
}
function jarenDeel() {
  const ys = years(), kop = balk(terug()), ms = recentMilestones();
  if (!ys.length) return kop + leeg('nogGeenJaar', 'nogGeenJaarUitleg');
  return `${kop}<h2 class="sec">${t('profiel.jaaroverzicht')}</h2><div class="ylist">${ys.map(({ y, n }) => `<button class="yearcard" data-wrapped="${y}"><span class="num">${y}</span><span>${t('profiel.keerGekeken', { n })}</span>${svg('chev', 2.2)}</button>`).join('')}</div>
  ${maandDeel()}
  ${ms.length ? `<h2 class="sec">${t('profiel.mijlpalen')}</h2>${ms.map(x => `<div class="badge"><i>${x.n}</i><span><b>${esc(x.lbl)}</b><small>${fmtDate(x.d)}</small></span></div>`).join('')}` : ''}`;
}

const DELEN = { films: filmsDeel, lijsten: lijstenDeel, jaren: jarenDeel };
export function viewRatings(m) {
  if (!DELEN[S.cv]) S.cv = 'films';
  zetHtml(m, DELEN[S.cv]());
}
