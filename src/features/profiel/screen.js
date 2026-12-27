// Profiel-tab: bovenaan een kop die blijft staan (Instellingen, je naam, de onderdelen), daaronder de foto (kop.js) en het gekozen onderdeel (S.cv).
import { esc, fmtR } from '../../core/format.js';
import { $, zetHtml } from '../../core/dom.js';
import { IMG } from '../../core/tmdb/images.js';
import { S } from '../../core/shell.js';
import { titelVan } from '../../core/films.js';
import { vensterHtml } from '../../core/venster.js';
import { t } from '../../core/i18n/index.js';
import { onderwegHtml } from '../../core/onderweg.js';
import { svg } from '../../ui/icon.js';
import { sectieKop } from '../../ui/balk.js';
import { leesSterren } from '../../ui/stars.js';
import { mascotte } from '../../ui/mascotte.js';
import { afficheKnop, bigPoster, phHtml, breedBeeld } from '../film/parts.js';
import { listsGrid } from '../lijsten/screen.js';
import { lists } from '../lijsten/logic.js';
import { laatstGezien } from '../dagboek/logic.js';
import { dagboekDeel } from '../dagboek/screen.js';
import { heleKijklijst } from '../kijklijst/logic.js';
import { DELEN, favFilms, profileStats, makers, myFilms, years } from './logic.js';
import { kopHtml, naamRij } from './kop.js';
import { mijBlok } from './mij.js';
import { cijfersBlok, jarenBlok, mijlpalenBlok } from './cijfers.js';

const link = (attr, tekst) => `<button ${attr}>${tekst}</button>`;
const nogNiets = () => `<div class="empty">${mascotte({ staat: 'slapen' })}<b>${t('profiel.nogGeenFilms')}</b>${t('profiel.nogGeenFilmsUitleg')}<button class="btn pri" data-tab="browse">${t('profiel.zoekEerste')}</button></div>`;

/* --- onderdeel Profiel --- */
function favorieten() {
  const f = favFilms(), uitleg = `<p class="puitleg">${t('profiel.favUitleg')}</p>`;
  const vak = `<button class="pleeg" data-cv="films" aria-label="${t('profiel.favKies')}">${svg('plus', 2)}</button>`;
  return sectieKop(t('profiel.favorieten')) + (f.length ? `<div class="pfav">${f.map(d => `<button class="affk" data-open="${d.id}">${d.custom ? phHtml(d.t, false) : bigPoster(d.id, titelVan(d))}<span class="vo">${esc(titelVan(d))}</span></button>`).join('')}${vak.repeat(Math.max(0, 4 - f.length))}</div>` : '') + (f.length < 4 ? uitleg : '');
}
const cijfer = r => (r ? `<span class="psc">${leesSterren(r)}<span class="vo">, ${t('ui.sterren', { c: fmtR(r) })}. </span><span aria-hidden="true">${fmtR(r)}</span></span>` : '');
/** De foto van een film met je cijfer erin. De titel is er alleen voor VoiceOver; zonder foto staat hij in het lege vak. */
const metCijfer = ({ d, l }) => `<span class="pfoto">${breedBeeld(d.id, titelVan(d), { custom: d.custom, heel: true })}<span class="vo">${esc(titelVan(d))}</span>${cijfer(l.r)}</span>`;
function laatst() {
  const [eerste, ...rest] = laatstGezien(5); if (!eerste) return '';
  return sectieKop(t('profiel.laatstGezien'), link('data-cv="dagboek"', t('profiel.heleDagboek')))
    + `<button class="pgroot1" data-open="${eerste.d.id}">${metCijfer(eerste)}${eerste.l.rev ? `<span class="citaat">${esc(eerste.l.rev)}</span>` : ''}</button>`
    + (rest.length ? `<div class="ptwee">${rest.map(x => `<button data-open="${x.d.id}">${metCijfer(x)}</button>`).join('')}</div>` : '');
}
function kijkStrook() {
  const L = heleKijklijst(), n = L.length; if (!n) return '';
  const tekst = t('profiel.films', { n }), eerste = L.slice(0, 4);
  return sectieKop(t('profiel.kijklijst'), link('data-act="kijklijst"', tekst))
    + `<button class="pstrook" data-act="kijklijst" aria-label="${t('profiel.kijklijstOpen', { films: tekst })}">${eerste.map(d => breedBeeld(d.id, titelVan(d), { custom: d.custom })).join('')}${n > 4 ? `<span class="meer">+${n - 4}</span>` : ''}</button>`;
}
const LIJSTEN = 4;   // zoveel lijsten op het eerste onderdeel; de rest staat bij Lijsten
function lijstenBlok() {
  const n = lists().length;
  return sectieKop(t('profiel.lijsten'), link('data-act="lmake"', t('lijsten.nieuweLijst'))) + listsGrid(LIJSTEN)
    + (n > LIJSTEN ? `<button class="palle" data-cv="lijsten">${t('profiel.alleLijsten', { n })}${svg('chev', 2.2)}</button>` : '');
}
/** Elk stuk in een eigen vak: op een telefoon staan ze onder elkaar, op een laptop naast elkaar (groot.css). */
const blok = (naam, html) => (html ? `<section class="pblok ${naam}">${html}</section>` : '');
const profielDeel = () => blok('pmij', mijBlok()) + (profileStats().seen ? blok('pvier', favorieten()) + blok('plaatst', laatst()) + blok('pcijfers', cijfersBlok()) + blok('pjaren', jarenBlok()) + blok('pmijl', mijlpalenBlok()) : nogNiets())
  + blok('pkijk', kijkStrook()) + blok('plijst', lijstenBlok());

/* --- onderdelen Films en Lijsten --- */
function filmsDeel() {
  const films = myFilms(); if (!films.length) return nogNiets();
  const s = profileStats();
  const sorteer = `<label class="psort"><span class="vo">${t('profiel.sorteren')}</span><select id="psort">${['datum', 'cijfer', 'titel'].map(k => `<option value="${k}"${S.sort === k ? ' selected' : ''}>${t('profiel.sort.' + k)}</option>`).join('')}</select>${svg('down', 2.4)}</label>`;
  return [`<div class="pregel"><span>${t('profiel.films', { n: s.seen })}${s.avg ? t('profiel.metGemiddeld', { c: fmtR(s.avg) }) : ''}</span>${sorteer}</div>`,
    vensterHtml('profiel-films', films, d => afficheKnop(d.id, titelVan(d), { custom: d.custom }), { cls: 'drie wand' })];
}
/** Je kijklijst staat altijd vooraan, daarna je eigen lijsten. */
function lijstenDeel() {
  const mk = makers(), kijklijst = { name: t('ui.kijklijst'), items: heleKijklijst(), attr: 'data-act="kijklijst"' };
  return sectieKop(t('lijsten.mijnLijsten'), link('data-act="lmake"', t('lijsten.nieuweLijst'))) + listsGrid(Infinity, kijklijst)
    + (mk.length ? sectieKop(t('profiel.makers')) + `<div class="hscroll">${mk.map(p => `<button class="mk" data-person="${p.id}" data-pname="${esc(p.name)}"><span class="ph">${p.foto ? `<img src="${IMG}w185${p.foto}" alt="" loading="lazy">` : `<i>${esc(p.init)}</i>`}</span><b>${esc(p.name)}</b></button>`).join('')}</div>` : '');
}

const DEEL = {
  profiel: profielDeel, films: filmsDeel, lijsten: lijstenDeel,
  dagboek: () => (profileStats().seen ? dagboekDeel(years()) : nogNiets())
};
export function viewProfiel(m) {
  if (!DEEL[S.cv]) S.cv = 'profiel';
  if (!$('.pdeel', m)) m.innerHTML = `<div class="pbalk"></div><div class="phouder"></div><div class="pdeel" role="tabpanel"></div>`;
  zetHtml($('.pbalk', m), `${naamRij()}<div class="ptabs" role="tablist">${DELEN.map(k => `<button role="tab" data-cv="${k}" aria-selected="${S.cv === k}">${t('profiel.deel.' + k)}</button>`).join('')}</div>`);
  zetHtml($('.phouder', m), kopHtml());
  const deel = (!profileStats().seen && onderwegHtml()) || DEEL[S.cv](), vak = $('.pdeel', m);
  if (typeof deel === 'string') { zetHtml(vak, deel); return }
  zetHtml(vak, '<div></div><div></div>');   // twee stukken: het keuzemenu 'Sorteren' blijft open als er intussen affiches binnenkomen
  deel.forEach((h, i) => zetHtml(vak.children[i], h));
}
