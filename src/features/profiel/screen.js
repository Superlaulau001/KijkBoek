// Profiel-tab: bovenaan een kop die blijft staan (Instellingen, je naam, de onderdelen), daaronder de foto (kop.js) en het gekozen onderdeel (S.cv).
import { esc, fmtR } from '../../core/format.js';
import { $, zetHtml } from '../../core/dom.js';
import { IMG } from '../../core/tmdb/images.js';
import { S } from '../../core/shell.js';
import { titelVan } from '../../core/films.js';
import { vensterHtml } from '../../core/venster.js';
import { t } from '../../core/i18n/index.js';
import { onderwegHtml } from '../../core/onderweg.js';
import { flags } from '../../flags.js';
import { svg } from '../../ui/icon.js';
import { loepHtml, loepVraag, zetLoep } from '../../ui/loep.js';
import { sectieKop } from '../../ui/balk.js';
import { mascotte } from '../../ui/mascotte.js';
import { afficheKnop, bigPoster, phHtml, breedBeeld } from '../film/parts.js';
import { lijstenKort, lijstenOverzicht } from '../lijsten/overzicht.js';
import { lists } from '../lijsten/logic.js';
import { laatstGezien } from '../dagboek/logic.js';
import { dagboekDeel } from '../dagboek/screen.js';
import { heleKijklijst } from '../kijklijst/logic.js';
import { DELEN, favFilms, profileStats, makers, myFilms, years, zoekMijnFilms } from './logic.js';
import { kopHtml, naamRij } from './kop.js';
import { mijBlok } from './mij.js';
import { cijfersBlok, jarenBlok, mijlpalenBlok } from './cijfers.js';

const link = (attr, tekst) => `<button ${attr}>${tekst}</button>`;
const nogNiets = () => `<div class="empty">${mascotte({ staat: 'slapen' })}<b>${t('profiel.nogGeenFilms')}</b>${t('profiel.nogGeenFilmsUitleg')}<button class="btn pri" data-tab="browse">${t('profiel.zoekEerste')}</button></div>`;

/* --- onderdeel Profiel --- */
/** Een rij affiches. De titel is er alleen voor VoiceOver. */
const affiches = films => films.map(d => `<button class="affk" data-open="${d.id}">${d.custom ? phHtml(d.t, false) : bigPoster(d.id, titelVan(d))}<span class="vo">${esc(titelVan(d))}</span></button>`).join('');
function favorieten() {
  const f = favFilms(), uitleg = `<p class="puitleg">${t('profiel.favUitleg')}</p>`;
  const naar = profileStats().seen ? `data-cv="films" aria-label="${t('profiel.favKies')}"` : `data-tab="browse" aria-label="${t('profiel.favUitleg')}"`;   // nog niets gezien: dan valt er bij Films niets te kiezen
  const vak = `<button class="pleeg" ${naar}>${svg('plus', 2)}</button>`;
  return sectieKop(t('profiel.favorieten')) + (f.length ? `<div class="pfav">${affiches(f)}${vak.repeat(Math.max(0, 4 - f.length))}</div>` : '') + (f.length < 4 ? uitleg : '');
}
/** De vier films die je het laatst zag, even groot als je favorieten. */
function recent() {
  const films = laatstGezien(4).map(x => x.d);
  return films.length ? sectieKop(t('profiel.recent')) + `<div class="pfav">${affiches(films)}</div>` : '';
}
function kijkStrook() {
  const L = heleKijklijst(), n = L.length; if (!n) return '';
  const tekst = t('profiel.films', { n }), eerste = L.slice(0, 4);
  return sectieKop(t('profiel.kijklijst'), link('data-act="kijklijst"', tekst))
    + `<button class="pstrook" data-act="kijklijst" aria-label="${t('profiel.kijklijstOpen', { films: tekst })}">${eerste.map(d => breedBeeld(d.id, titelVan(d), { custom: d.custom })).join('')}${n > 4 ? `<span class="meer">+${n - 4}</span>` : ''}</button>`;
}
const LIJSTEN = 3;   // zoveel lijsten op het eerste onderdeel; de rest staat bij Lijsten
function lijstenBlok() {
  const n = lists().length;
  return sectieKop(t('profiel.lijsten'), link('data-act="lmake"', t('lijsten.nieuweLijst'))) + lijstenKort(LIJSTEN)
    + (n > LIJSTEN ? `<button class="palle" data-cv="lijsten">${t('profiel.alleLijsten', { n })}${svg('chev', 2.2)}</button>` : '');
}
/** Elk stuk in een eigen vak: op een telefoon staan ze onder elkaar, op een laptop naast elkaar (groot.css). */
const blok = (naam, html) => (html ? `<section class="pblok ${naam}">${html}</section>` : '');
const profielDeel = () => blok('pmij', mijBlok()) + (profileStats().seen ? blok('pvier', favorieten()) + blok('plaatst', recent()) + blok('pcijfers', cijfersBlok()) + blok('pjaren', jarenBlok()) + blok('pmijl', mijlpalenBlok()) : (favFilms().length ? blok('pvier', favorieten()) : '') + nogNiets())
  + blok('pkijk', kijkStrook()) + blok('plijst', lijstenBlok());

/* --- onderdelen Films en Lijsten --- */
function filmsDeel() {
  const films = myFilms(); if (!films.length) return nogNiets();
  const s = profileStats(), q = loepVraag('films'), raak = zoekMijnFilms(q, films);
  const sorteer = `<label class="psort"><span class="vo">${t('profiel.sorteren')}</span><select id="psort">${['datum', 'cijfer', 'titel'].map(k => `<option value="${k}"${S.sort === k ? ' selected' : ''}>${t('profiel.sort.' + k)}</option>`).join('')}</select>${svg('down', 2.4)}${svg('volgorde', 1.9)}</label>`;   // een pijltje naast de tekst, of (op een telefoon met de loep ernaast) alleen het teken: style.css
  return [`<div class="pregel"><span>${t('profiel.films', { n: s.seen })}${s.avg ? t('profiel.metGemiddeld', { c: fmtR(s.avg) }) : ''}</span>${sorteer}</div>`,
    flags.zoekInEigen ? loepHtml('films', t('profiel.zoek')) : '',
    q && !raak.length ? `<p class="nleeg" role="status">${t('profiel.zoekGeen')}</p>` : vensterHtml(q ? 'profiel-zoek' : 'profiel-films', raak, d => afficheKnop(d.id, titelVan(d), { custom: d.custom }), { cls: 'drie wand' })];
}
/** Je lijsten, en daaronder je favoriete makers. */
function lijstenDeel() {
  const mk = makers();
  return lijstenOverzicht()
    + (mk.length ? sectieKop(t('profiel.makers')) + `<div class="hscroll">${mk.map(p => `<button class="mk" data-person="${p.id}" data-pname="${esc(p.name)}"><span class="ph">${p.foto ? `<img src="${IMG}w185${p.foto}" alt="" loading="lazy">` : `<i>${esc(p.init)}</i>`}</span><b>${esc(p.name)}</b></button>`).join('')}</div>` : '');
}

const DEEL = {
  profiel: profielDeel, films: filmsDeel, lijsten: lijstenDeel,
  dagboek: () => (profileStats().seen ? dagboekDeel(years()) : nogNiets())
};
export function viewProfiel(m) {
  if (!DEEL[S.cv]) S.cv = 'profiel';
  if (!$('.pdeel', m)) m.innerHTML = `<div class="pbalk"></div><div class="phouder"></div><div class="pdeel" role="tabpanel"></div>`;
  zetHtml($('.pbalk', m), `${naamRij()}<div class="ptabs keuzerij" role="tablist">${DELEN.map(k => `<button role="tab" data-cv="${k}" aria-selected="${S.cv === k}"><span class="ktekst">${t('profiel.deel.' + k)}</span></button>`).join('')}</div>`);
  zetHtml($('.phouder', m), kopHtml());
  const deel = (!profileStats().seen && onderwegHtml()) || DEEL[S.cv](), vak = $('.pdeel', m);
  if (typeof deel === 'string') { zetHtml(vak, deel); return }
  zetHtml(vak, '<div class="pfkop"><div data-stuk></div><div data-stuk></div></div><div data-stuk></div>');   // drie stukken: het keuzemenu 'Sorteren' blijft open en je typt gewoon door als er intussen affiches binnenkomen
  const stukken = vak.querySelectorAll('[data-stuk]'); deel.forEach((h, i) => zetHtml(stukken[i], h)); zetLoep('films');
}
