// Wie is er ingelogd? Nu altijd de lokale gebruiker; in fase 1 komt hier de Supabase-sessie
// (Sign in with Apple + e-mail). De rest van de app vraagt de gebruiker alleen via deze functies op.
import { LOKAAL } from './local.js';

const listeners = new Set();

/** Huidige gebruiker: { id, lokaal }. */
export async function getUser() { return LOKAAL; }

/** Huidige sessie, of null als er niemand is ingelogd. Lokaal is er altijd een 'sessie'. */
export async function getSession() { return { user: LOKAAL }; }

/** Laat weten als de gebruiker wisselt (inloggen/uitloggen). Geeft een functie terug om te stoppen. */
export function onAuthChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/** Uitloggen. Lokaal: niets te doen. */
export async function signOut() {}

/** Account verwijderen (Apple-eis). Komt in fase 1 via een Supabase Edge Function. */
export async function deleteAccount() { throw new Error('Account verwijderen kan pas als er accounts zijn.'); }
