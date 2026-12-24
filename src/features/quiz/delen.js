// Rustig tekenen. De quizpagina en de kaart worden elke paar seconden bijgewerkt (leven.js), terwijl jij leest of ergens op tikt. Daarom staat de tijd die aftelt
// niet in de html, en tekent de pagina per deel: wat hetzelfde bleef, raakt niemand aan.
import { bron } from './bron.js';
import { aftelTekst } from './klok.js';

/** Een vak waar de resterende tijd in komt. Leeg in de html: stond de tijd erin, dan was die elke seconde anders, en werd alles eromheen vervangen. */
export const klokVak = tot => `<b class="qtot" data-tot="${tot}"></b>`;
/** De tijd in de vakken die nog leeg zijn, meteen na het tekenen. Daarna houdt leven.js ze bij. */
export function vulKlokken() { const nu = bron().nu(); for (const el of document.querySelectorAll('.qtot:empty')) el.textContent = aftelTekst(+el.dataset.tot - nu) }
