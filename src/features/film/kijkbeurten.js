// 'Jouw kijkbeurten' op het filmscherm: de tijdlijn, de invoer (nieuw of aanpassen) en je maatje. Wat de knoppen doen staat in actions.js.
import { esc, fmtR, fmtDate, today, EERSTE_DAG } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { mascotte } from '../../ui/mascotte.js';
import { flags } from '../../flags.js';
import { isBezoeker } from '../../core/bezoek.js';
import { sectieKop } from '../../ui/balk.js';
import { sterrenVulling, sterrenStijl, leesSterren } from '../../ui/stars.js';
import { sterrenTekst } from '../../ui/affiche.js';
import { sterrenMaatje } from '../mascotte/screen.js';
import { keuzeHtml, openbaarLabel } from '../reviews/screen.js';
import { opVolgorde, zinVan, EERST } from './tijdlijn.js';
import { revMax } from './logic.js';

/** Nog niet gezien: op je kijklijst zetten of eraf halen. */
export const kijklijstKnop = d => `<button class="btn stil" id="fkl" data-act="watch" aria-pressed="${!!d.watch}">${svg(d.watch ? 'check' : 'kijk', 2)}${d.watch ? t('film.opKijklijst') : t('film.zetOpKijklijst')}</button>`;

/** Je maatje, de sterren en je cijfer: tikken of vegen = beoordelen (stars.js). */
const sterrenHtml = c => `<div class="beoordeel"><div class="sterren" id="srow" role="slider" tabindex="0" aria-label="${t('film.sterrenLabel')}" aria-valuemin="0.5" aria-valuemax="5" aria-valuenow="${(c.rt || 0) / 20}" aria-valuetext="${c.rt ? sterrenTekst(c.rt) : t('film.nogGeenCijfer')}" style="${sterrenStijl(c.rt)}">${sterrenVulling}</div><span class="sval" id="sval" aria-hidden="true">${c.rt ? fmtR(c.rt) : ''}</span>${sterrenMaatje(c.rt || 70)}</div>`;

const verwijder = (c, i) => `<button class="dng" data-dl="${i}">${c.confirm === 'log' + i ? t('film.nogmaalsVerwijderen') : t('film.verwijderen')}</button>`;

/** De invoer. i = plek van de kijkbeurt die je aanpast, of null voor een nieuwe. */
function invoerHtml(c, herteken, i = null) {
  const nieuw = i === null;
  return `<div class="finvoer">${sterrenHtml(c)}
  <label class="lab" for="dt">${t('film.gezienOpLabel')}</label><input class="field" id="dt" type="date" value="${c.date}" min="${EERSTE_DAG}" max="${today()}">
  <label class="lab" for="rev">${t('film.reviewPh')}</label><textarea class="field citaat" id="rev" maxlength="${revMax(c)}">${esc(c.rev)}</textarea>
  ${keuzeHtml(c, herteken)}
  <div class="fklaar"><button class="btn pri" data-act="${nieuw ? 'save' : 'kbDicht'}">${nieuw ? t('film.opslaan') : t('film.klaar')}</button>
  ${nieuw ? (c.f.custom && !c.d.logs.length ? '' : `<button class="btn ghost" data-act="kbDicht">${t('film.annulerenKort')}</button>`) : verwijder(c, i)}</div></div>`;
}

/** Eén kijkbeurt. De nieuwste is groot, met 'Aanpassen'; bij een oudere staan de knoppen er na een tik op de datum. */
function beurtHtml(c, { l, i }, k, herteken) {
  const datum = fmtDate(l.d) || t('film.datumOnbekend'), open = c.open === i;
  if (c.log === l) return `<li class="nu"><b class="fdag">${datum}</b>${invoerHtml(c, herteken, i)}</li>`;
  const sterren = l.r ? `<span class="fster">${leesSterren(l.r)}<span class="vo">${sterrenTekst(l.r)}</span><b aria-hidden="true">${fmtR(l.r)}</b></span>` : '';
  const pas = `<button data-kb-pas="${i}">${t('film.aanpassen')}</button>`, kop = `${datum}<small>${openbaarLabel(l)}</small>`;
  return `<li${k ? '' : ' class="nu"'}>${k ? `<button class="fdag" data-kb-open="${i}" aria-expanded="${open}">${kop}</button>` : `<b class="fdag">${kop}</b>`}${sterren}${l.rev ? `<p class="citaat">${esc(l.rev)}</p>` : ''}${k ? (open ? `<div class="fpas">${pas}${verwijder(c, i)}</div>` : '') : `<div class="fpas">${pas}</div>`}</li>`;
}

/** Eén zin van je maatje, onder de tijdlijn (tijdlijn.js). Niets als er niets te zeggen is of het maatje uit staat. */
function zinHtml(c) {
  const z = flags.mascotte && zinVan(c.d.logs, c.net); if (!z) return '';
  const keer = z.n <= 5 ? t('film.keer.' + z.n) : t('film.keerN', { n: z.n });
  const actie = c.net ? (z.soort === 'hoger' || z.soort === 'vijf' ? 'juich' : 'klap') : undefined;
  return `<div class="fzin">${mascotte({ actie, eenKeer: `film-${c.f.id}-${z.n}`, maat: 'var(--mascotte-zin)' })}<p>${t('film.zin.' + z.soort, { keer, s: fmtR(z.verschil) })}</p></div>`;
}

/** Het hele blok. pick = kop 'Aanrader voor jou' enz., herteken = na het laden van je profiel. */
export function kijkbeurtenHtml(c, pick, herteken) {
  const { d } = c, lijst = opVolgorde(d.logs), gezien = lijst.length > 0, zicht = c.alle ? lijst : lijst.slice(0, EERST);
  const boven = c.invoer === 'nieuw' ? invoerHtml(c, herteken) : `<button class="fgezien" data-act="seen">${svg(gezien ? 'rw' : 'check', 2.2)}${gezien ? t('film.weerGezien') : t('film.ikHebHemGezien')}</button>${gezien ? '' : kijklijstKnop(d)}${isBezoeker() ? `<p class="small fzonder">${t('bezoek.film')}</p>` : ''}`;
  return `<section class="fkb">${pick}${sectieKop(t('film.jouwKijkbeurten'))}${boven}
  ${gezien ? `<ol class="ftijd">${zicht.map((x, k) => beurtHtml(c, x, k, herteken)).join('')}</ol>` : ''}${zicht.length < lijst.length ? `<button class="linkbtn" data-act="kbAlle">${t('film.toonAlle', { n: lijst.length })}</button>` : ''}
  ${c.invoer ? '' : zinHtml(c)}</section>`;
}
