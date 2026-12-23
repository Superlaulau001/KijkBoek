// Inloggen bij Supabase (fase 1): e-mail + wachtwoord, e-mail bevestigen en wachtwoord vergeten met een code per mail.
// Alleen geladen als flags.accounts aan staat (via import() in core/auth/index.js), zodat supabase-js anders niet
// meekomt. Alle functies geven {ok:true, ...} of {fout:'<soort>'} terug; de schermen kiezen de tekst bij de soort.
// Codes in plaats van links: geen deep links of universal links nodig (zie docs/plan-fase1.md, 'Inloggen').
import { createClient } from '@supabase/supabase-js';
import { SUPABASE } from './project.js';
import { haalMetLimiet, LIMIET, binnenTijd, zekerOffline } from '../netwerk.js';

/** Serverfuncties die alleen iets lezen: ook ophalen, al is het een POST. En 'stuur': hetzelfde bericht nog eens versturen geeft nooit een dubbel. */
const LEEST = /\/rpc\/(vrienden|geblokkeerden|zoek_profiel|gebruikersnaam_vrij|profiel_van|films_van|lijsten_van|reviews_van_film|activiteit|gesprekken|berichten|stuur|groep_leden|groep_zaal|groep_activiteit|mijn_groepen|ben_ik_geschorst|verborgen_tmdb_reviews|ontdek)$/;
/** Hoe lang een verzoek mag duren. Ophalen kort: één verzoek dat bleef hangen hield de sync minuten vast, ook als het internet allang terug was. */
export const limietVoor = (url, methode = 'GET') => (url.includes('/auth/v1/logout') ? LIMIET.supabaseUit : methode === 'GET' || LEEST.test(url) ? LIMIET.supabaseHaal : LIMIET.supabase);

/** Waar supabase-js de sessie bewaart (zijn eigen standaardnaam; anders was iedereen uitgelogd). */
const SESSIE = `sb-${new URL(SUPABASE.url).hostname.split('.')[0]}-auth-token`;
const uitgelogd = new Set();   // ververscodes van sessies die hier zijn uitgelogd terwijl supabase-js er nog mee bezig was (logUit)
/** Elk verzoek van supabase-js. Een uitgelogde sessie verversen: hetzelfde antwoord als van de server bij een sessie die niet meer bestaat. */
function haal(invoer, opties) {
  const url = String(invoer?.url || invoer);
  if (uitgelogd.size && url.includes('grant_type=refresh_token') && [...uitgelogd].some(c => String(opties?.body || '').includes(c)))
    return Promise.resolve(new Response('{"code":"refresh_token_not_found","error_code":"refresh_token_not_found","message":"uitgelogd"}', { status: 400, headers: { 'Content-Type': 'application/json' } }));
  return haalMetLimiet(invoer, opties, limietVoor(url, opties?.method));
}

let client = null;
/** Alleen voor tests: een nep-client in plaats van de echte. */
export function zetClientVoorTest(c) { client = c }
/** De ene Supabase-client van de app (sessie in localStorage, ververst zichzelf). Ook voor core/store/server.js. */
export function geefClient() {
  if (!client) client = createClient(SUPABASE.url, SUPABASE.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: SESSIE },
    // elk verzoek met een tijdslimiet: supabase-js heeft er zelf geen, en een verzoek dat blijft hangen hield anders de
    // sync (en het verversen van de sessie, dus ook de filmgegevens via de server) voor altijd vast
    global: { fetch: haal },
    // supabase-js haalt iets wat mislukt zelf nog drie keer op (na 1, 2 en 4 s). Zonder internet zag je dan zeven seconden 'Laden…', en een verzoek
    // dat bleef hangen duurde vier keer de tijdslimiet. Opnieuw proberen doen we zelf: de sync na een paar tellen, de schermen met een knop
    db: { retry: false }
  });
  return client;
}

/** Supabase-fout → een korte soort voor het scherm. */
export function foutSoort(e) {
  if (!e) return null;
  const code = e.code || '', bericht = String(e.message || '').toLowerCase();
  // Verzoek kwam niet (leesbaar) terug. Dat is lang niet altijd 'geen internet': de iPhone blokkeert ook een foutantwoord
  // van de server zonder CORS-kop (getest: mailserver weigerde → 500 → 'Load failed'). Alleen offline als het toestel dat zegt.
  if (e.name === 'AuthRetryableFetchError' || e.status === 0 || /failed to fetch|network|load failed/.test(bericht)) return zekerOffline() ? 'offline' : 'server';
  if (e.status >= 500) return 'server';
  if (code === 'invalid_credentials') return 'gegevens';
  if (code === 'email_not_confirmed') return 'niet-bevestigd';
  if (code === 'weak_password') return 'zwak';
  if (code === 'otp_expired' || code === 'otp_disabled' || code === 'bad_code_verifier') return 'code';
  if (code === 'validation_failed' && /password/.test(bericht)) return 'lang';   // boven de 72 tekens
  if (code === 'email_address_invalid' || code === 'validation_failed') return 'email';
  if (code === 'signup_disabled') return 'gesloten';
  if (code === 'same_password') return 'zelfde';
  if (/only request this after/.test(bericht)) return 'net-gestuurd';   // hooguit één mail per minuut: er is er net een onderweg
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

/** Bevestigingsmail nog een keer. */
export const stuurOpnieuw = email => veilig(async () => uit(await geefClient().auth.resend({ type: 'signup', email })));

/** Wachtwoord vergeten: stuurt een code. Supabase zegt niet of het adres bestaat. */
export const vraagCode = email => veilig(async () => uit(await geefClient().auth.resetPasswordForEmail(email)));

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

/**
 * Uitloggen op dit toestel (andere toestellen blijven ingelogd). Lukt ook offline: de sessie gaat dan alleen lokaal weg. Is de sessie verlopen en
 * is er geen internet, dan probeert supabase-js hem eerst een halve minuut te verversen. Daar wachten we niet op: dan halen we hem zelf weg.
 */
export const logUit = ({ wacht = zekerOffline() ? 500 : 3000 } = {}) => veilig(async () => {
  const r = await binnenTijd(geefClient().auth.signOut({ scope: 'local' }), wacht);
  if (r !== 'te-laat') return uit(r);
  try {
    const code = JSON.parse(localStorage.getItem(SESSIE))?.refresh_token; if (code) uitgelogd.add(code);   // eerst: wat nog loopt, stopt dan vanzelf
    [SESSIE, SESSIE + '-user', SESSIE + '-code-verifier'].forEach(k => localStorage.removeItem(k));
  } catch (e) {}
  return { ok: true };
});

/**
 * Account verwijderen via de Edge Function account-verwijderen (alleen je eigen account; de functie haalt het id uit
 * de sessie). → {ok} of {fout: 'offline' | 'niet-ingelogd' | 'mislukt'}
 */
export const verwijderAccount = () => veilig(async () => {
  const { error } = await geefClient().functions.invoke('account-verwijderen', { method: 'POST' });
  if (!error) return { ok: true };
  if (error.name === 'FunctionsFetchError' || error.name === 'FunctionsRelayError') return { fout: zekerOffline() ? 'offline' : 'mislukt' };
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
