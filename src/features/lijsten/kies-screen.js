// Het venster 'In welke lijst?': je lijsten als affiches naast elkaar. Een tik zet de film erin: dan zit zijn poster op het affiche geplakt.
// Nog een tik haalt hem er weer uit. desc: {id, rij, net}. rij = de volgorde waarin ze staan, net = in deze lijst zette je hem zojuist.
import { $, zetRijen } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { filmOf } from '../../core/films.js';
import { META } from '../../core/tmdb/meta.js';
import { svg } from '../../ui/icon.js';
import { phHtml, pimg, poster } from '../film/parts.js';
import { afficheHtml, nieuweKnop } from './affiche.js';
import { affichesVan, lists, listOf, inList } from './logic.js';

/** Bij het openen: eerst de lijsten waar hij al in staat, dan de laatst gebruikte. Daarna blijft alles op zijn plek; alleen een nieuwe lijst komt vooraan. */
function volgorde(d) {
  if (d.rij) return [...lists().map(L => L.id).filter(id => !d.rij.includes(id)), ...d.rij];
  return [...lists()].sort((a, b) => inList(b, d.id) - inList(a, d.id) || (b.upd || 0) - (a.upd || 0)).map(L => L.id);
}
const plak = (f, net) => `<span class="lplak${net ? ' net' : ''}">${f.custom ? phHtml(f.t, true) : poster(f.id, 'w154', f.t)}</span><span class="lvink${net ? ' net' : ''}">${svg('check', 2.6)}</span>`;
/** Zijn poster en brede beeld laden hier alvast, onzichtbaar: na je tik plak je dan meteen een poster, en geen leeg vak. */
const vooraf = f => { const m = f.custom ? null : META.get(f.id); return [[m?.p, 'w154'], [m?.b, 'w780']].filter(x => x[0]).map(x => pimg(...x)) };

export function drawLPick(d) {
  const f = filmOf(d.id), a = new Map(affichesVan().map(x => [x.lid, x])); d.rij = volgorde(d).filter(id => a.has(id));
  const knop = id => {
    const erin = inList(listOf(id), d.id), x = a.get(id);
    return `<button class="lafk" data-ltog="${esc(id)}" aria-pressed="${erin}" aria-label="${esc(x.naam)}, ${t('lijsten.aantal', { n: x.aantal })}">${afficheHtml(x, erin ? plak(f, d.net === id) : '')}</button>`;
  };
  openSheet(`<div class="lkies"><div class="lkoprij"><h2>${t('lijsten.inWelke')}</h2>${nieuweKnop('lnew')}</div><p class="vo">${esc(f.t)}</p>
  <div id="lkrij"></div><button class="fmklaar" data-act="close">${t('lijsten.klaar')}</button></div>`);
  zetRijen($('#lkrij'), '<div class="hscroll lafrij" data-rij="lijsten"></div><div class="lvoor" aria-hidden="true" data-rij="vooraf"></div>', { lijsten: d.rij.map(knop), vooraf: vooraf(f) });   // alleen het affiche dat verandert wordt opnieuw getekend
  d.net = null;   // het plakken zie je één keer
}
