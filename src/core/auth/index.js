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

/** Huidige gebruiker: {id, lokaal, email?}. Met accounts en nog niemand ingelogd: de lokale gebruiker (de inlogpoort staat dan voor de app). */
export async function getUser() {
  if (!flags.accounts) return LOKAAL;
  const a = onthoudenAccount();
  return a ? { id: a.id, email: a.email, lokaal: false } : LOKAAL;
}

/** De Supabase-functies (inloggen, registreren, codes). Alleen met flags.accounts. */
export function supabase() {
  if (!flags.accounts) return Promise.reject(new Error('Accounts staan uit (flags.accounts).'));
  return import('./supabase.js');
}

/** Account verwijderen (Apple-eis). Komt in fase 1, deel 6, via een Supabase Edge Function. */
export async function deleteAccount() { throw new Error('Account verwijderen komt in deel 6.'); }
