// Startpagina (tab 'zoek'). Andere features voegen kaarten toe met registerHomeCard (backup-herinnering, groet van het maatje).
import { APP_NAME } from '../../app.config.js';
import { flags } from '../../flags.js';
import { esc, fmtR, cap, maanden } from '../../core/format.js';
import { zetHtml } from '../../core/dom.js';
import { colorOf } from '../../core/rating-color.js';
import { IMG } from '../../core/tmdb/images.js';
import { META } from '../../core/tmdb/meta.js';
import { docOf } from '../../core/films.js';
import { t } from '../../core/i18n/index.js';
import { starI } from '../../ui/icon.js';
import { posterBadge as pbadge, scoreBadge as scoreEl } from '../../ui/stars.js';
import { balk, balkKnop } from '../../ui/balk.js';
import { filmCard } from '../../ui/filmcard.js';
import { pimg, phHtml, poster, bigPoster, filmRow, addwBtn } from '../film/parts.js';
import { tmdbOn, hasServices, shelfItems, because } from './logic.js';
import { forYou, monthStats, recentFilms, favFilms } from './foryou.js';
import { mascotte } from '../../ui/mascotte.js';

const cards = [];
/** Kaart op de startpagina, onder 'Voor jou vandaag' (order < 0: helemaal bovenaan). order: laag = hoger op de pagina. fn() → html of ''. */
export const registerHomeCard = (fn, order = 50) => { cards.push({ fn, order }); cards.sort((a, b) => a.order - b.order) };

const recCard = x => filmCard({ id: x.id, posterHtml: x.p ? `<span class="po">${pimg(x.p, 'w185')}</span>` : phHtml(x.t, false), title: x.t, opKijklijst: !!docOf(x.id)?.watch });

function forYouShelf() {
  const L = forYou(); if (L.length < 4) return '';
  return `<h2 class="sec">${t('start.voorJou')}</h2><div class="hscroll shelf">${L.map((x, i) => {
    const m = META.get(x.id) || {}, ti = m.t || x.t || '';
    return `<div class="rec fy"><button data-open="${x.id}" style="text-align:left;width:100%">${m.p ? `<span class="po">${pimg(m.p, 'w185')}</span>` : phHtml(ti, false)}<span class="fyn num" aria-hidden="true">${i + 1}</span><b>${esc(ti)}</b><small>${esc(x.why)}</small></button>${addwBtn(x.id)}</div>`;
  }).join('')}</div>`;
}
function becauseShelf() {
  const b = because(); if (!b) return '';
  const { d, m, recs } = b, pp = m.p ? `${IMG}w185${m.p}` : '';
  return `<button class="bcard" data-open="${d.id}" aria-label="${t('start.omdatLabel', { t: esc(d.t), c: fmtR(d.rating) })}">${pp ? `<img class="bbg" src="${pp}" alt="" aria-hidden="true">` : ''}<span class="bin">${pp ? `<span class="po bth"><img class="fi ok" src="${pp}" alt=""></span>` : phHtml(d.t, false)}<span class="btx"><small>${t('start.omdat', { c: `<i style="color:${colorOf(d.rating)}">${fmtR(d.rating)}</i>` })}</small><b class="mq">${esc(d.t)}</b></span></span></button><div class="hscroll shelf">${recs.map(recCard).join('')}</div>`;
}
function monthCard() {
  const s = monthStats(); if (!s) return '';
  const b = s.best;
  return `<h2 class="sec">${t('start.jeMaand')}</h2><div class="monthc">
    <div class="mtile"><span class="num">${s.n}</span><small>${t('start.gekekenIn', { n: s.n, maand: maanden()[s.month] })}</small></div>
    <div class="mtile"><span class="num" style="color:${s.rated ? colorOf(s.avg) : 'var(--mist)'}">${s.rated ? starI + fmtR(s.avg) : '–'}</span><small>${t('start.gemiddeldMaand')}</small></div>
    ${b ? `<button class="mbest" data-open="${b.d.id}">${b.d.custom ? (tmdbOn() ? phHtml(b.d.t, true) : '') : poster(b.d.id, 'w154', b.d.t)}<span class="t"><small>${t('start.besteVanMaand')}</small><b>${esc(b.d.t)}</b></span>${scoreEl(b.l.r)}</button>` : ''}
  </div>`;
}
function homeShelf(title, kind) {
  const items = shelfItems(kind); if (!items.length) return '';
  return `<h2 class="sec">${title}</h2><div class="hscroll shelf">${items.map(x => `<div class="rec"><button data-open="${x.id}" style="text-align:left;width:100%"><span class="po">${pimg(x.p, 'w185')}</span><b>${esc(x.t)}</b></button>${addwBtn(x.id)}</div>`).join('')}</div>`;
}
function favGrid() {
  const f = favFilms(); if (!f.length) return '';
  return `<h2 class="sec">${t('start.favorieten')}</h2><div class="favs">${f.map(d => { const m = META.get(d.id);
    return `<button class="fav" data-open="${d.id}" aria-label="${esc(d.t)}">${tmdbOn() && m && m.p ? `<span class="po">${pimg(m.p, 'w185')}</span>` : phHtml(d.t, false)}${pbadge(d.rating)}</button>` }).join('')}</div>`;
}
function recentShelf() {
  const r = recentFilms();
  if (!r.length) return `<div class="empty">${mascotte({ staat: 'rust', ...(flags.maatjeGroet ? {} : { actie: 'hallo', eenKeer: 'welkom' }) })}<b>${t('start.welkom', { app: APP_NAME })}</b>${t('start.welkomUitleg')}</div>`;
  return tmdbOn() ? `<h2 class="sec">${t('start.laatstGezien')}</h2><div class="hscroll shelf">${r.map(d => `<div class="rec"><button data-open="${d.id}" style="text-align:left;width:100%">${d.custom ? phHtml(d.t, false) : bigPoster(d.id, d.t)}${pbadge(d.rating)}<b>${esc(d.t)}</b></button></div>`).join('')}</div>`
    : `<h2 class="sec">${t('start.laatstGezien')}</h2><ul class="list">${r.map(d => filmRow({ id: d.id, t: d.t, custom: d.custom })).join('')}</ul>`;
}
function freshShelf() {
  if (!tmdbOn()) return '';
  if (!hasServices()) return `<h2 class="sec">${t('start.nieuwOpDiensten')}</h2><div class="notice"><span>${t('start.kiesDiensten')}</span><button data-act="services">${t('kijklijst.kiezen')}</button></div>`;
  const h = homeShelf(t('start.nieuwOpDiensten'), 'fresh');
  return h && h + `<p class="src">${t('kijklijst.bron')}</p>`;
}

export function viewHome(m) {
  const kaarten = boven => cards.filter(c => (c.order < 0) === boven).map(c => c.fn()).join('');
  zetHtml(m, balk(balkKnop('browse', 'data-act="zoekfilm"', t('start.zoekFilm'))) + kaarten(true) + forYouShelf() + kaarten(false) + favGrid() + recentShelf() + freshShelf()
    + homeShelf(t('start.inBioscoop'), 'cinema') + homeShelf(t('start.binnenkort'), 'soon') + becauseShelf() + monthCard());
}
