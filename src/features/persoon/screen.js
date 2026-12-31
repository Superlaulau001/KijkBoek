// Persoonsscherm: foto, hartje, jouw films en andere films.
import { $, zetHtml } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { isBezoeker } from '../../core/bezoek.js';
import { IMG } from '../../core/tmdb/images.js';
import { filmOf } from '../../core/films.js';
import { openScherm } from '../../ui/scherm.js';
import { sectieKop } from '../../ui/balk.js';
import { t } from '../../core/i18n/index.js';
import { mascotte } from '../../ui/mascotte.js';
import { svg } from '../../ui/icon.js';
import { filmRow } from '../film/parts.js';
import { isLiked, myFilmsWith, photoOf, credits, creditsMislukt, canLoad, showPhoto } from './logic.js';

/** De films van iemand. Zolang de hele lijst er niet is, en we bij jou niets vonden, staat er ook niet dat je nog niets van diegene zag: misschien speelt hij een
 *  kleine rol in een film die je wel kent. */
export function personBody(desc) {
  const mine = myFilmsWith(desc.id), pc = credits(desc.id), gast = isBezoeker(), eerst = !gast && !mine.length;   // zonder account zijn er geen 'jouw films'
  let h = gast || (eerst && !pc && canLoad()) ? '' : `<div>${sectieKop(t('persoon.jouwFilms'))}${mine.length ? `<ul class="list">${mine.map(x => filmRow({ id: x.d.id, t: x.d.t }, x.role, { naam: x.naam })).join('')}</ul>` : `<p class="small">${t('persoon.nogGeen')}</p>`}</div>`;
  if (pc && pc.length) {
    const ids = new Set(mine.map(x => x.d.id)), other = pc.filter(x => !ids.has(x.id)).slice(0, 20);
    if (other.length) h += `<div>${sectieKop(t(gast ? 'persoon.films' : 'persoon.andereFilms'))}<ul class="list">${other.map(x => filmRow(filmOf(x.id), x.role, { naam: x.naam })).join('')}</ul></div>`;
  } else if (canLoad() && !pc && creditsMislukt(desc.id)) h += `<p class="small" role="status">${t(eerst ? 'persoon.misluktEerst' : 'persoon.mislukt')}</p><div class="acts"><button class="btn" data-act="popnieuw">${t('persoon.opnieuw')}</button></div>`;
  else if (canLoad() && !pc) h += `<p class="small laadregel">${mascotte({ staat: 'denken', maat: 'var(--mascotte-melding)' })}${t(eerst ? 'persoon.ladenEerst' : 'persoon.laden')}</p>`;
  return h;
}

export function drawPerson(desc) {
  const ph = photoOf(desc.id);
  desc.ph = ph || desc.ph || ''; const liked = isLiked(desc.id);
  const teken = showPhoto() ? `<span class="ph">${ph ? `<img src="${IMG}w185${ph}" alt="">` : ''}</span>` : '';
  const hart = `<button class="kn plike${liked ? ' on' : ''}" data-act="plike" aria-pressed="${liked}" aria-label="${t('film.favoriet')}">${svg('heart', 2, liked ? 'currentColor' : 'none')}</button>`;
  openScherm({ teken, titel: esc(desc.name), rechts: hart }, `<div id="pbody">${personBody(desc)}</div>`);
}

export function refreshPerson(desc) { const b = $('#pbody'); if (b) zetHtml(b, personBody(desc)) }
