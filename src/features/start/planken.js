// Planken met films, van links naar rechts te schuiven. 'Voor jou vandaag' staat op Ontdek, de rest op Start onder de
// Top 10. De gegevens komen uit logic.js en foryou.js.
import { APP_NAME } from '../../app.config.js';
import { esc, fmtR, fmtDag, maanden } from '../../core/format.js';
import { META, want } from '../../core/tmdb/meta.js';
import { t } from '../../core/i18n/index.js';
import { sectieKop } from '../../ui/balk.js';
import { pimg, phHtml, filmRow, addwBtn } from '../film/parts.js';
import { hasServices, shelfItems, because, recentFilms } from './logic.js';
import { forYou, monthStats } from './foryou.js';

const kop = tekst => `<h2 class="sec">${tekst}</h2>`;
const po = (p, titel) => (p ? `<span class="po">${pimg(p, 'w185')}</span>` : phHtml(titel, false));
// een film die pas over meer dan een jaar komt: alleen het jaartal, anders lijkt het dit jaar
const wanneer = d => (Date.parse(d) - Date.now() > 365 * 864e5 ? d.slice(0, 4) : fmtDag(d));
/** Eén film op Start: alleen het affiche (de titel is er voor VoiceOver). d: de datum erboven (Binnenkort). */
const kaart = ({ id, p, t: titel, d }) => { const k = `<button data-open="${id}" class="affk">${po(p, titel)}<span class="vo">${esc(titel)}</span></button>`; return d ? `<div class="metdag"><p>${wanneer(d)}</p>${k}</div>` : k };

// Een rij is een lege <div data-rij>; de kaarten gaan er los in (zetRijen in core/dom.js), zodat hij aan te vullen is (meerFilms).
const rij = (soort, groot) => `<div class="hscroll prij${groot ? ' groot' : ''}" data-rij="${soort}"></div>`;

/** 'Voor jou vandaag' (Ontdek): elke dag een nieuwe top 10, met titel en waarom. */
export function voorJouPlank() {
  const L = forYou(); if (L.length < 4) return '';
  return kop(t('start.voorJou')) + `<div class="hscroll shelf">${L.map(x => {
    const m = META.get(x.id) || {}, titel = m.t || x.t || '';
    return `<div class="rec"><button data-open="${x.id}" style="text-align:left;width:100%">${po(m.p, titel)}<b>${esc(titel)}</b><small>${esc(x.why)}</small></button>${addwBtn(x.id)}</div>`;
  }).join('')}</div>`;
}

/** Een rij met een kop en rechts een rustige tekst. */
function plank(titel, soort, rijen, { rechts = '', groot = false } = {}) {
  const films = shelfItems(soort); if (!films.length) return '';
  rijen[soort] = films.map(kaart);
  return sectieKop(titel, rechts && `<span>${rechts}</span>`) + rij(soort, groot);
}
function dienstenPlank(rijen) {
  if (!hasServices()) return sectieKop(t('start.nieuwOpDiensten')) + `<div class="notice"><span>${t('start.kiesDiensten')}</span><button data-act="services">${t('kijklijst.kiezen')}</button></div>`;
  return plank(t('start.nieuwOpDiensten'), 'fresh', rijen, { rechts: t('start.bron') });
}
/** Aanraders bij een film die je hoog gaf. */
function omdatPlank(rijen) {
  const b = because(); if (!b) return '';
  rijen.omdat = b.recs.map(kaart);
  return sectieKop(t('start.lijktOp', { t: esc(b.d.t) }), `<span class="vanjou">${t('start.jijGaf', { c: fmtR(b.d.rating) })}</span>`) + rij('omdat');
}
/** 'Je maand': een strook met beelden van de films van deze maand, hoeveel het er zijn en je gemiddelde. Een tik = je jaaroverzicht. */
function maandDeel() {
  const s = monthStats(); if (!s) return '';
  const metas = s.films.filter(d => !d.custom).map(d => { want(d.id, false); return META.get(d.id) }).filter(Boolean);
  const breed = metas.filter(m => m.b).slice(0, 7), staand = breed.length < 3 ? metas.filter(m => m.p && !m.b).slice(0, 7 - breed.length) : [];
  const n = breed.length + staand.length, strook = [...breed.map(m => pimg(m.b, n < 3 ? 'w780' : 'w300')), ...staand.map(m => pimg(m.p, 'w342'))].join('');
  return sectieKop(t('start.jeMaand')) + `<button class="maand" data-wrapped="${s.jaar}">${strook && `<span class="strook">${strook}</span>`}
    <span class="mregel"><b>${t('start.filmsIn', { n: s.n, maand: maanden()[s.month] })}</b>${s.rated ? `<span>${t('start.gemiddeld')} <b>${fmtR(s.avg)}</b></span>` : ''}</span></button>`;
}
/** Zonder TMDB of zonder internet met niets bewaard: een gewone lijst met wat je laatst zag. */
export const laatstLijst = () => sectieKop(t('start.laatstGezien')) + `<ul class="list">${recentFilms(6).map(d => filmRow({ id: d.id, t: d.t, custom: d.custom })).join('')}</ul>`;

/** Alles op Start onder de Top 10. → {html, rijen} voor zetRijen. */
export function startPlanken() {
  const rijen = {};
  const html = plank(t('start.favorites', { app: APP_NAME }), 'favorites', rijen, { rechts: t('start.kleinGoed'), groot: true }) + dienstenPlank(rijen)
    + plank(t('start.inBioscoop'), 'cinema', rijen) + plank(t('start.binnenkort'), 'soon', rijen) + omdatPlank(rijen) + maandDeel();
  return { html, rijen };
}
