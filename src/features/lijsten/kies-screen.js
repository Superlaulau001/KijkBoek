// Het venster 'In welke lijst zet je …?': je lijsten onder elkaar, met op welke plek de film staat of komt te staan. Een tik zet hem erin, nog een tik haalt hem
// er weer uit. De plus maakt een nieuwe lijst met deze film er al in. desc: {id, rij}. rij = de volgorde waarin je lijsten staan.
import { $, zetHtml, zetRijen, kern } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { filmOf } from '../../core/films.js';
import { svg } from '../../ui/icon.js';
import { lists, listOf, inList, plekVan } from './logic.js';

/** Bij het openen: eerst de lijsten waar hij al in staat, dan de laatst gebruikte. Daarna blijft alles op zijn plek; alleen een nieuwe lijst komt vooraan. */
function volgorde(d) {
  if (d.rij) return [...lists().map(L => L.id).filter(id => !d.rij.includes(id)), ...d.rij].filter(listOf);
  return [...lists()].sort((a, b) => inList(b, d.id) - inList(a, d.id) || (b.upd || 0) - (a.upd || 0)).map(L => L.id);
}
function rij(id, film) {
  const L = listOf(id), erin = inList(L, film), n = plekVan(L, film);
  return `<button class="lkrij" data-ltog="${esc(id)}" aria-pressed="${erin}"><b>${esc(L.name)}</b><span>${t(erin ? 'lijsten.opNummer' : 'lijsten.wordtNummer', { n })}${erin ? svg('check', 2.4) : ''}</span></button>`;
}
export function drawLPick(d) {
  d.rij = volgorde(d);
  openSheet(`<div class="lkies"><div class="lkkop"><h2></h2><button class="lkplus" data-act="lnew" aria-label="${t('lijsten.nieuweLijst')}">${svg('plus', 2.2)}</button></div>
  <div id="lkrijen"></div><div class="lkvoet"><button class="fmklaar" data-act="close">${t('lijsten.klaar')}</button></div></div>`);
  const kop = t('lijsten.inWelke', { t: esc(filmOf(d.id).t) }); zetHtml($('#panel .lkkop h2'), kop, kern(kop));
  zetRijen($('#lkrijen'), '<div data-rij="lijsten"></div>', { lijsten: d.rij.map(id => rij(id, d.id)) });   // alleen de rij die verandert wordt opnieuw getekend
}
