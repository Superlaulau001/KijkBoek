// Vrienden zoeken in Zoeken: 'Vriend toevoegen' vanaf andere plekken, en opnieuw tekenen als er iets verandert. Wat je ziet staat in vrienden-screen.js.
import { $, stopScroll } from '../../core/dom.js';
import { registerActions } from '../../core/actions.js';
import { closeSheet, onSheetClose, topS } from '../../core/sheets.js';
import { S, goTab } from '../../core/shell.js';
import { genavigeerd } from '../../core/router.js';
import { zodraLos } from '../../core/vinger.js';
import { opOnline } from '../../core/levensloop.js';
import { bron, opWijziging } from '../vrienden/bron.js';
import { naVerzoek } from '../vrienden/verzoek.js';
import { renderResults } from './screen.js';
import { zetWaar, zoekWie } from './waar-actions.js';
import { inVrienden } from './waar.js';

registerActions({
  /** 'Vriend toevoegen', waar je ook bent: naar Zoeken, met Vrienden al gekozen en het toetsenbord open. Typte je al een naam, dan gaat die mee. */
  zoekVrienden() {
    const d = topS(), q = d?.k === 'nieuwGesprek' ? d.q || '' : '';
    if (S.tab === 'browse') closeSheet(); else goTab('browse');
    zetWaar('vrienden', q); renderResults(); stopScroll($('#scroller'), 0); $('#q')?.focus({ preventScroll: true }); genavigeerd();
  }
}, { account: 'vrienden' });

// Iemand gevonden, gevraagd of geaccepteerd, of net een profiel gemaakt: opnieuw tekenen. Niet onder je vinger.
const bij = () => { if (S.tab === 'browse' && inVrienden()) renderResults() };
const straks = () => naVerzoek(bij);   // net iemand geaccepteerd: eerst zie je dat het gelukt is
export const ververs = () => (inVrienden() ? straks() : renderResults());
opWijziging(wat => { if (wat !== 'film') zodraLos(straks) });
onSheetClose(bij);
opOnline(() => { if (inVrienden() && bron().anderen().stand === 'fout') zoekWie() });
