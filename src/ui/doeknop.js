// Een knop die zelf vertelt hoe ver hij is: 'Inloggen', dan 'Even inloggen…' met een draaiend teken, en 'Ingelogd' met een vinkje. Het ene woord gaat over in het
// andere (beweeg/woord.js); met 'Verminder beweging' staat het er meteen. Gebruik hem waar je op de server wacht.
import { esc } from '../core/format.js';
import { svg } from './icon.js';
import { mag } from './beweeg/basis.js';
import { DUUR } from './beweeg/stappen.js';
import { onthoudTeken } from './beweeg/teken.js';
import { onthoudWoord } from './beweeg/woord.js';

const DRAAIER = '<i class="draaier"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5" opacity=".28"/><path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5"/></svg></i>';
const TEKEN = { rust: () => '', bezig: () => DRAAIER, klaar: () => svg('check', 2.6) };
/** Wat er in de knop staat. stand: 'rust', 'bezig' (met een draaiend teken) of 'klaar' (met een vinkje). */
export const doeTekst = (tekst, stand = 'rust') => `<span class="dteken">${TEKEN[stand]()}</span><span class="dwoord">${esc(tekst)}</span>`;
/** Zo'n knop als html, zoals button(). Zolang hij niet in rust is doet een tik niets. */
export const doeKnop = ({ tekst, stand, act, attrs = '' }) => `<button class="btn pri doe"${act ? ` data-act="${act}"` : ''}${stand === 'rust' ? '' : ' disabled'}${stand === 'bezig' ? ' aria-busy="true"' : ''}${attrs}>${doeTekst(tekst, stand)}</button>`;

/** Vóór het tekenen: const erna = onthoudDoe(knop). Erna: erna(de knop zoals hij nu is, zo lang (ms) eerst nog de oude). → een belofte: het woord staat er */
export function onthoudDoe(knop) {
  const woord = onthoudWoord(knop?.querySelector('.dwoord')), teken = onthoudTeken(knop, { duur: DUUR.doeTeken, vak: '.dteken' });
  return (nieuw, wacht) => { teken(nieuw, wacht); return woord(nieuw?.querySelector('.dwoord'), wacht) };
}
/** De knop zelf aanpassen, zonder dat het scherm eromheen opnieuw getekend wordt. */
export function zetDoe(knop, tekst, stand) { const erna = onthoudDoe(knop); knop.innerHTML = doeTekst(tekst, stand); return erna(knop) }
/** Het is gelukt: de knop zegt het, en blijft net lang genoeg staan om het te lezen. → true als dat te zien was (dan hoeft er geen melding meer bij) */
export async function zetKlaar(knop, tekst) {
  if (!mag() || !knop?.isConnected) return false;
  await zetDoe(knop, tekst, 'klaar'); await new Promise(r => setTimeout(r, DUUR.lees)); return true;
}
