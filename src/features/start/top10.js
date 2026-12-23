// De Top 10 op Start: nummer 1 groot, 2 en 3 naast elkaar, 4 tot en met 10 in een schuifrij. De grote cijfers zijn versiering;
// hun maten staan in style.css en rekenen mee met de breedte van het scherm, niet met de letterinstelling.
import { esc, fmtR } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { affiche } from '../../ui/affiche.js';
import { pimg } from '../film/parts.js';
import { topFilms, topLaadt } from './logic.js';

const plek = (n, knop) => `<li class="tt n${n}"><span class="ttn" aria-hidden="true"><i>${n}</i></span>${knop}</li>`;
const film = (x, i) => plek(i + 1, `<button class="ttp" data-open="${x.id}" aria-label="${t('start.topLabel', { t: esc(x.t), n: i + 1 })}${x.r ? t('start.jouwCijfer', { c: fmtR(x.r) }) : ''}">${affiche(`<span class="po">${pimg(x.p, i ? 'w185' : 'w342')}</span>`, x.r)}</button>`);
const leeg = (_, i) => plek(i + 1, '<span class="ttp skelet"><span class="po"></span></span>');

/** {html, rij}: nummer 4 tot en met 10 gaan los in de schuifrij (dom.js zetRijen), zodat die blijft staan als je een cijfer geeft. */
export function topTienHtml() {
  const films = topFilms(), laadt = !films.length && topLaadt();
  if (!films.length && !laadt) return { html: '', rij: [] };
  const li = laadt ? Array.from({ length: 10 }, leeg) : films.map(film);
  return { rij: li.slice(3), html: `<h2 class="vo">${t('start.populair')}</h2><div class="top10"${laadt ? ' aria-busy="true"' : ''}><ol>${li.slice(0, 3).join('')}</ol><ol class="hscroll" start="4" data-rij="top10"></ol></div>` };
}
