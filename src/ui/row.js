// Filmrij in een lijst: affiche (met jouw cijfer), titel, onderregel en iets rechts.
import { esc } from '../core/format.js';
import { affiche } from './affiche.js';
import { scoreBadge } from './stars.js';

/**
 * Zonder affiche (geen TMDB) staat je cijfer als getal rechts.
 * @param {{id, posterHtml?:string, title:string, sub?:string, rightHtml?:string, rating?:number, rank?:number}} p
 */
export function filmRow({ id, posterHtml = '', title, sub = '', rightHtml = '', rating, rank }) {
  return `<li><button class="row" data-open="${id}">${rank ? `<span class="rank">${rank}</span>` : ''}${affiche(posterHtml, rating)}<span class="t"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</span>${rightHtml}${posterHtml ? '' : scoreBadge(rating)}</button></li>`;
}
