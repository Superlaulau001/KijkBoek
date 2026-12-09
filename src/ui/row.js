// Filmrij in een lijst: poster, titel, onderregel, iets rechts en het cijfer.
import { esc } from '../core/format.js';
import { scoreBadge } from './stars.js';

/**
 * @param {{id, posterHtml?:string, title:string, sub?:string, rightHtml?:string, rating?:number, rank?:number}} p
 */
export function filmRow({ id, posterHtml = '', title, sub = '', rightHtml = '', rating, rank }) {
  return `<li><button class="row" data-open="${id}">${rank ? `<span class="rank">${rank}</span>` : ''}${posterHtml}<span class="t"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</span>${rightHtml}${scoreBadge(rating)}</button></li>`;
}
