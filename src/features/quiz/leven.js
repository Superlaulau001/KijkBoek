// Houdt de filmquiz bij zolang iemand ernaar kijkt: laat de tijd aftellen, en tekent opnieuw als de week een stap verder is (de groep gaat open, de uitslag
// is er). Eén klok voor alle schermen: een scherm zet alleen data-tot="<ms>" op het vak waar de resterende tijd moet staan.
import { keepTop, topS } from '../../core/sheets.js';
import { S, buildTab, onRender } from '../../core/shell.js';
import { isVoorgrond, opOnline, opVoorgrond } from '../../core/levensloop.js';
import { zodraLos } from '../../core/vinger.js';
import { bron, opWijziging, quizAan, zetWaar } from './bron.js';
import { aftelTekst } from './klok.js';
import { plekInWeek } from './logic.js';

let inZaal = () => false, klok = 0, plek = '', zelf = false;
/** fn() → is de laag om te spelen open? (spel-screen.js) */
export const zetInZaal = fn => { inZaal = fn };

/** Staat de kaart van de quiz in beeld: Vrienden, deel Groepen? Op een laptop blijft die lijst links staan als er rechts iets open is. */
const bijLijst = () => S.tab === 'sociaal' && S.soc === 'groepen';
/** Waar iemand nu naar de quiz kijkt: 'zaal', 'pagina', 'lijst' of null (ritme.js). */
export function waar() {
  if (!isVoorgrond() || !quizAan()) return null;
  if (inZaal()) return 'zaal';
  return topS()?.k === 'quiz' ? 'pagina' : bijLijst() ? 'lijst' : null;
}

/** Wat er van de quiz in beeld staat opnieuw tekenen. Wat gelijk bleef, blijft staan. */
export function teken() {
  if (topS()?.k === 'quiz') keepTop();
  if (bijLijst()) buildTab('sociaal');
}

/** De klok zegt dat er iets anders hoort te staan. Dat is bij iedereen op dezelfde tel, dus tekenen mag dan niet meteen ook ophalen (echt.js, kijk). */
const opDeTel = () => { zelf = true; try { teken() } finally { zelf = false } };

/** '2:41' in elk vak met data-tot. */
const telAf = nu => { for (const el of document.querySelectorAll('[data-tot]')) { const over = aftelTekst(+el.dataset.tot - nu); if (el.textContent !== over) el.textContent = over } };

function tik() {
  klok = 0; if (!waar()) return;
  const nu = bron().nu(), nieuw = plekInWeek(bron().stand(), nu);
  telAf(nu);
  if (nieuw !== plek) { const eerder = plek; plek = nieuw; if (eerder) zodraLos(opDeTel) }
  klok = setTimeout(tik, 1000 - nu % 1000 + 10);   // op de hele seconde van de server: zo springt het aftellen overal tegelijk
}
/** Een scherm van de quiz staat in beeld: ophalen als dat nodig is, en de klok laten lopen. Mag bij elke keer tekenen. */
export function kijkMee() {
  bron().kijk({ zelf }); plek = plekInWeek(bron().stand(), bron().nu());
  if (!klok) klok = setTimeout(tik, 0);
}

/** Alleen één keer, bij het starten van de app. */
export function begin() {
  zetWaar(waar); opWijziging(teken);
  const terug = () => { if (waar()) { bron().terug(); kijkMee() } };
  opVoorgrond(terug); opOnline(terug);
  // zodra je Vrienden opent, ook als je bij Activiteiten begint: dan is de kaart er al als je op Groepen tikt, en schuift hij de groepen niet weg
  onRender(() => { if (S.tab === 'sociaal' && quizAan()) bron().alvast() });
}
