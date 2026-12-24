// De ronde knop op de filmpagina. Je ziet erop hoe het staat tussen jou en deze film, en een tik opent het menu (menu.js). Rolt hij uit beeld,
// dan komt hij klein onderin terug.
import { $, zetHtml } from '../../core/dom.js';
import { fmtR } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { onSheetClose } from '../../core/sheets.js';
import { svg, starI } from '../../ui/icon.js';

/** Hoe het staat: 'cijfer' | 'gezien' (nog zonder cijfer) | 'kijklijst' | 'nieuw'. d = je record van de film. */
export const standVan = d => (d.rating ? 'cijfer' : d.logs.length ? 'gezien' : d.watch ? 'kijklijst' : 'nieuw');
const GEZICHT = {
  cijfer: d => `${starI}<b>${fmtR(d.rating)}</b>`,
  gezien: () => svg('check', 2.6), kijklijst: () => svg('kijk', 2.2, 'currentColor'), nieuw: () => svg('plus', 2.4)
};
export function rondeKnop(d) {
  const stand = standVan(d);
  return `<button class="frond frond-${stand}" data-act="filmMenu" aria-haspopup="dialog" aria-label="${t('film.knop.' + stand, { s: fmtR(d.rating || 0) })}">${GEZICHT[stand](d)}</button>`;
}
/** Het menu ligt over de pagina: de knop erachter laat meteen zien wat je net deed. */
export function knopAchter(d) { for (const el of document.querySelectorAll('.achter #fknop, .achter #fdok')) zetHtml(el, rondeKnop(d)) }

let kijker = null, gevolgd = null;
/** Is de grote knop voor de helft uit beeld, dan komt de kleine (#fdok). Na elke keer tekenen aanroepen; dezelfde knop volgt hij maar één keer. */
export function volgKnop() {
  const p = $('#panel'), knop = $('#panel #fknop'); if (!knop || knop === gevolgd || typeof IntersectionObserver !== 'function') return;
  kijker?.disconnect(); gevolgd = knop;
  kijker = new IntersectionObserver(rij => {
    if (p.contains(knop)) $('#panel #fdok')?.classList.toggle('aan', rij[rij.length - 1].intersectionRatio < .5);   // ligt het menu erover, dan staat de pagina even ergens anders
  }, { root: p, threshold: .5 });
  kijker.observe(knop);
}
onSheetClose(() => { kijker?.disconnect(); kijker = gevolgd = null });
