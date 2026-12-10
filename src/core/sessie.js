// De sessie (fase 1, flags.accounts): wie is ingelogd, en wat er gebeurt bij inloggen, opstarten en uitloggen.
// Brengt core/auth (Supabase) en core/store (opslag + sync) samen, zodat die twee elkaar niet hoeven te kennen.
// De inlogpoort zelf is een feature (features/account); die meldt zich met opPoort().
//
// - Opstarten met een onthouden account: meteen de sync starten (ook offline; de sync wacht dan op 'online').
// - Inloggen: het account onthouden, de lokale gegevens overzetten (alleen met flags.overzetten, zie flags.js)
//   of gewoon naar het account wisselen, en de sync starten.
// - Uitloggen: eerst versturen wat nog niet verstuurd is; dan alles van dit account van het toestel.
import { flags } from '../flags.js';
import { store } from './store/index.js';
import { maakServer } from './store/server.js';
import { onthoudenAccount, onthoud, vergeet, supabase } from './auth/index.js';

const poort = [];
/** De inlogpoort tonen als er niemand is ingelogd. fn() tekent hem (features/account). */
export const opPoort = fn => { poort.push(fn); };
const toonPoort = () => poort.forEach(f => f());

let stopSync = () => {}, zelfUit = false, sb = null, naarServer = c => maakServer(c);

/** 'Nu synchroniseren' koppelen aan: de verbinding komt terug, de app komt weer naar voren. */
function luister(nu) {
  const zichtbaar = () => { if (document.visibilityState === 'visible') nu() };
  addEventListener('online', nu); document.addEventListener('visibilitychange', zichtbaar);
  return () => { removeEventListener('online', nu); document.removeEventListener('visibilitychange', zichtbaar) };
}

async function koppel(account) {
  if (flags.overzetten) {
    try { const r = await store.zetOverNaar(account.id, naarServer(sb.geefClient())); if (r.fout) console.warn('Overzetten nog niet gelukt:', r.fout) }
    catch (e) { console.warn('Overzetten nog niet gelukt (offline?), volgende keer opnieuw:', e) }
  }
  // ook als overzetten (nog) niet lukte: de lokale gegevens blijven dan apart staan en gaan nooit zonder samenvoegen mee
  if (store.status().gebruiker !== account.id) await store.wisselNaar(account.id);
  stopSync();
  stopSync = store.koppelSync(naarServer(sb.geefClient()), { luister });
}

/** Supabase is de sessie echt kwijt (verlopen of op een ander toestel weggehaald): opnieuw inloggen.
 *  Niets wissen: wat nog niet verstuurd is, gaat mee na het inloggen met hetzelfde account. */
function afgemeld() {
  if (zelfUit) return;
  stopSync(); stopSync = () => {}; vergeet(); toonPoort();
}

/** Bij het opstarten, na store.init(). Zonder flags.accounts: niets. Tests geven een nep-Supabase en nep-server mee. */
export async function startSessie({ laad = supabase, server } = {}) {
  if (!flags.accounts) return;
  sb = await laad(); if (server) naarServer = server;
  sb.bijAfgemeld(afgemeld);
  const a = onthoudenAccount() || await sb.sessieAccount();
  if (!a) return toonPoort();
  onthoud(a);
  await koppel(a);
}

/** Na een geslaagde login (of bevestiging met code) vanuit de inlogpoort. */
export async function naInloggen(account) {
  zelfUit = false; onthoud(account);
  await koppel(account);
}

/** Het ingelogde account ({id, email}) of null. */
export const ingelogd = () => (flags.accounts ? onthoudenAccount() : null);

/**
 * Uitloggen. Eerst synchroniseren; staat er daarna nog iets dat niet verstuurd is (offline), dan zonder `toch`
 * → {nietVerstuurd: n} (het scherm waarschuwt). Anders: uitloggen, het account van het toestel, de poort. → {ok}
 */
export async function uitloggen({ toch = false } = {}) {
  await store.syncNu();
  const n = store.status().nietVerstuurd;
  if (n && !toch) return { nietVerstuurd: n };
  zelfUit = true;
  await stopSync(); stopSync = () => {};   // wacht een lopende ronde af, daarna geen nieuwe meer
  await sb.logUit();                       // haalt de sessie eerst lokaal weg, dus ook offline uitgelogd
  await store.wisAccount(); vergeet(); toonPoort();
  return { ok: true };
}
