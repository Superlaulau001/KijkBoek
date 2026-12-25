// Wie is er ingelogd? Met flags.accounts uit: altijd de lokale gebruiker. Aan: het account in kb-account.
// kb-account ({id, email}) wordt bewaard bij inloggen en weggehaald bij uitloggen. Zo weet de app ook offline wie er is
// ingelogd: met een verlopen sessie (na een uur) en zonder netwerk geeft Supabase zelf geen gebruiker terug.
// De Supabase-code (core/auth/supabase.js) laadt pas als hij nodig is.
import { flags } from '../../flags.js';
import { LOKAAL } from './local.js';

const SLEUTEL = 'kb-account';

/** Het onthouden account: {id, email} of null. */
export function onthoudenAccount() {
  try { const a = JSON.parse(localStorage.getItem(SLEUTEL)); return a && a.id ? a : null } catch (e) { return null }
}
export function onthoud(a) { try { localStorage.setItem(SLEUTEL, JSON.stringify({ id: a.id, email: a.email || '' })) } catch (e) {} }
export function vergeet() { try { localStorage.removeItem(SLEUTEL) } catch (e) {} }
/** fn() als een ander tabblad het onthouden account verandert (in- of uitlogt). De browser meldt dat alleen aan de andere tabbladen. */
export const bijAnderAccount = fn => globalThis.addEventListener?.('storage', e => { if (e.key === SLEUTEL || e.key === null) fn() });

/** Huidige gebruiker: {id, lokaal, email?}. Met accounts en nog niemand ingelogd: de lokale gebruiker (de inlogpoort staat dan voor de app). */
export async function getUser() {
  if (!flags.accounts) return LOKAAL;
  const a = onthoudenAccount();
  return a ? { id: a.id, email: a.email, lokaal: false } : LOKAAL;
}

let geladen = null;
/** De Supabase-functies (inloggen, registreren, codes). Alleen met flags.accounts. We onthouden dat hij er is: ververs je de pagina, dan maakt de browser alleen nog af
 *  wat al klaarstaat. Een nieuwe import() komt dan niet meer terug, en wat je bij het weggaan nog stuurt (BIJ_WEGGAAN in supabase.js) ging nooit de deur uit. */
export function supabase() {
  if (!flags.accounts) return Promise.reject(new Error('Accounts staan uit (flags.accounts).'));
  return geladen ||= import('./supabase.js').catch(e => { geladen = null; throw e });
}
// Account verwijderen: core/sessie.js (verwijderAccount) → Edge Function account-verwijderen.
