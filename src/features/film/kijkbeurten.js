// 'Jouw kijkbeurten' op de filmpagina: elke keer dat je de film zag, en de invoer (nieuw of aanpassen). Wat de knoppen doen staat in actions.js.
import { esc, fmtR, fmtDate, today, EERSTE_DAG } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { mascotte } from '../../ui/mascotte.js';
import { flags } from '../../flags.js';
import { sectieKop } from '../../ui/balk.js';
import { sterrenVulling, sterrenStijl, leesSterren } from '../../ui/stars.js';
import { sterrenTekst } from '../../ui/affiche.js';
import { sterrenMaatje } from '../mascotte/screen.js';
import { keuzeHtml, openbaarLabel } from '../reviews/screen.js';
import { opVolgorde, verderop, zinVan, EERST } from './tijdlijn.js';
import { revMax } from './logic.js';

/** Vijf sterren om op te tikken of over te vegen (stars.js). Er staat er altijd maar één op het scherm: in de invoer, of in het menu. */
export const sterrenInvoer = rt => `<div class="sterren" id="srow" role="slider" tabindex="0" aria-label="${t('film.sterrenLabel')}" aria-valuemin="0.5" aria-valuemax="5" aria-valuenow="${(rt || 0) / 20}" aria-valuetext="${rt ? sterrenTekst(rt) : t('film.nogGeenCijfer')}" style="${sterrenStijl(rt)}">${sterrenVulling}</div>`;
/** De sterren met je cijfer ernaast (en je maatje, als dat aan staat). */
const sterrenHtml = c => `<div class="beoordeel">${sterrenInvoer(c.rt)}<span class="sval" id="sval" aria-hidden="true">${c.rt ? fmtR(c.rt) : ''}</span>${sterrenMaatje(c.rt || 70)}</div>`;

const verwijder = (c, i) => `<button class="dng" data-dl="${i}">${c.confirm === 'log' + i ? t('film.nogmaalsVerwijderen') : t('film.verwijderen')}</button>`;

/** De invoer. i = plek van de kijkbeurt die je aanpast, of null voor een nieuwe. */
function invoerHtml(c, herteken, i = null) {
  const nieuw = i === null;
  return `<div class="finvoer">${sterrenHtml(c)}
  <label class="lab" for="dt">${t('film.gezienOpLabel')}</label><input class="field" id="dt" type="date" value="${c.date}" min="${EERSTE_DAG}" max="${today()}">
  <label class="lab" for="rev">${t('film.reviewPh')}</label><textarea class="field citaat" id="rev" maxlength="${revMax(c)}">${esc(c.rev)}</textarea>
  ${keuzeHtml(c, herteken)}
  <div class="fklaar"><button class="btn pri" data-act="${nieuw ? 'save' : 'kbDicht'}">${nieuw ? t('film.opslaan') : t('film.klaar')}</button>
  ${nieuw ? `<button class="btn ghost" data-act="kbDicht">${t('film.annulerenKort')}</button>` : verwijder(c, i)}</div></div>`;
}

/** De dag van een kijkbeurt in woorden. */
export const dagTekst = d => (d === today() ? t('film.vandaag') : fmtDate(d) || t('film.datumOnbekend'));

/** Eén kijkbeurt: de dag, je sterren en je review. Bij de nieuwste staat een knop om iets toe te voegen of aan te passen; bij een oudere komen de
 *  knoppen na een tik op de regel. */
function beurtHtml(c, { l, i }, k, herteken) {
  const open = c.open === i, kop = `${dagTekst(l.d)}<small>${openbaarLabel(l)}</small>`;
  if (c.log === l) return `<li><b class="fdag">${dagTekst(l.d)}</b>${invoerHtml(c, herteken, i)}</li>`;
  const sterren = l.r ? `<span class="fster">${leesSterren(l.r)}<span class="vo">${sterrenTekst(l.r)}</span></span>` : '';
  const pas = `<button data-kb-pas="${i}">${!k && !l.rev ? t('film.reviewToevoegen') : t('film.aanpassen')}</button>`;
  return `<li><div class="fbeurt">${k ? `<button class="fdag" data-kb-open="${i}" aria-expanded="${open}">${kop}</button>` : `<b class="fdag">${kop}</b>`}${sterren}</div>${l.rev ? `<p class="citaat">${esc(l.rev)}</p>` : ''}${!k || open ? `<div class="fpas">${pas}${k ? verwijder(c, i) : ''}</div>` : ''}</li>`;
}

/** Eén zin van je maatje, onder je kijkbeurten (tijdlijn.js). Niets als er niets te zeggen is of het maatje uit staat. */
function zinHtml(c) {
  const z = flags.mascotte && zinVan(c.d.logs, c.net); if (!z) return '';
  const keer = z.n <= 5 ? t('film.keer.' + z.n) : t('film.keerN', { n: z.n });
  const actie = c.net ? (z.soort === 'hoger' || z.soort === 'vijf' ? 'juich' : 'klap') : undefined;
  return `<div class="fzin">${mascotte({ actie, eenKeer: `film-${c.f.id}-${z.n}`, maat: 'var(--mascotte-zin)' })}<p>${t('film.zin.' + z.soort, { keer, s: fmtR(z.verschil) })}</p></div>`;
}

/** Het hele blok; leeg zolang je de film niet zag en ook niets aan het invullen bent. herteken = na het laden van je profiel. */
export function kijkbeurtenHtml(c, herteken) {
  const lijst = opVolgorde(c.d.logs), zicht = c.alle || verderop(c.d.logs, c.log) ? lijst : lijst.slice(0, EERST); if (!lijst.length && !c.invoer) return '';
  return `${sectieKop(t('film.jouwKijkbeurten'))}${c.invoer === 'nieuw' ? invoerHtml(c, herteken) : ''}
  ${lijst.length ? `<ol class="ftijd">${zicht.map((x, k) => beurtHtml(c, x, k, herteken)).join('')}</ol>` : ''}${zicht.length < lijst.length ? `<button class="linkbtn" data-act="kbAlle">${t('film.toonAlle', { n: lijst.length })}</button>` : ''}
  ${c.invoer ? '' : zinHtml(c)}`;
}
