// Persoonsscherm: foto, hartje, jouw films en andere films.
import { $, zetHtml } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { IMG } from '../../core/tmdb/images.js';
import { filmOf } from '../../core/films.js';
import { openSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { mascotte } from '../../ui/mascotte.js';
import { svg } from '../../ui/icon.js';
import { filmRow } from '../film/parts.js';
import { isLiked, myFilmsWith, photoOf, credits, canLoad, showPhoto } from './logic.js';

export function personBody(desc) {
  const mine = myFilmsWith(desc.id);
  let h = `<div class="sect"><h4>${t('persoon.jouwFilms')}</h4>${mine.length ? `<ul class="list">${mine.map(x => filmRow({ id: x.d.id, t: x.d.t }, x.role)).join('')}</ul>` : `<p class="small" style="margin-top:0">${t('persoon.nogGeen')}</p>`}</div>`;
  const pc = credits(desc.id);
  if (pc && pc.length) {
    const ids = new Set(mine.map(x => x.d.id)), other = pc.filter(x => !ids.has(x.id)).slice(0, 20);
    if (other.length) h += `<div class="sect"><h4>${t('persoon.andereFilms')}</h4><ul class="list">${other.map(x => filmRow(filmOf(x.id), x.role)).join('')}</ul></div>`;
  } else if (canLoad() && !pc) h += `<p class="small laadregel">${mascotte({ staat: 'denken', maat: 'var(--mascotte-melding)' })}${t('persoon.laden')}</p>`;
  return h;
}

export function drawPerson(desc) {
  const ph = photoOf(desc.id);
  desc.ph = ph || desc.ph || ''; const liked = isLiked(desc.id);
  openSheet(`<div class="fhead" style="align-items:center">${showPhoto() ? `<span class="ph" style="width:76px;height:76px">${ph ? `<img src="${IMG}w185${ph}" alt="">` : ''}</span>` : ''}<div><h3 class="mq">${esc(desc.name)}</h3><button class="pill plike${liked ? ' on' : ''}" data-act="plike" aria-pressed="${liked}">${svg('heart', 2, liked ? 'currentColor' : 'none')}${t('film.favoriet')}</button></div></div><div id="pbody">${personBody(desc)}</div>`);
}

export function refreshPerson(desc) { const b = $('#pbody'); if (b) zetHtml(b, personBody(desc)) }
