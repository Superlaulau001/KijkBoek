// 'Samen gezien': groot affiche met jouw gele strook en de witte stroken van je vrienden (samen.js kiest de film).
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { docOf } from '../../core/films.js';
import { strookHtml, sterrenTekst } from '../../ui/strook.js';
import { bigPoster } from '../film/parts.js';
import { samenFilm } from './samen.js';

const mijnCijfer = id => { const d = docOf(id); return d && d.logs.length ? d.rating : null };

/** → {html, id} (html leeg als er nog geen cijfers van vrienden zijn). titel(id) → de titel van de film. */
export function samenBlok(items, titel) {
  const s = samenFilm(items, mijnCijfer); if (!s) return { html: '', id: null };
  const rijen = [...(s.mijn ? [{ naam: t('vrienden.samenJij'), r: s.mijn, jij: true }] : []), ...s.vrienden], ti = titel(s.id);
  return { id: s.id, html: `<button class="samen" data-open="${s.id}"><span class="samenpo">${bigPoster(s.id, ti, 'w500')}</span>
    ${rijen.map((x, i) => `<span class="samenrij" style="--rij:${rijen.length - 1 - i}">${strookHtml(x.r, { wit: !x.jij, tekst: `<u>${esc(x.naam)}</u>` })}<span class="vo">${esc(x.naam)}: ${sterrenTekst(x.r)}</span></span>`).join('')}<b class="samentitel">${esc(ti)}</b></button>` };
}
