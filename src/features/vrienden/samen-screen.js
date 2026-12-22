// 'Samen gezien': affiche met daarnaast jouw cijfer (gekleurde ster) en die van je vrienden (witte ster) (samen.js kiest de film).
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { docOf } from '../../core/films.js';
import { scoreBadge } from '../../ui/stars.js';
import { sterrenTekst } from '../../ui/affiche.js';
import { bigPoster } from '../film/parts.js';
import { samenFilm } from './samen.js';

const mijnCijfer = id => { const d = docOf(id); return d && d.logs.length ? d.rating : null };

/** → {html, id} (html leeg als er nog geen cijfers van vrienden zijn). titel(id) → de titel van de film. */
export function samenBlok(items, titel) {
  const s = samenFilm(items, mijnCijfer); if (!s) return { html: '', id: null };
  const rijen = [...(s.mijn ? [{ naam: t('vrienden.samenJij'), r: s.mijn, jij: true }] : []), ...s.vrienden], ti = titel(s.id);
  return { id: s.id, html: `<button class="samen" data-open="${s.id}"><span class="samenpo">${bigPoster(s.id, ti, 'w500')}</span>
    <span class="samentekst"><b>${esc(ti)}</b>${rijen.map(x => `<span class="samenrij"><span>${esc(x.naam)}</span><span aria-hidden="true">${scoreBadge(x.r, !x.jij)}</span><span class="vo">${sterrenTekst(x.r)}</span></span>`).join('')}</span></button>` };
}
