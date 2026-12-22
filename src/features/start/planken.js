// Planken met films, van links naar rechts te schuiven. 'Voor jou vandaag' staat op Ontdek, de rest op Start onder de
// populaire films. De gegevens komen uit logic.js en foryou.js.
import { esc, fmtR, fmtShort, maanden } from '../../core/format.js';
import { META } from '../../core/tmdb/meta.js';
import { t } from '../../core/i18n/index.js';
import { starI } from '../../ui/icon.js';
import { affiche, afficheBericht } from '../../ui/strook.js';
import { scoreBadge } from '../../ui/stars.js';
import { pimg, phHtml, poster, bigPoster, filmRow, addwBtn } from '../film/parts.js';
import { tmdbOn, hasServices, shelfItems, because } from './logic.js';
import { forYou, monthStats } from './foryou.js';

const kop = tekst => `<h2 class="sec">${tekst}</h2>`;
const knop = (id, po, titel, sub = '') => `<button data-open="${id}" style="text-align:left;width:100%">${po}<b>${esc(titel)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</button>`;
/** Eén film op een plank. datum: witte strook 'vanaf …' over het affiche. */
function kaart({ id, p, t: titel, sub, datum }) {
  const po = p ? `<span class="po">${pimg(p, 'w185')}</span>` : phHtml(titel, false);
  return `<div class="rec">${knop(id, datum ? afficheBericht(po, t('start.vanaf', { datum: fmtShort(datum) })) : po, titel, sub)}${addwBtn(id)}</div>`;
}
const rij = kaarten => `<div class="hscroll shelf">${kaarten.join('')}</div>`;
const plank = (titel, soort) => { const films = shelfItems(soort); return films.length ? kop(titel) + rij(films.map(x => kaart({ ...x, datum: x.d }))) : '' };

/** 'Voor jou vandaag': elke dag een nieuwe top 10, met erbij waarom. */
export function voorJouPlank() {
  const L = forYou(); if (L.length < 4) return '';
  return kop(t('start.voorJou')) + rij(L.map(x => { const m = META.get(x.id) || {}; return kaart({ id: x.id, p: m.p, t: m.t || x.t || '', sub: x.why }) }));
}

/** 'Laatst gezien', met jouw strook. Zonder TMDB: een gewone lijst. */
export function laatstPlank(docs) {
  return kop(t('start.laatstGezien')) + (tmdbOn() ? rij(docs.map(d => `<div class="rec">${knop(d.id, affiche(d.custom ? phHtml(d.t, false) : bigPoster(d.id, d.t), d.rating), d.t)}</div>`))
    : `<ul class="list">${docs.map(d => filmRow({ id: d.id, t: d.t, custom: d.custom })).join('')}</ul>`);
}
function dienstenPlank() {
  if (!tmdbOn()) return '';
  if (!hasServices()) return kop(t('start.nieuwOpDiensten')) + `<div class="notice"><span>${t('start.kiesDiensten')}</span><button data-act="services">${t('kijklijst.kiezen')}</button></div>`;
  const h = plank(t('start.nieuwOpDiensten'), 'fresh');
  return h && h + `<p class="src">${t('kijklijst.bron')}</p>`;
}
function omdatPlank() {
  const b = because(); if (!b) return '';
  const { d, m, recs } = b;
  return `<button class="bcard" data-open="${d.id}" aria-label="${t('start.omdatLabel', { t: esc(d.t), c: fmtR(d.rating) })}"><span class="bin">${m.p ? `<span class="po">${pimg(m.p, 'w185')}</span>` : phHtml(d.t, false)}<span class="btx"><small>${t('start.omdat', { c: fmtR(d.rating) })}</small><b class="mq">${esc(d.t)}</b></span></span></button>${rij(recs.map(r => kaart({ id: r.id, p: r.p, t: r.t })))}`;
}
/** 'Je maand': hoeveel je keek, je gemiddelde en je beste film. */
function maandDeel() {
  const s = monthStats(); if (!s) return '';
  const b = s.best;
  return kop(t('start.jeMaand')) + `<div class="maand">
    <div><span class="num">${s.n}</span><small>${t('start.gekekenIn', { n: s.n, maand: maanden()[s.month] })}</small></div>
    <div><span class="num">${s.rated ? starI + fmtR(s.avg) : '–'}</span><small>${t('start.gemiddeldMaand')}</small></div>
    ${b ? `<button data-open="${b.d.id}">${b.d.custom ? (tmdbOn() ? phHtml(b.d.t, true) : '') : poster(b.d.id, 'w154', b.d.t)}<span class="t"><small>${t('start.besteVanMaand')}</small><b>${esc(b.d.t)}</b></span>${scoreBadge(b.l.r)}</button>` : ''}
  </div>`;
}

/** Alles op Start onder 'Laatst gezien': je diensten, de bioscoop, 'Omdat je…' en je maand. */
export const startPlanken = () => dienstenPlank() + plank(t('start.inBioscoop'), 'cinema') + plank(t('start.binnenkort'), 'soon') + omdatPlank() + maandDeel();
