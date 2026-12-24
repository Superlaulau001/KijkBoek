// De films van een bekende regisseur (bekend/bron.js): een rij beelden. Een tik opent het gewone filmscherm, en daar kun je de film een cijfer geven.
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { sectieKop } from '../../ui/balk.js';
import { filmBeeld } from './delen.js';

const kaart = f => `<button data-open="${+f.open}">${filmBeeld(f, '')}<b>${esc(f.titel)}</b><span class="zacht">${esc(f.jaar)}</span></button>`;

/** kop = al vertaald. later: pas tekenen als de kleurbaan opengaat (banen.js), want de iOS-app haalt elk beeld op dat op de pagina staat, ook in een dichte baan. */
export function filmRij(kop, films, { later = false } = {}) {
  if (!films?.length) return '';
  const rij = films.map(kaart).join('');
  return `<div class="mkook mkfilms">${sectieKop(kop)}<div class="hscroll">${later ? `<template>${rij}</template>` : rij}</div></div>`;
}
/** De baan ging open: nu wel. */
export const toonFilms = blok => blok.querySelectorAll('.mkfilms template').forEach(x => x.replaceWith(x.content));

export const filmKnop = f => `<button class="btn pri" data-open="${+f.open}">${t('ontdek.overFilm')}</button>`;
/** Naar de pagina van de regisseur, met alle films. */
export const allesKnop = m => `<button class="btn" data-person="${+m.persoon}" data-pname="${esc(m.naam)}">${t('ontdek.allesVan', { naam: esc(m.naam) })}</button>`;
/** We zeggen er altijd bij dat het een voorbeeld is: deze mensen weten niet dat ze hier staan. */
export const voorbeeldTekst = () => `<p class="mkvoorbeeld zacht">${t('ontdek.voorbeeldBekend')}</p>`;
