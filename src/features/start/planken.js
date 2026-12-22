// Planken met films, van links naar rechts te schuiven. 'Voor jou vandaag' staat op Ontdek, de rest op Start onder de
// populaire films. De gegevens komen uit logic.js en foryou.js.
import { esc, fmtR, fmtShort, maanden } from '../../core/format.js';
import { META } from '../../core/tmdb/meta.js';
import { t } from '../../core/i18n/index.js';
import { starI } from '../../ui/icon.js';
import { afficheBericht } from '../../ui/affiche.js';
import { scoreBadge } from '../../ui/stars.js';
import { pimg, phHtml, poster, filmRow, afficheKnop, addwBtn } from '../film/parts.js';
import { tmdbOn, hasServices, shelfItems, because } from './logic.js';
import { forYou, monthStats } from './foryou.js';

const kop = tekst => `<h2 class="sec">${tekst}</h2>`;
const po = (p, titel) => (p ? `<span class="po">${pimg(p, 'w185')}</span>` : phHtml(titel, false));
// een film die pas over meer dan een jaar komt: alleen het jaartal, anders lijkt het dit jaar
const wanneer = d => (Date.parse(d) - Date.now() > 365 * 864e5 ? d.slice(0, 4) : fmtShort(d));
/** Eén film op Start: alleen het affiche (de titel is er voor VoiceOver). d: witte strook 'vanaf …' eroverheen. */
const kaart = ({ id, p, t: titel, d }) => `<div class="rec"><button data-open="${id}" class="affk">${d ? afficheBericht(po(p, titel), t('start.vanaf', { datum: wanneer(d) })) : po(p, titel)}<span class="vo">${esc(titel)}</span></button>${addwBtn(id)}</div>`;

// Een rij is een lege <div data-rij>; de kaarten gaan er los in (zetRijen in core/dom.js), zodat hij aan te vullen is (meerFilms).
const rij = soort => `<div class="hscroll shelf" data-rij="${soort}"></div>`;

/** 'Voor jou vandaag' (Ontdek): elke dag een nieuwe top 10, met titel en waarom. */
export function voorJouPlank() {
  const L = forYou(); if (L.length < 4) return '';
  return kop(t('start.voorJou')) + `<div class="hscroll shelf">${L.map(x => {
    const m = META.get(x.id) || {}, titel = m.t || x.t || '';
    return `<div class="rec"><button data-open="${x.id}" style="text-align:left;width:100%">${po(m.p, titel)}<b>${esc(titel)}</b><small>${esc(x.why)}</small></button>${addwBtn(x.id)}</div>`;
  }).join('')}</div>`;
}

/** 'Laatst gezien', met jouw cijfer. Zonder TMDB: een gewone lijst. */
function laatstPlank(docs, rijen) {
  if (!tmdbOn()) return kop(t('start.laatstGezien')) + `<ul class="list">${docs.map(d => filmRow({ id: d.id, t: d.t, custom: d.custom })).join('')}</ul>`;
  rijen.laatst = docs.map(d => `<div class="rec">${afficheKnop(d.id, d.t, { custom: d.custom })}</div>`);
  return kop(t('start.laatstGezien')) + rij('laatst');
}
function plank(titel, soort, rijen) {
  const films = shelfItems(soort); if (!films.length) return '';
  rijen[soort] = films.map(kaart);
  return kop(titel) + rij(soort);
}
function dienstenPlank(rijen) {
  if (!tmdbOn()) return '';
  if (!hasServices()) return kop(t('start.nieuwOpDiensten')) + `<div class="notice"><span>${t('start.kiesDiensten')}</span><button data-act="services">${t('kijklijst.kiezen')}</button></div>`;
  const h = plank(t('start.nieuwOpDiensten'), 'fresh', rijen);
  return h && h + `<p class="src">${t('kijklijst.bron')}</p>`;
}
/** Vak met aanraders bij een film die je hoog gaf. */
function omdatVak(rijen) {
  const b = because(); if (!b) return '';
  const { d, m, recs } = b;
  rijen.omdat = recs.map(r => kaart({ id: r.id, p: r.p, t: r.t }));
  return `<div class="startvak"><button class="bcard" data-open="${d.id}" aria-label="${t('start.omdatLabel', { t: esc(d.t), c: fmtR(d.rating) })}"><span class="bin">${po(m.p, d.t)}<span class="btx"><small>${t('start.omdat', { c: fmtR(d.rating) })}</small><b class="mq">${esc(d.t)}</b></span></span></button>${rij('omdat')}</div>`;
}
/** Vak 'Je maand': hoeveel je keek, je gemiddelde en je beste film. */
function maandVak() {
  const s = monthStats(); if (!s) return '';
  const b = s.best;
  return `<div class="startvak">${kop(t('start.jeMaand'))}<div class="maand">
    <div><span class="num">${s.n}</span><small>${t('start.gekekenIn', { n: s.n, maand: maanden()[s.month] })}</small></div>
    <div><span class="num">${s.rated ? starI + fmtR(s.avg) : '–'}</span><small>${t('start.gemiddeldMaand')}</small></div>
    ${b ? `<button data-open="${b.d.id}">${b.d.custom ? (tmdbOn() ? phHtml(b.d.t, true) : '') : poster(b.d.id, 'w154', b.d.t)}<span class="t"><small>${t('start.besteVanMaand')}</small><b>${esc(b.d.t)}</b></span>${scoreBadge(b.l.r)}</button>` : ''}
  </div></div>`;
}

/** Alles op Start onder de populaire films. leeg = wat er staat als je nog niets zag. → {html, rijen} voor zetRijen. */
export function startPlanken(laatst, leeg) {
  const rijen = {};
  const html = (laatst.length ? laatstPlank(laatst, rijen) : leeg()) + dienstenPlank(rijen) + plank(t('start.inBioscoop'), 'cinema', rijen)
    + plank(t('start.binnenkort'), 'soon', rijen) + omdatVak(rijen) + maandVak();
  return { html, rijen };
}
