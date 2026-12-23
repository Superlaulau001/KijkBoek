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
