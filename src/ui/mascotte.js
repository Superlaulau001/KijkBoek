// Mascotte (het maatje van de app): wat schermen en features gebruiken. Klein: de motor (ui/mascotte/) laadt pas
// als er voor het eerst een poppetje op het scherm komt. Staat uit met flags.mascotte (dan geeft mascotte() '').
// Gebruik: mascotte({ staat: 'slapen', maat: 96 }) in de HTML; andere stemming = data-mascotte op het element
// zetten; actie bij verschijnen = { actie: 'klap' }. Stemmingen, acties en maten: docs/mascotte.md.
import { flags } from '../flags.js';

export const MAATJES = ['klapper', 'spoel'];   // zelfde namen als ui/mascotte/figuren/index.js

const esc = s => String(s).replace(/[&"<>]/g, c => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' }[c]));

const gehad = new Set();
/**
 * HTML voor een poppetje. maat: getal (px) of CSS-waarde; zonder maat bepaalt de CSS het. label = tekst voor VoiceOver.
 * eenKeer: een naam; de actie speelt dan maar één keer per keer dat de app open is (schermen worden vaak opnieuw getekend).
 */
export function mascotte({ staat = 'rust', actie, eenKeer, maat, kader, klein, volg, label, figuur, klasse } = {}) {
  if (!flags.mascotte) return '';
  if (actie && eenKeer) { if (gehad.has(eenKeer)) actie = null; else gehad.add(eenKeer) }
  const a = [`class="mascotte${klasse ? ' ' + esc(klasse) : ''}"`, `data-mascotte="${esc(staat)}"`];
  if (figuur) a.push(`data-mascotte-figuur="${esc(figuur)}"`);
  if (actie) a.push(`data-mascotte-actie="${esc(actie)}"`);
  if (kader) a.push(`data-mascotte-kader="${esc(kader)}"`);
  if (klein != null) a.push(`data-mascotte-klein="${klein ? 1 : 0}"`);
  if (volg) a.push('data-mascotte-volg');
  if (label) a.push(`data-mascotte-label="${esc(label)}"`);
  if (maat) { const m = typeof maat === 'number' ? maat + 'px' : esc(maat); a.push(`style="width:${m};height:${m}"`) }
  return `<div ${a.join(' ')}></div>`;
}

let motor = null, laden = null, gekozen = MAATJES[0];
/** De motor laden (één keer) en starten, met het gekozen maatje vóór het eerste poppetje (geen verkeerd maatje). */
function laad() {
  laden ??= import('./mascotte/index.js').then(m => { motor = m; m.kiesFiguur(gekozen); m.startMascottes(); return m });
  return laden;
}

let gestart = false;
/** Eén keer bij het opstarten: zodra er een [data-mascotte] verschijnt, laadt de motor. */
export function startMascottes() {
  if (gestart || !flags.mascotte) return; gestart = true;
  if (document.querySelector('[data-mascotte]')) { laad(); return }
  const kijker = new MutationObserver(() => { if (document.querySelector('[data-mascotte]')) { kijker.disconnect(); laad() } });
  kijker.observe(document.body, { childList: true, subtree: true });
}

/** Kies het maatje voor de hele app ('klapper' | 'spoel'). Poppetjes die er al zijn, wisselen met een hupje. */
export function kiesFiguur(naam) {
  if (!MAATJES.includes(naam)) return;
  gekozen = naam;
  if (motor) motor.kiesFiguur(naam);
}

/** Actie bij alle poppetjes in beeld (bijv. 'juich'). Geen motor geladen = niemand in beeld = niets te doen. */
export const speelAlle = actie => (motor ? motor.speelAlle(actie) : Promise.resolve());

/** Actie bij het poppetje in dit element (laadt de motor als dat nog niet gebeurd is). */
export async function speel(el, actie) {
  if (!flags.mascotte || !el) return;
  const m = await laad(); const p = m.mascotteVan(el); if (p) await p.speel(actie);
}
