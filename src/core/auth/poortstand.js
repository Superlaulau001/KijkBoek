// Je vroeg een code aan en ging naar je mail; iOS kan de app intussen sluiten. Dan gaat de inlogpoort bij het openen verder op het codescherm.
// Alleen het scherm en het e-mailadres, hooguit zo lang als een code geldig is, en weg zodra je bent ingelogd of een ander scherm kiest.
const SLEUTEL = 'kb-poort', GELDIG_MS = 60 * 60e3;

export function onthoudPoort(scherm, email) { try { localStorage.setItem(SLEUTEL, JSON.stringify({ scherm, email, at: Date.now() })) } catch (e) {} }
export function vergeetPoort() { try { localStorage.removeItem(SLEUTEL) } catch (e) {} }
/** → {scherm, email}, of null als er niets (meer) is om verder te gaan. */
export function leesPoort() {
  let p = null; try { p = JSON.parse(localStorage.getItem(SLEUTEL)) } catch (e) {}
  const oud = p && Date.now() - p.at;
  if (p && p.scherm && p.email && oud >= 0 && oud < GELDIG_MS) return { scherm: p.scherm, email: p.email };
  vergeetPoort(); return null;
}

// Na uitloggen of verwijderen begint de app opnieuw (core/sessie.js). Wat de poort dan moet zeggen, gaat zo mee. Alleen voor dit tabblad.
const BERICHT = 'kb-poortbericht';
export function onthoudBericht(b) { try { if (b) sessionStorage.setItem(BERICHT, b) } catch (e) {} }
/** Het bericht, één keer. → tekst of '' */
export function neemBericht() { try { const b = sessionStorage.getItem(BERICHT); sessionStorage.removeItem(BERICHT); return b || '' } catch (e) { return '' } }

// 'Account verwijderen' is verstuurd, maar er is nog geen duidelijk antwoord: van welk account. Sluit je de app of valt het internet weg, dan kijken we het later na.
// zeker = het is weg, alleen moet hier nog alles opgeruimd worden. Zo weet een ander tabblad dat ook, en gaat het verder als de app er midden in dicht ging.
const SPOOR = 'kb-verwijderen', ZEKER = ' weg', leesSpoor = () => { try { return localStorage.getItem(SPOOR) } catch (e) { return null } };
export function zetSpoor(id, zeker = false) { try { localStorage.setItem(SPOOR, id + (zeker ? ZEKER : '')) } catch (e) {} }
export function wisSpoor() { try { localStorage.removeItem(SPOOR) } catch (e) {} }
export const verwijderSpoor = () => leesSpoor()?.replace(ZEKER, '') ?? null;
export const zekerWeg = id => !!id && leesSpoor() === id + ZEKER;
