// Kiezen waar je in zoekt (waar.js): de knoppen onder het zoekveld, en 'Annuleren'. En wie er dan zoekt: films in logic.js, vrienden bij de bron van de tab
// Vrienden, en regisseurs, acteurs en studio's in makers-logic.js.
import { $, stopScroll } from '../../core/dom.js';
import { registerActions, registerAttrs, accountNodig } from '../../core/actions.js';
import { S, markStale, onRender } from '../../core/shell.js';
import { genavigeerd } from '../../core/router.js';
import { vergeetStand } from '../../core/tabstand.js';
import { onthoudVak } from '../../ui/beweeg/vak.js';
import { bron } from '../vrienden/bron.js';
import { onlineSearch, resetQuery, zoekOpnieuw } from './logic.js';
import { makersOpnieuw, zoekMakers } from './makers-logic.js';
import { renderResults } from './screen.js';
import { verlaatVeld } from './veld.js';
import { inFilms, inMakers, inVrienden, metVrienden, waarNu } from './waar.js';

/** De bron van Vrienden laten zoeken op wat er staat. Zoek je iets anders, dan wist dit de vorige uitkomst. Kun je hier geen vrienden zoeken, dan blijft de bron met rust. */
export const zoekWie = () => { if (metVrienden()) bron().zoekMensen(inVrienden() ? S.q : '') };
/** Er is getypt: zoeken waar je nu in zoekt. klaar() als er iets binnen is (de bron van Vrienden meldt zich zelf: vrienden-actions.js). */
export const zoekGetypt = klaar => { if (inVrienden()) zoekWie(); else if (inMakers()) zoekMakers(S.q, klaar); else onlineSearch(klaar) };
/** De knop 'Opnieuw' na een fout. */
export const zoekNogEens = klaar => { if (inVrienden()) zoekWie(); else if (inMakers()) makersOpnieuw(S.q, klaar); else zoekOpnieuw(klaar) };
/** Kies waar je in zoekt, met dit zoekwoord in het veld. */
export function zetWaar(waar, q = S.q) {
  S.zoekIn = waar; resetQuery(); S.q = q; const veld = $('#q'); if (veld) veld.value = q;
  zoekWie();
}
const GEKOZEN = '.zwaar [aria-selected="true"]';
const teken = () => { renderResults(); stopScroll($('#scroller'), 0); genavigeerd() };

/** Een van de knoppen. Je zoekwoord blijft staan en geldt meteen voor de andere. */
function kies(waar) { if (waar === waarNu() || (waar === 'vrienden' && accountNodig('vrienden'))) return; const erna = onthoudVak($(GEKOZEN)); zetWaar(waar); teken(); erna($(GEKOZEN)) }
/** 'Annuleren': het veld leeg en terug op zijn plek, en weer films. Je filters blijven. Typte je niets, dan blijf je staan waar je was. */
function stop() { if (S.q || !inFilms()) { zetWaar('films', ''); teken() } verlaatVeld() }

registerAttrs({ zoekIn: (b, e, v) => kies(v) });
registerActions({ zoekStop: stop });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.isComposing && $('#sheet').hidden && e.target.closest?.('.zkop.open')) { e.preventDefault(); stop() } });

// Naar een andere tab: de volgende keer begin je weer bij films, bovenaan. Een gebruikersnaam blijft niet staan; de naam van een maker wel, net als een film.
onRender(() => {
  if (S.tab === 'browse') return;
  verlaatVeld(); if (inFilms() || (inMakers() && S.q)) return;
  zetWaar('films', ''); vergeetStand('browse'); markStale('browse');
});
