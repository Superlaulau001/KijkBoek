// Vrienden, deel Groepen: per groep een kaart met een klein zaaltje, met het beeld van de laatste film op het doek.
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { avatar } from '../../ui/avatar.js';
import { svg } from '../../ui/icon.js';
import { breedBeeld } from '../film/parts.js';
import { stilTeken, teller } from '../chat/lijst-screen.js';
import { quizKaart } from '../quiz/kaart-screen.js';
import { bron } from '../vrienden/bron.js';
import { standHtml } from '../vrienden/stand.js';

const STOELEN = 7;
const stoel = p => `<span class="gstoel${p?.goud ? ' goud' : ''}">${p ? avatar(p.naam, p.id, { maat: 32, jij: p.jij }) : ''}<i></i></span>`;
/** Het zaaltje: doek met beeld (mag leeg zijn) en hooguit zeven stoelen; leeg = lege stoelen erbij. */
export const zaaltje = (leden, film, leeg = 0) => `<span class="gzaaltje" aria-hidden="true">${film ? breedBeeld(film.filmId, film.titel, { custom: film.custom }) : ''}<span class="gstoelen">${[...leden.slice(0, STOELEN), ...Array(leeg).fill(null)].map(stoel).join('')}</span></span>`;

const tk = (k, v) => t('groepen.' + k, v);
/** '23 mensen, Puck zag Paddington 2' */
const onder = g => {
  const n = tk('mensen', { n: g.aantal }), a = g.laatste; if (!a) return n;
  const titel = esc(a.custom && !a.wie.jij ? maskeer(a.titel) : a.titel);
  return a.wie.jij ? tk('jijZag', { n, t: titel }) : tk('zag', { n, naam: esc(a.wie.naam), t: titel });
};
const kaart = g => `<li><button class="gkaart" data-groep="${esc(g.id)}">${zaaltje(g.leden, g.laatste)}<span class="gonder"><span><b>${esc(maskeer(g.naam))}</b><small>${onder(g)}</small></span>${stilTeken(g.gedempt)}${teller(g.ongelezen, g.gedempt)}</span></button></li>`;

export function groepenDeel() {
  const s = bron().groepen();
  const nieuw = `<button class="gnieuw" data-act="nieuweGroep">${svg('groepplus', 2)}<span>${tk('nieuw')}</span></button>`;
  return quizKaart() + (standHtml(s, f => tk('fout.' + f), 'groepenOpnieuw')
    || (s.lijst.length ? `<ul class="gkaarten">${s.lijst.map(kaart).join('')}</ul>${nieuw}` : `<div class="gleeg">${zaaltje([], null, STOELEN)}<p><b>${tk('geen')}</b></p></div>${nieuw}`));
}
