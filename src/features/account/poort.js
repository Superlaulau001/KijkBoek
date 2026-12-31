// De motor van de inlogpoort: naar een ander scherm, één verzoek tegelijk, en de app in. Voor de gewone schermen (index.js) en voor een account maken met je filmpas
// (maken-actions.js).
import { VERSCHOVEN } from '../../core/actions.js';
import { genavigeerd } from '../../core/router.js';
import { poortDicht } from '../../core/sessie.js';
import { closeSheet, sluitLagen } from '../../core/sheets.js';
import { render } from '../../core/shell.js';
import { feedback } from '../../core/feedback/index.js';
import { toonKlaar } from '../filmpas/klaar.js';
import { P, SCHERMEN, kiesScherm } from './logic.js';
import { onthoudStap } from './maken-screen.js';
import { leegPas } from './maken-stand.js';
import { formulier, sluitPoort, tekenPoort, zetBezig, zetBinnen, zetFout } from './screen.js';

let beurt = 0, gewisseld = 0;   // elk verzoek van de poort heeft een nummer; gewisseld = wanneer dit scherm kwam (ms)
/** Een snelle dubbeltik op 'Volgende': de tweede tik raakt de knop van de volgende stap, want die staat op dezelfde plek. */
export const netGewisseld = () => performance.now() - gewisseld < VERSCHOVEN;
/** Er staat iets anders: het antwoord op een verzoek dat nog loopt, hoort daar niet bij. */
export const nieuweBeurt = () => { beurt++; P.bezig = false };
export function naarScherm(s) {
  if (!SCHERMEN.includes(s)) return;
  const { email } = formulier(); if (email !== undefined) P.email = email.trim();   // al getypt: niet nog een keer hoeven doen
  nieuweBeurt(); kiesScherm(s); tekenPoort(); gewisseld = performance.now(); genavigeerd();
}
/** De poort gaat weg: er is iemand ingelogd, of je kijkt rond zonder account. */
export function naarApp() { nieuweBeurt(); kiesScherm('inloggen'); leegPas(); sluitPoort(); poortDicht() }
/** De app in. Keek je rond, dan komt alles opnieuw, met jouw films. Waar je was zet core/adres.js zo weer neer. */
function erin() { if (!P.basis) { sluitLagen(); closeSheet(); render() } naarApp() }
/** Er is iemand ingelogd: de knop zegt het nog net, en dan de app in. */
export async function gaBinnen() { feedback('ingelogd'); await zetBinnen(); erin() }
/** Je account is er, en je pas ook: 'Je pas is klaar'. Dat is al een pagina in de app zelf, boven op waar je was. De pas blijft staan en klapt open. */
export async function naarKlaar() { const erna = onthoudStap(); feedback('ingelogd'); erin(); await null; toonKlaar(erna) }   // null: core/adres.js zet eerst terug waar je was
/** Een verzoek van de poort, één tegelijk. → het antwoord. Ging je intussen naar een ander scherm, dan null: het hoort daar niet bij (behalve als je binnen bent).
 *  vertel = het verzoek van de hoofdknop: die zegt zelf hoe ver het is. */
export async function vraag(doe, vertel = false) {
  if (P.bezig) return null;
  const nr = ++beurt; zetFout(null); zetBezig(true, vertel);
  let r; try { r = await doe() } catch (e) { console.error(e); r = { fout: 'onbekend' } }
  if (nr !== beurt && !r.klaar) return null;
  if (!r.klaar) zetBezig(false, vertel);
  return r;
}
