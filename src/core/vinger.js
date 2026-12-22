// Ligt er een vinger op het scherm, dan wacht opnieuw tekenen even. Vervang je de knop onder een vinger, dan telt de tik op een
// iPhone niet (de knop die je indrukte bestaat bij het loslaten niet meer), en een venster dat je omlaag veegt blijft halverwege
// hangen. Vooral na een import of op een nieuwe telefoon komen er minutenlang gegevens binnen: dan ging één op de zes tikken verloren.
// Scrollen telt niet als vinger: dan neemt de browser het over (pointercancel) en kan er weer getekend worden.
export const VINGER = { na: 150, hooguit: 3000 };   // ms na het loslaten (de klik komt daar vlak na); en hooguit zo lang wachten

let ligt = false, klok = 0;
const wacht = new Set();

function los() {
  clearTimeout(klok); ligt = false;
  const l = [...wacht]; wacht.clear();
  for (const f of l) { try { f() } catch (e) { console.error(e) } }
}
const straks = ms => { clearTimeout(klok); klok = setTimeout(los, ms) };

/** Voer fn nu uit, of zodra de vinger van het scherm is. Dezelfde fn staat er dan maar één keer in. Voor wat er vanzelf
 *  binnenkomt; wat je met een tik doet, komt altijd meteen in beeld (bij de klik zelf is het wachten voorbij). */
export function zodraLos(fn) { if (ligt) wacht.add(fn); else fn() }

export function bewaakVinger(doc = document) {
  const opt = { capture: true, passive: true }, weg = () => { if (ligt) straks(VINGER.na) };
  doc.addEventListener('pointerdown', () => { ligt = true; straks(VINGER.hooguit) }, opt);
  for (const s of ['pointerup', 'pointercancel']) doc.addEventListener(s, weg, opt);
  doc.addEventListener('click', () => { if (ligt) { ligt = false; straks(0) } }, opt);
}
