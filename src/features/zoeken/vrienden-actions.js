// Kiezen tussen Films en Vrienden in Zoeken, en 'Vriend toevoegen' vanaf andere plekken. Wat je ziet staat in vrienden-screen.js.
import { $, stopScroll } from '../../core/dom.js';
import { registerActions, registerAttrs, accountNodig } from '../../core/actions.js';
import { closeSheet, onSheetClose, topS } from '../../core/sheets.js';
import { S, goTab, markStale, onRender } from '../../core/shell.js';
import { genavigeerd } from '../../core/router.js';
import { vergeetStand } from '../../core/tabstand.js';
import { zodraLos } from '../../core/vinger.js';
import { opOnline } from '../../core/levensloop.js';
import { bron, opWijziging } from '../vrienden/bron.js';
import { resetQuery } from './logic.js';
import { renderResults } from './screen.js';
import { verlaatVeld } from './veld.js';
import { inVrienden, metVrienden } from './waar.js';

/** De bron van Vrienden laten zoeken op wat er staat. Bij films wist dit de vorige uitkomst. Kun je hier geen vrienden zoeken, dan blijft de bron met rust. */
export const zoekWie = () => { if (metVrienden()) bron().zoekMensen(inVrienden() ? S.q : '') };
/** Kies waar je in zoekt, met dit zoekwoord in het veld. */
export function zetWaar(waar, q = S.q) {
  S.zoekIn = waar; resetQuery(); S.q = q; const veld = $('#q'); if (veld) veld.value = q;
  zoekWie();
}

/** Een van de twee knoppen. Je zoekwoord blijft staan en geldt meteen voor de andere. */
function kies(waar) {
  if (waar === S.zoekIn || (waar === 'vrienden' && accountNodig('vrienden'))) return;
  zetWaar(waar); renderResults(); stopScroll($('#scroller'), 0); genavigeerd();
}
registerAttrs({ zoekIn: (b, e, v) => kies(v) });
registerActions({
  /** 'Vriend toevoegen', waar je ook bent: naar Zoeken, met Vrienden al gekozen en het toetsenbord open. Typte je al een naam, dan gaat die mee. */
  zoekVrienden() {
    const d = topS(), q = d?.k === 'nieuwGesprek' ? d.q || '' : '';
    if (S.tab === 'browse') closeSheet(); else goTab('browse');
    zetWaar('vrienden', q); renderResults(); stopScroll($('#scroller'), 0); $('#q')?.focus({ preventScroll: true }); genavigeerd();
  }
}, { account: 'vrienden' });

// Naar een andere tab: de volgende keer begin je weer bij films, bovenaan. Je zoekwoord was een gebruikersnaam, dus dat gaat ook weg.
onRender(() => {
  if (S.tab === 'browse') return;
  verlaatVeld(); if (S.zoekIn === 'films') return;
  zetWaar('films', ''); vergeetStand('browse'); markStale('browse');
});
// Iemand gevonden, gevraagd of geaccepteerd, of net een profiel gemaakt: opnieuw tekenen. Niet onder je vinger.
const bij = () => { if (S.tab === 'browse' && inVrienden()) renderResults() };
opWijziging(wat => { if (wat !== 'film') zodraLos(bij) });
onSheetClose(bij);
opOnline(() => { if (inVrienden() && bron().anderen().stand === 'fout') zoekWie() });
