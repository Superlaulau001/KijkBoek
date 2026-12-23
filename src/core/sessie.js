// De sessie (fase 1, flags.accounts): wie is ingelogd, en wat er gebeurt bij inloggen, opstarten en uitloggen.
// Brengt core/auth (Supabase) en core/store (opslag + sync) samen, zodat die twee elkaar niet hoeven te kennen.
// De inlogpoort zelf is een feature (features/account); die meldt zich met opPoort().
//
// - Opstarten met een onthouden account: meteen de sync starten (ook offline; de sync wacht dan op 'online').
// - Inloggen: het account onthouden, de lokale gegevens overzetten (alleen met flags.overzetten, zie flags.js)
//   of gewoon naar het account wisselen, en de sync starten.
// - Uitloggen: eerst versturen wat nog niet verstuurd is (hooguit UITLOG_WACHT_MS); dan alles van dit account van het toestel.
// - Meer tabbladen (de website): in- en uitloggen geldt voor allemaal (volgAccount).
import { flags } from '../flags.js';
import { store } from './store/index.js';
import { maakServer } from './store/server.js';
import { binnenTijd, zekerOffline } from './netwerk.js';
import { meerTabbladen } from './store/tabbladen.js';
import { onthoudenAccount, onthoud, vergeet, bijAnderAccount, supabase } from './auth/index.js';
import { opOnline, opVoorgrond, opAchtergrond, alsWakker } from './levensloop.js';
import { genavigeerd } from './router.js';
import { mijnSocialeGegevens, vergeetProfiel } from './gedeeld/profiel.js';
import { vergeetVrienden } from './gedeeld/vrienden.js';
import { wisVerborgen } from './moderatie/verborgen.js';
import { punt } from './meting/index.js';

/** Zo lang wacht uitloggen (en 'Mijn gegevens') hooguit op de sync. Daarna telt wat nog niet verstuurd is als 'wacht'. TOCH: na de waarschuwing. */
export const UITLOG_WACHT_MS = 10e3, TOCH_WACHT_MS = 3e3;
/** Zo lang wacht het opstarten hooguit op Supabase om te zien of de sessie er nog is; daarna gewoon verder. */
export const SESSIE_WACHT = { ms: 5000 };

const poort = []; let poortStaat = false;
/** De inlogpoort tonen als er niemand is ingelogd. fn({bewust, kwijt}) tekent hem (features/account). bewust = je logde zelf uit; kwijt = je was ingelogd, maar de sessie is weg. */
export const opPoort = fn => { poort.push(fn); };
const toonPoort = (wat = {}) => { poortStaat = true; poort.forEach(f => f(wat)) };
/** Staat de inlogpoort er? En: hij is weer weg, er is iemand ingelogd (features/account). */
export const poortOpen = () => poortStaat;
export const poortDicht = () => { poortStaat = false; genavigeerd() };

const uitHaken = [];
/**
 * Wat een feature bij uitloggen moet vergeten (het geheugen van de sociale functies: zoekopdrachten, foutmeldingen,
 * lijsten). Aangeroepen bij uitloggen, account verwijderen en als Supabase de sessie kwijt is, zodat een volgend account
 * op dit toestel niets van het vorige ziet. core/ kent de features niet: die melden zich hier vanuit hun index.js.
 */
export const bijUitloggen = fn => { uitHaken.push(fn); };
function vergeetSociaal() {
  vergeetProfiel(); vergeetVrienden(); wisVerborgen();
  for (const f of uitHaken) { try { f() } catch (e) { console.warn('Bij uitloggen:', e) } }
}

let stopSync = () => {}, zelfUit = false, sb = null, naarServer = c => maakServer(c);

/** Het id van het account waar dit tabblad mee draait, of null (de inlogpoort staat er). */
let dit = null;
const onthoudDit = a => { dit = a.id; onthoud(a) };
/** Niet weghalen als een ander tabblad intussen met een ander account is ingelogd. */
const vergeetDit = () => { const a = onthoudenAccount(); if (!a || a.id === dit) vergeet(); dit = null };

/** Een ander tabblad logde uit of in. Uit: hier ook de inlogpoort. In (of met een ander account): dit tabblad opnieuw laden, zo blijft er niets
 *  van het vorige account in het geheugen of op het scherm staan. */
function volgAccount() {
  const a = onthoudenAccount();
  if ((a ? a.id : null) === dit || (zelfUit && dit)) return;   // niets veranderd, of dit tabblad is zelf aan het uitloggen
  if (a) location.reload(); else afgemeld();
}

/** 'Nu synchroniseren' koppelen aan: de verbinding komt terug, de app komt weer naar voren. En `weg` (versturen wat nog wacht) aan: je doet de app weg. */
function luister(nu, weg) {
  const af = [opOnline(nu), opVoorgrond(nu), opAchtergrond(weg)];
  return () => af.forEach(f => f());
}

const herstartSync = () => { stopSync(); stopSync = store.koppelSync(naarServer(sb.geefClient()), { luister }) };

async function koppel(account) {
  if (flags.overzetten) {
    try { const r = await store.zetOverNaar(account.id, naarServer(sb.geefClient())); if (r.fout) console.warn('Overzetten nog niet gelukt:', r.fout) }
    catch (e) { console.warn('Overzetten nog niet gelukt (offline?), volgende keer opnieuw:', e) }
  }
  // ook als overzetten (nog) niet lukte: de lokale gegevens blijven dan apart staan en gaan nooit zonder samenvoegen mee
  if (store.status().gebruiker !== account.id) await store.wisselNaar(account.id);
  herstartSync();
}

/** Supabase is de sessie echt kwijt (verlopen of op een ander toestel weggehaald): opnieuw inloggen.
 *  Niets wissen: wat nog niet verstuurd is, gaat mee na het inloggen met hetzelfde account. */
function afgemeld() {
  if (zelfUit || !dit) return;
  stopSync(); stopSync = () => {}; vergeetDit(); vergeetSociaal(); toonPoort({ kwijt: true });
  volgAccount();   // dit seintje kan laat komen: is er in een ander tabblad alweer iemand ingelogd, dan daarheen
}

/**
 * Hoort de sessie van Supabase nog bij het onthouden account? Nee als er zeker geen sessie is (bijv. de app werd gesloten
 * midden in het uitloggen) of als hij van een ander account is: dan zou de sync eeuwig mislukken, of onder het verkeerde
 * account versturen. Onbekend (offline met een verlopen sessie, of Supabase te traag): ja, gewoon verder zoals altijd.
 */
async function sessieKlopt(account) {
  const s = await binnenTijd(sb.sessieVan(), SESSIE_WACHT.ms);
  if (s === false) return false;
  return !(s && typeof s === 'object' && s.id && s.id !== account.id);
}

/** Bij het opstarten, na store.init(). Zonder flags.accounts: niets. Tests geven een nep-Supabase en nep-server mee. */
export async function startSessie({ laad = supabase, server } = {}) {
  if (!flags.accounts) return;
  sb = await laad(); if (server) naarServer = server;
  punt('supabase geladen');   // opstartmeting
  sb.bijAfgemeld(() => alsWakker(afgemeld));
  const onthouden = onthoudenAccount(); dit = onthouden ? onthouden.id : null;
  if (meerTabbladen()) { bijAnderAccount(() => alsWakker(volgAccount)); opVoorgrond(volgAccount) }   // voorgrond: een tabblad dat stilstond, kan het seintje missen
  // Onthouden, maar de sessie klopt niet (meer): opnieuw inloggen. afgemeld() wist niets, dus wat nog niet verstuurd is,
  // gaat mee als hetzelfde account weer inlogt.
  if (onthouden && !(await sessieKlopt(onthouden))) return afgemeld();
  punt('sessie gecontroleerd');
  const a = onthouden || await sb.sessieAccount();
  if (!a) return toonPoort();
  onthoudDit(a);
  await koppel(a);
  punt('sync gestart');
}

/** Na een geslaagde login (of bevestiging met code) vanuit de inlogpoort. Daarna: wat er nog van een ánder account op
 *  dit toestel staat (sessie kwijtgeraakt, daarna logde iemand anders in) weg, als het allemaal verstuurd is. */
export async function naInloggen(account) {
  zelfUit = false; onthoudDit(account);
  await koppel(account);
  await store.ruimAndereAccountsOp().catch(e => console.warn('Andere accounts opruimen mislukt:', e));
}

/** Het ingelogde account ({id, email}) of null. */
export const ingelogd = () => (flags.accounts ? onthoudenAccount() : null);

/**
 * Uitloggen. Staat er nog iets dat niet verstuurd is, dan eerst synchroniseren; lukt dat niet (offline), dan zonder `toch`
 * → {nietVerstuurd: n} (het scherm waarschuwt). Anders: uitloggen, het account van het toestel, de poort. → {ok}
 */
export async function uitloggen({ toch = false, wacht = toch ? TOCH_WACHT_MS : UITLOG_WACHT_MS } = {}) {
  await store.bijwerken();                   // wat een ander tabblad net bewaarde, telt ook mee
  let hangt = zekerOffline();
  if (store.status().nietVerstuurd && !hangt) {   // heel slecht netwerk: niet eindeloos wachten (dan telt het als niet verstuurd)
    hangt = await binnenTijd(store.syncNu(), wacht) === 'te-laat'; await store.bijwerken();
  }
  const n = store.status().nietVerstuurd;
  if (n && !toch) return { nietVerstuurd: n };
  zelfUit = true;
  // een lopende ronde even afwachten; hangt hij, dan niet: na stoppen verstuurt en bewaart hij niets meer (overnemen.js voorSync)
  await stopSync(hangt ? 0 : 1500); stopSync = () => {};
  await sb.logUit();                       // de sessie van het toestel: ook offline, en binnen een paar tellen
  await ruimToestel();
  return { ok: true };
}

/** Uitgelogd: alles van het account van het toestel, en de poort. Lukt het weghalen niet (opslag doet het niet), dan toch naar
 *  de poort: je bent bij Supabase al uitgelogd. Wat bleef staan ziet een ander niet, en gaat weg bij de volgende login. */
async function ruimToestel(opties) {
  try { await store.wisAccount(opties) } catch (e) { console.warn('Account van het toestel halen mislukt:', e) }
  vergeetDit(); vergeetSociaal(); toonPoort({ bewust: true });
}

/**
 * 'Alles wissen' met een account: eerst op de server (wis_alles, migratie 2; alleen online), dan hier. Andere toestellen
 * wissen bij hun volgende sync (sync.js, wasGewist). Je blijft ingelogd. Lokale films die niet zijn overgezet
 * (flags.overzetten uit) blijven staan: die horen niet bij het account. → {ok} of {fout: 'offline' | 'mislukt'}
 */
export async function wisAllesAccount() {
  if (!ingelogd() || !sb) return { fout: 'mislukt' };
  await stopSync(); stopSync = () => {};   // geen sync-ronde tijdens het wissen (die zou oude records terugsturen)
  const uit = await store.omDeBeurt(async () => {   // ook niet van een ander tabblad
    let op;
    try { op = await naarServer(sb.geefClient()).wisAlles() } catch (e) { return { fout: zekerOffline() ? 'offline' : 'mislukt' } }
    await store.leegAccount(op); return { ok: true };
  });
  herstartSync();
  return uit;
}

/**
 * Account verwijderen (Apple-eis): via de Edge Function, daarna alles van dit account van het toestel en de poort.
 * Mislukt het (offline), dan verandert er niets. → {ok} of {fout}
 */
export async function verwijderAccount() {
  if (!ingelogd() || !sb) return { fout: 'mislukt' };
  await stopSync(); stopSync = () => {};
  const r = await sb.verwijderAccount();
  if (r.fout) { herstartSync(); return r }
  zelfUit = true;
  await sb.logUit();   // de sessie hoort bij een account dat niet meer bestaat: alleen lokaal weghalen
  await ruimToestel({ ookKopie: true });
  return { ok: true };
}

/**
 * 'Mijn gegevens downloaden' (AVG): eerst synchroniseren, dan alles wat de app van je heeft plus wat Supabase over je
 * account weet. Offline of met wijzigingen die nog niet verstuurd zijn: volledig = false (het scherm zegt dat erbij).
 */
export async function mijnGegevens({ wacht = UITLOG_WACHT_MS } = {}) {
  if (!zekerOffline()) await binnenTijd(store.syncNu(), wacht);
  const info = sb ? await sb.accountInfo() : null;
  // je profiel, vrienden, blokkades, eigen berichten, groepen, meldingen en wat de moderatie over je bewaart (fase 2): leeg als je
  // niets hebt; lukt ophalen niet, dan is de download niet volledig (maar hij gaat wel door)
  const sociaal = sb ? await mijnSocialeGegevens({ client: sb.geefClient(), foutSoort: sb.foutSoort }) : { ok: true, profiel: null };
  const volledig = !!info && !sociaal.fout && !store.status().nietVerstuurd;
  return { ...store.exportAll(), account: info || ingelogd(), profiel: sociaal.profiel ?? null,
    vrienden: sociaal.vrienden ?? [], geblokkeerd: sociaal.geblokkeerd ?? [], berichten: sociaal.berichten ?? [],
    meldingen: sociaal.meldingen ?? [], moderatie: sociaal.moderatie ?? null, groepen: sociaal.groepen ?? [], volledig };
}
