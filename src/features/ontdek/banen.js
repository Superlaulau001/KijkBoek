// Welke kleurbanen (makers.js) open staan. De html van de pagina is altijd dezelfde, met alles dicht; dit klapt daarna open wat open stond.
import { $ } from '../../core/dom.js';
import { isGroot } from '../../core/groot.js';
import { toonFilms } from './films.js';

const open = new Set();
const knoppen = () => [...document.querySelectorAll('#v-ontdek [data-baan]')];
/** Op een breed scherm staan de banen in rijen van één, twee, één, twee (banen.css). Waar baan i van de n staat: breed = alleen op een rij
 *  (om de andere keer gespiegeld), tweede = de rechter van twee. */
export const plaats = (i, n) => (i % 3 === 2 ? 'tweede' : i % 3 === 0 || i === n - 1 ? 'breed' + (i % 6 === 3 ? ' spiegel' : '') : '');
/** De buur van baan i in dezelfde rij, of -1. */
export const buur = i => (i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : -1);

/** Na het tekenen: alles zoals het stond. */
export function zetBanen() {
  for (const b of knoppen()) {
    const op = open.has(b.dataset.baan), deel = document.getElementById(b.getAttribute('aria-controls'));
    if (op) toonFilms(deel);
    b.setAttribute('aria-expanded', String(op)); deel.hidden = !op;
  }
}
/** Een baan open of dicht. Twee banen naast elkaar delen de ruimte eronder, dus daar gaat de andere dicht. */
export function klap(id) {
  if (open.delete(id)) return zetBanen();
  const alle = knoppen(), i = alle.findIndex(b => b.dataset.baan === id); if (i < 0) return;
  if (isGroot()) open.delete(alle[buur(i)]?.dataset.baan);
  open.add(id); zetBanen(); inBeeld(alle[i]);
}
/** Klapt een baan open onder de rand van het scherm, dan rolt de pagina zover mee dat je er iets van ziet. De baan zelf blijft in beeld. */
function inBeeld(knop) {
  const sc = $('#scroller'), vak = sc.getBoundingClientRect(), deel = document.getElementById(knop.getAttribute('aria-controls')).getBoundingClientRect(), baan = knop.closest('.baan').getBoundingClientRect();
  const nodig = Math.min(deel.top + Math.min(deel.height, vak.height * .6) - vak.bottom, baan.top - vak.top);
  if (nodig > 8) sc.scrollBy({ top: nodig, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
export const allesDicht = () => open.clear();
