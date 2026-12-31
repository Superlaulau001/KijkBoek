// Inloggen bij Supabase (fase 1): e-mail + wachtwoord, e-mail bevestigen en wachtwoord vergeten met een code per mail.
// Alleen geladen als flags.accounts aan staat (via import() in core/auth/index.js), zodat supabase-js anders niet
// meekomt. Alle functies geven {ok:true, ...} of {fout:'<soort>'} terug; de schermen kiezen de tekst bij de soort.
// Codes in plaats van links: geen deep links of universal links nodig (zie docs/plan-fase1.md, 'Inloggen').
import { createClient } from '@supabase/supabase-js';
import { SUPABASE } from './project.js';
import { haalMetLimiet, LIMIET, binnenTijd, zekerOffline } from '../netwerk.js';
import { gespreid } from '../geduld.js';
import { opOnline, opVoorgrond } from '../levensloop.js';

/** Serverfuncties die kort mogen duren, al is het een POST. Ze lezen alleen iets, of ze regelen één klein ding waar iemand op staat te wachten: een verzoek, een
 *  gesprek, een groep. Nog eens proberen mag bij allemaal: 'stuur' geeft nooit een dubbel bericht, en 'maak_groep' nooit een tweede groep. */
const DOET = 'stuur|vraag_vriend|accepteer_vriend|verwijder_vriend|blokkeer|deblokkeer|open_gesprek|verwijder_bericht|maak_groep|voeg_toe|haal_weg|hernoem_groep|maak_beheerder|verlaat_groep|demp';
const LEEST = 'vrienden|geblokkeerden|zoek_profiel|gebruikersnaam_vrij|profiel_van|films_van|lijsten_van|reviews_van_film|activiteit|gesprekken|berichten|groep_leden|groep_zaal|groepen_laatste|groep_activiteit|mijn_groepen|ben_ik_geschorst|verborgen_tmdb_reviews|ontdek|quiz_prijs';
const KORT = new RegExp(`/rpc/(${LEEST}|${DOET})$`);
/** De afbeelding van een bioscoopkaartje ophalen (core/gedeeld/quiz.js). */
const INLOGGEN = /grant_type=password/, KAARTJE = /\/storage\/v1\/object\/(authenticated\/)?kaartjes\//;
const VERVERST = /grant_type=refresh_token/;
/** De filmquiz: korte verzoeken die haast hebben. Nog eens sturen kan altijd: je doet maar één keer mee, en bij een antwoord telt het eerste. */
const QUIZ = /\/rpc\/quiz_(stand|meedoen|afmelden)$/, SPEL = /\/rpc\/quiz_(vraag|antwoord|uitkomst)$/;
/** Gaat vaak pas weg op het moment dat je de app verlaat: tot waar je las in een grote groep, en dat je wegging tijdens een quizvraag. Met keepalive komt het ook
 *  aan als je ververst of het tabblad sluit; anders breekt de browser het af. */
const BIJ_WEGGAAN = /\/rpc\/(gelezen|quiz_antwoord)$/;
/** Hoe lang een verzoek mag duren. Ophalen kort: één verzoek dat bleef hangen hield de sync minuten vast, ook als het internet allang terug was. */
export const limietVoor = (url, methode = 'GET') => (url.includes('/auth/v1/logout') ? LIMIET.supabaseUit : VERVERST.test(url) ? LIMIET.supabaseVers
  : SPEL.test(url) ? LIMIET.quizSpel : QUIZ.test(url) ? LIMIET.quiz : methode === 'GET' && KAARTJE.test(url) ? LIMIET.kaartje : methode === 'GET' || KORT.test(url) || INLOGGEN.test(url) ? LIMIET.supabaseHaal : LIMIET.supabase);

/** Waar supabase-js de sessie bewaart (zijn eigen standaardnaam; anders was iedereen uitgelogd). */
const SESSIE = `sb-${new URL(SUPABASE.url).hostname.split('.')[0]}-auth-token`;
const uitgelogd = new Set();   // ververscodes van sessies die hier zijn uitgelogd terwijl supabase-js er nog mee bezig was (logUit)
const alsJson = (tekst, status = 200) => new Response(tekst, { status, headers: { 'Content-Type': 'application/json' } });

/** Elk verzoek van supabase-js. Een uitgelogde sessie verversen: hetzelfde antwoord als van de server bij een sessie die niet meer bestaat. */
async function haal(invoer, opties) {
  const url = String(invoer?.url || invoer), ververst = VERVERST.test(url), ms = limietVoor(url, opties?.method);
  if (ververst && [...uitgelogd].some(c => String(opties?.body || '').includes(c))) return alsJson('{"code":"refresh_token_not_found","error_code":"refresh_token_not_found","message":"uitgelogd"}', 400);
  if (BIJ_WEGGAAN.test(url)) opties = { ...opties, keepalive: true };
  const r = await haalMetLimiet(invoer, opties, ms);
  if (ververst && !r.ok) return echtNee(r);
  if (r.ok && url.includes('/auth/v1/')) return opEigenKlok(r);
  if (r.status !== 401 || !/\/(rest|functions)\/v1\//.test(url)) return r;
  const headers = new Headers(opties?.headers), code = await nieuweCode((headers.get('Authorization') || '').slice(7)); if (!code) return r;
  headers.set('Authorization', 'Bearer ' + code); return haalMetLimiet(invoer, { ...opties, headers }, ms);
}

/** De sessie verversen lukte niet. Alleen een duidelijk nee van de server telt: 400, 401 of 403 met een foutcode. Al het andere (te druk, een storing, de
 *  inlogpagina van een wifi) gaat voorbij, maar supabase-js logt je dan uit. Als mislukt verzoek probeert hij het gewoon later opnieuw. */
async function echtNee(r) {
  const j = [400, 401, 403].includes(r.status) ? await r.clone().json().catch(() => null) : null;
  if (j && (j.error_code || j.code || j.error)) return r;
  throw new Error('Sessie verversen lukt nu niet (' + r.status + ')');
}

/** De server zegt tot hoe laat je sessie geldig is, op zijn klok. Loopt de klok van het toestel uren voor, dan ververste de app hem bij elk verzoek; loopt hij
 *  achter, dan uren te laat. Zonder dat tijdstip rekent supabase-js zelf: vanaf nu, op de klok van het toestel (expires_in). */
async function opEigenKlok(r) {
  const j = await r.clone().json().catch(() => null);
  if (!j?.expires_at || !j.expires_in) return r;
  delete j.expires_at; return alsJson(JSON.stringify(j), r.status);
}

const NOG_EENS_MS = 60e3; let gevraagd = null, gevraagdOp = 0;
/** Van welk account is deze toegangscode? */
const vanWie = code => { try { return JSON.parse(atob(code.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub } catch (e) { return null } };
/** De server keurt deze toegangscode af, maar volgens het toestel is hij nog geldig (iemand zette de klok terug): zelf verversen, hooguit eens per minuut.
 *  → een nieuwe, of null. Nooit die van een ander account: dan kwam wat jij verstuurde bij hem terecht. */
export async function nieuweCode(oud) {
  if (!vanWie(oud)) return null;   // er was niemand ingelogd
  let code = await toegangsToken();   // misschien ververste een ander verzoek hem net al
  if (code === oud) {
    if (!gevraagd || Math.abs(Date.now() - gevraagdOp) > NOG_EENS_MS) { gevraagdOp = Date.now(); gevraagd = geefClient().auth.refreshSession().catch(() => {}) }
    await gevraagd; code = await toegangsToken();
  }
  return code && code !== oud && vanWie(code) === vanWie(oud) ? code : null;
}

/** Mislukte het verversen net (geen internet), dan geeft supabase-js een minuut lang meteen die fout terug. Het internet is er weer, of je opent de app weer:
 *  dan mag het meteen opnieuw. lastRefreshFailure is van supabase-js zelf; test/auth-verversen.test.js merkt het als dat verandert. */
export function magWeerVerversen() { if (client?.auth && 'lastRefreshFailure' in client.auth) client.auth.lastRefreshFailure = null }
for (const op of [opOnline, opVoorgrond]) op(magWeerVerversen);

let client = null, metCodes = null;
/** Alleen voor tests: een nep-client in plaats van de echte. */
export function zetClientVoorTest(c) { client = metCodes = c; gevraagd = null }
/** Live valt bij een storing bij iedereen tegelijk weg. Zelf probeert supabase-js het bij iedereen na precies 1, 2, 5 en dan steeds 10 seconden weer. */
export const LIVE_OPNIEUW = [1000, 2000, 5000, 10_000, 20_000, 30_000];
const reconnectAfterMs = keer => gespreid(LIVE_OPNIEUW[Math.min(keer, LIVE_OPNIEUW.length) - 1] ?? LIVE_OPNIEUW[0]);
const VAST = { global: { fetch: haal }, db: { retry: false } };
/** De ene Supabase-client van de app (sessie in localStorage, ververst zichzelf). Ook voor core/store/server.js. */
export function geefClient() {
  if (!client) client = createClient(SUPABASE.url, SUPABASE.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: SESSIE },
    // fetch: elk verzoek met een tijdslimiet. supabase-js heeft er zelf geen, en een verzoek dat blijft hangen hield anders de
    // sync (en het verversen van de sessie, dus ook de filmgegevens via de server) voor altijd vast
    // retry: supabase-js haalt iets wat mislukt zelf nog drie keer op (na 1, 2 en 4 s). Zonder internet zag je dan zeven seconden 'Laden…', en een verzoek
    // dat bleef hangen duurde vier keer de tijdslimiet. Opnieuw proberen doen we zelf: de sync na een paar tellen, de schermen met een knop
    ...VAST, realtime: { reconnectAfterMs }
  });
  return client;
}
/** Voor een code uit de mail: een eigen client die niets op het toestel bewaart. Pas als ook je wachtwoord staat, gaat de sessie naar de echte (metCode). Stop je
 *  halverwege, dan is er dus niemand ingelogd: anders zat wie de app daarna opende, op een gedeelde computer in jouw account. */
const geefMetCodes = () => (metCodes ||= createClient(SUPABASE.url, SUPABASE.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: SESSIE + '-code' }, ...VAST }));

/** Supabase-fout → een korte soort voor het scherm. */
export function foutSoort(e) {
  if (!e) return null;
  const code = e.code || '', bericht = String(e.message || '').toLowerCase();
  // Verzoek kwam niet (leesbaar) terug. Dat is lang niet altijd 'geen internet': de iPhone blokkeert ook een foutantwoord
  // van de server zonder CORS-kop (getest: mailserver weigerde → 500 → 'Load failed'). Alleen offline als het toestel dat zegt.
  if (e.name === 'AuthRetryableFetchError' || e.status === 0 || /failed to fetch|network|load failed/.test(bericht)) return zekerOffline() ? 'offline' : 'server';
  if (e.status >= 500) return /error sending .*(mail|confirmation|recovery)/.test(bericht) ? 'mail' : 'server';   // de maildienst ligt eruit
  if (code === 'invalid_credentials') return 'gegevens';
  if (code === 'email_not_confirmed') return 'niet-bevestigd';
  if (code === 'weak_password') return 'zwak';
  if (code === 'otp_expired' || code === 'otp_disabled' || code === 'bad_code_verifier') return 'code';
  if (e.name === 'AuthSessionMissingError' || /^(session|refresh_token)_/.test(code)) return 'code';   // de sessie van de code is er niet meer: een nieuwe vragen
  if (code === 'validation_failed' && /password/.test(bericht)) return 'lang';   // boven de 72 tekens
  if (code === 'email_address_invalid' || code === 'validation_failed') return 'email';
  if (code === 'signup_disabled') return 'gesloten';
  if (code === 'email_exists') return 'bezet';   // een ander account heeft dit adres al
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

let zelfdeMag = false, laatst = null;   // laatst: het wachtwoord van de vorige poging, als dat al gezet is (of misschien)
/**
 * Code uit de mail, en dan het wachtwoord dat je koos: daarna ben je ingelogd. → {ok, account} of {fout, codeGoed?}
 * Een code werkt maar één keer. Klopte de code wel maar ging het daarna mis (bijv. 'zelfde', of geen netwerk), dan komt codeGoed mee: de volgende poging
 * (codeAlGoed) slaat de code over, anders zou je een nieuwe mail nodig hebben.
 */
const metCode = (type, email, code, wachtwoord, codeAlGoed) => veilig(async () => {
  const { auth } = geefMetCodes();
  if (!codeAlGoed) {
    const r = await auth.verifyOtp({ email, token: code, type }); if (r.error) return { fout: foutSoort(r.error) };
    zelfdeMag = type === 'signup'; laatst = null;
  }
  const daarna = await veilig(async () => {
    const u = await auth.updateUser({ password: wachtwoord }), al = foutSoort(u.error) === 'zelfde' && (zelfdeMag || laatst === wachtwoord);
    if (u.error && !al) { const fout = foutSoort(u.error); laatst = fout === 'offline' || fout === 'server' ? wachtwoord : null; return { fout } }
    laatst = wachtwoord;
    const s = (await auth.getSession()).data.session; if (!s) return { fout: 'code' };
    const r = await geefClient().auth.setSession({ access_token: s.access_token, refresh_token: s.refresh_token });
    return uit(r, { account: wie(r.data?.session) });
  });
  if (daarna.fout) return { ...daarna, codeGoed: daarna.fout !== 'code' };
  laatst = null; metCodes = null; return daarna;
});
/**
 * Code uit de bevestigingsmail, en het wachtwoord dat je koos. Dat zetten we ook: bestond dit adres al zonder bevestiging (je begon al eens, of iemand anders
 * vulde jouw adres in), dan houdt Supabase het eerste wachtwoord. Die ander kon dan in jouw account, en jij niet.
 */
export const bevestig = (email, code, wachtwoord) => metCode('signup', email, code, wachtwoord);
/** Code uit de herstelmail + nieuw wachtwoord. codeAlGoed: de code (ook die van bevestig) klopte al, het wachtwoord zetten lukte nog niet. */
export const nieuwWachtwoord = (email, code, wachtwoord, { codeAlGoed = false } = {}) => metCode('recovery', email, code, wachtwoord, codeAlGoed);
/** Je stopt halverwege: de sessie van de code ook op de server weg. */
export function vergeetCode() { const c = metCodes; metCodes = laatst = null; c?.auth.signOut({ scope: 'local' }).catch(() => {}) }

/** Deze twee doen niets anders dan een mail sturen. Gaat er bij de server iets mis, dan is het dus de mail (Safari ziet vaak alleen 'Load failed'). */
const mailen = async fn => { const r = await veilig(fn); return r.fout === 'server' ? { fout: 'mail' } : r };
/** Bevestigingsmail nog een keer. */
export const stuurOpnieuw = email => mailen(async () => uit(await geefClient().auth.resend({ type: 'signup', email })));

/** Wachtwoord vergeten: stuurt een code. Supabase zegt niet of het adres bestaat. */
export const vraagCode = email => mailen(async () => uit(await geefClient().auth.resetPasswordForEmail(email)));

let misschien = null;   // het nieuwe wachtwoord van de vorige poging, als het antwoord daarop kwijtraakte: dan staat het misschien al
/** Opnieuw inloggen met het account dat er al is: klopt je wachtwoord? De server wil het ook zelf, voor een ander wachtwoord (secure_password_change). Het adres
 *  vragen we eerst op: misschien veranderde je dat op een ander toestel. Lukt het niet, dan blijf je gewoon ingelogd. → {ok} of {fout}, met 'oud' als het niet klopt */
async function nogEensIn(wachtwoord) {
  const { auth } = geefClient(), u = await auth.getUser(), email = u.data?.user?.email; if (!email) return { fout: foutSoort(u.error) || 'onbekend' };
  const r = uit(await auth.signInWithPassword({ email, password: wachtwoord })); return r.fout === 'gegevens' ? { fout: 'oud' } : r;
}
/** Een ander wachtwoord. Je andere toestellen logt de server daarna uit, dit toestel niet: dat heeft net een verse sessie. → {ok} of {fout} */
export const wijzigWachtwoord = (nu, nieuw) => veilig(async () => {
  let r = await nogEensIn(nu);
  if (r.fout === 'oud' && misschien === nieuw) { r = await nogEensIn(nieuw); if (r.ok) { misschien = null; return r } }   // de vorige poging was toch gelukt
  if (r.fout) return r;
  r = await veilig(async () => uit(await geefClient().auth.updateUser({ password: nieuw }))); misschien = ['offline', 'server'].includes(r.fout) ? nieuw : null; return r;
});
/** Een ander e-mailadres: er gaat een code naar het nieuwe. Tot die is ingevuld verandert er niets. Zonder wachtwoord: dezelfde mail nog eens. → {ok} of {fout} */
export const vraagAdres = (email, wachtwoord) => veilig(async () => {
  const r = wachtwoord === undefined ? { ok: true } : await nogEensIn(wachtwoord);
  return r.fout ? r : mailen(async () => uit(await geefClient().auth.updateUser({ email })));
});
/** De code uit die mail. → {ok, account}, {ok, nog: true} als de server ook de code wil die naar je oude adres ging (double_confirm_changes), of {fout} */
export const bevestigAdres = (email, code) => veilig(async () => {
  const r = await geefClient().auth.verifyOtp({ email, token: code, type: 'email_change' }), account = wie(r.data?.session);
  return uit(r, account ? { account } : { nog: true });
});

/**
 * Uitloggen op dit toestel (andere toestellen blijven ingelogd). Lukt ook offline: de sessie gaat dan alleen lokaal weg. Is de sessie verlopen en
 * is er geen internet, dan probeert supabase-js hem eerst een halve minuut te verversen. Daar wachten we niet op: dan halen we hem zelf weg.
 */
export const logUit = ({ wacht = zekerOffline() ? 500 : 3000 } = {}) => veilig(async () => {
  const r = await binnenTijd(geefClient().auth.signOut({ scope: 'local' }), wacht);
  if (r !== 'te-laat') return uit(r);
  ruimSessie(); return { ok: true };
});
/** De sessie van het toestel halen, zonder de server en zonder te wachten. */
export function ruimSessie() {
  try {
    const code = JSON.parse(localStorage.getItem(SESSIE))?.refresh_token; if (code) uitgelogd.add(code);   // eerst: wat nog loopt, stopt dan vanzelf
    [SESSIE, SESSIE + '-user', SESSIE + '-code-verifier'].forEach(k => localStorage.removeItem(k));
  } catch (e) {}
}

/**
 * Account verwijderen via de Edge Function account-verwijderen (alleen je eigen account; de functie haalt het id uit
 * de sessie). → {ok} of {fout: 'niet-ingelogd' | 'mislukt'}. Een fout is nog geen nee: het antwoord kan kwijt zijn (bestaatNog).
 */
export const verwijderAccount = () => veilig(async () => {
  const { error } = await geefClient().functions.invoke('account-verwijderen', { method: 'POST' });
  return error ? { fout: error.context?.status === 401 ? 'niet-ingelogd' : 'mislukt' } : { ok: true };
});
/** Bestaat het account van deze sessie nog? → true, false (zeker weg) of null (niet te zeggen: geen verbinding, of de sessie is ook weg). */
export async function bestaatNog() {
  try {
    const { data, error } = await geefClient().auth.getUser();
    return data?.user ? true : error?.code === 'user_not_found' ? false : null;
  } catch (e) { return null }
}

/** Wat Supabase over je account weet, voor 'Mijn gegevens downloaden' (vers van de server). → object of null (offline) */
export async function accountInfo() {
  try {
    const { data, error } = await geefClient().auth.getUser();
    if (error || !data || !data.user) return null;
    const u = data.user, m = u.user_metadata || {};
    return { id: u.id, email: u.email, aangemaakt: u.created_at, bevestigd: u.email_confirmed_at || null, leeftijd16_op: m.leeftijd16_op || null };
  } catch (e) { return null }
}

/** Heeft Supabase een sessie, en van wie? → {id, email} | false (zeker geen sessie) | null (onbekend: offline met een verlopen
 *  sessie, of een fout). Alleen 'zeker geen' mag naar de inlogpoort. */
export async function sessieVan() {
  try {
    const { data, error } = await geefClient().auth.getSession();
    if (data && data.session) return { id: data.session.user?.id ?? null, email: data.session.user?.email };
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
