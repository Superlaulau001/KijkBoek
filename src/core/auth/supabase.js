// Inloggen bij Supabase (fase 1): e-mail + wachtwoord, e-mail bevestigen en wachtwoord vergeten met een code per mail.
// Alleen geladen als flags.accounts aan staat (via import() in core/auth/index.js), zodat supabase-js anders niet
// meekomt. Alle functies geven {ok:true, ...} of {fout:'<soort>'} terug; de schermen kiezen de tekst bij de soort.
// Codes in plaats van links: geen deep links of universal links nodig (zie docs/plan-fase1.md, 'Inloggen').
import { createClient } from '@supabase/supabase-js';
import { SUPABASE } from './project.js';
import { haalMetLimiet, LIMIET } from '../netwerk.js';

let client = null;
/** Alleen voor tests: een nep-client in plaats van de echte. */
export function zetClientVoorTest(c) { client = c }
/** De ene Supabase-client van de app (sessie in localStorage, ververst zichzelf). Ook voor core/store/server.js. */
export function geefClient() {
  if (!client) client = createClient(SUPABASE.url, SUPABASE.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    // elk verzoek met een tijdslimiet: supabase-js heeft er zelf geen, en een verzoek dat blijft hangen hield anders de
    // sync (en het verversen van de sessie, dus ook de filmgegevens via de server) voor altijd vast
    global: { fetch: (invoer, opties) => haalMetLimiet(invoer, opties, LIMIET.supabase) }
  });
  return client;
}

/** Supabase-fout → een korte soort voor het scherm. */
const opToestelOffline = () => globalThis.navigator?.onLine === false;

export function foutSoort(e) {
  if (!e) return null;
  const code = e.code || '', bericht = String(e.message || '').toLowerCase();
  // Verzoek kwam niet (leesbaar) terug. Dat is lang niet altijd 'geen internet': de iPhone blokkeert ook een foutantwoord
  // van de server zonder CORS-kop (getest: mailserver weigerde → 500 → 'Load failed'). Alleen offline als het toestel dat zegt.
  if (e.name === 'AuthRetryableFetchError' || e.status === 0 || /failed to fetch|network|load failed/.test(bericht)) return opToestelOffline() ? 'offline' : 'server';
  if (e.status >= 500) return /error sending .*(mail|confirmation|recovery)/.test(bericht) ? 'mail' : 'server';   // de maildienst ligt eruit
  if (code === 'invalid_credentials') return 'gegevens';
  if (code === 'email_not_confirmed') return 'niet-bevestigd';
  if (code === 'weak_password') return 'zwak';
  if (code === 'otp_expired' || code === 'otp_disabled' || code === 'bad_code_verifier') return 'code';
  if (code === 'email_address_invalid' || code === 'validation_failed') return 'email';
  if (code === 'signup_disabled') return 'gesloten';
  if (code === 'same_password') return 'zelfde';
  if (e.status === 429 || /^over_/.test(code)) return 'te-vaak';
  return 'onbekend';
}

const uit = (r, extra) => r.error ? { fout: foutSoort(r.error) } : { ok: true, ...extra };
const wie = s => s && s.user ? { id: s.user.id, email: s.user.email } : null;
async function veilig(fn) { try { return await fn() } catch (e) { return { fout: foutSoort(e) } } }

/**
 * Account maken. leeftijd16: het vinkje (verplicht). De datum komt in de metadata van het account (geen extra tabel).
 * Bestaat het adres al, dan zegt Supabase dat niet (anders kun je adressen raden): ook dan het code-scherm.
 * → {ok, bevestigen} of {fout}
 */
export function registreer(email, wachtwoord, { leeftijd16 } = {}) {
  if (!leeftijd16) return Promise.resolve({ fout: 'leeftijd' });
  return veilig(async () => {
    const r = await geefClient().auth.signUp({ email, password: wachtwoord, options: { data: { leeftijd16_op: new Date().toISOString() } } });
    return uit(r, { bevestigen: !r.data?.session, account: wie(r.data?.session) });
  });
}

/** Inloggen. → {ok, account} of {fout} (o.a. 'niet-bevestigd': dan eerst de code). */
export const logIn = (email, wachtwoord) => veilig(async () => {
  const r = await geefClient().auth.signInWithPassword({ email, password: wachtwoord });
  return uit(r, { account: wie(r.data?.session) });
});

/** Code uit de bevestigingsmail invullen. → {ok, account} */
export const bevestig = (email, code) => veilig(async () => {
  const r = await geefClient().auth.verifyOtp({ email, token: code, type: 'signup' });
  return uit(r, { account: wie(r.data?.session) });
});

/** Deze twee doen niets anders dan een mail sturen. Gaat er bij de server iets mis, dan is het dus de mail (Safari ziet vaak alleen 'Load failed'). */
const mailen = async fn => { const r = await veilig(fn); return r.fout === 'server' ? { fout: 'mail' } : r };
/** Bevestigingsmail nog een keer. */
export const stuurOpnieuw = email => mailen(async () => uit(await geefClient().auth.resend({ type: 'signup', email })));

/** Wachtwoord vergeten: stuurt een code. Supabase zegt niet of het adres bestaat. */
export const vraagCode = email => mailen(async () => uit(await geefClient().auth.resetPasswordForEmail(email)));

/**
 * Code uit de herstelmail + nieuw wachtwoord: daarna ben je ingelogd. → {ok, account} of {fout, codeGoed?}
 * Een code werkt maar één keer. Klopte de code wel maar lukte het wachtwoord niet (bijv. 'zelfde' of geen netwerk),
 * dan komt codeGoed mee: de volgende poging (codeAlGoed) slaat de code over, anders zou je een nieuwe mail nodig hebben.
 */
export const nieuwWachtwoord = (email, code, wachtwoord, { codeAlGoed = false } = {}) => veilig(async () => {
  const c = geefClient();
  if (!codeAlGoed) {
    const r = await c.auth.verifyOtp({ email, token: code, type: 'recovery' });
    if (r.error) return { fout: foutSoort(r.error) };
  }
  const u = await c.auth.updateUser({ password: wachtwoord });
  if (u.error) return { fout: foutSoort(u.error), codeGoed: true };
  return { ok: true, account: wie({ user: u.data?.user }) };
});

/** Uitloggen op dit toestel (andere toestellen blijven ingelogd). Lukt ook offline: de sessie gaat dan alleen lokaal weg. */
export const logUit = () => veilig(async () => uit(await geefClient().auth.signOut({ scope: 'local' })));

/**
 * Account verwijderen via de Edge Function account-verwijderen (alleen je eigen account; de functie haalt het id uit
 * de sessie). → {ok} of {fout: 'offline' | 'niet-ingelogd' | 'mislukt'}
 */
export const verwijderAccount = () => veilig(async () => {
  const { error } = await geefClient().functions.invoke('account-verwijderen', { method: 'POST' });
  if (!error) return { ok: true };
  if (error.name === 'FunctionsFetchError' || error.name === 'FunctionsRelayError') return { fout: opToestelOffline() ? 'offline' : 'mislukt' };
  const status = error.context && error.context.status;
  return { fout: status === 401 ? 'niet-ingelogd' : 'mislukt' };
});

/** Wat Supabase over je account weet, voor 'Mijn gegevens downloaden' (vers van de server). → object of null (offline) */
export async function accountInfo() {
  try {
    const { data, error } = await geefClient().auth.getUser();
    if (error || !data || !data.user) return null;
    const u = data.user, m = u.user_metadata || {};
    return { id: u.id, email: u.email, aangemaakt: u.created_at, bevestigd: u.email_confirmed_at || null, leeftijd16_op: m.leeftijd16_op || null };
  } catch (e) { return null }
}

/** Huidige sessie (kan verversen via het netwerk). → account of null; offline met een verlopen sessie ook null. */
export async function sessieAccount() {
  try { const r = await geefClient().auth.getSession(); return wie(r.data?.session) } catch (e) { return null }
}

/** Heeft Supabase een sessie, en van wie? → {id} | false (zeker geen sessie) | null (onbekend: offline met een verlopen
 *  sessie, of een fout). Anders dan sessieAccount maakt dit dat onderscheid: alleen 'zeker geen' mag naar de inlogpoort. */
export async function sessieVan() {
  try {
    const { data, error } = await geefClient().auth.getSession();
    if (data && data.session) return { id: data.session.user ? data.session.user.id : null };
    return error ? null : false;
  } catch (e) { return null }
}

/** Toegangstoken van de huidige sessie (ververst zichzelf als hij bijna verloopt), voor de Edge Function tmdb. → tekst of null */
export async function toegangsToken() {
  try { const r = await geefClient().auth.getSession(); return r.data?.session?.access_token || null } catch (e) { return null }
}

/** Vlaggen op afstand (app_vlaggen, ook zonder inloggen te lezen), voor core/opafstand.js. → rijen of null */
export async function leesVlaggen() {
  try { const { data, error } = await geefClient().from('app_vlaggen').select('naam,aan,waarde'); return error ? null : data } catch (e) { return null }
}

/** Seintje als Supabase de sessie echt kwijt is (bijv. account verwijderd op een ander toestel). */
export function bijAfgemeld(fn) {
  return geefClient().auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') setTimeout(fn) }).data.subscription.unsubscribe;
}
