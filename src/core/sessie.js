// De sessie (fase 1, flags.accounts): wie is ingelogd, en wat er gebeurt bij inloggen, opstarten en uitloggen.
// Brengt core/auth (Supabase) en core/store (opslag + sync) samen, zodat die twee elkaar niet hoeven te kennen.
// De inlogpoort zelf is een feature (features/account); die meldt zich met opPoort().
//
// - Opstarten met een onthouden account: meteen de sync starten (ook offline; de sync wacht dan op 'online').
// - Inloggen: het account onthouden, de lokale gegevens overzetten (alleen met flags.overzetten, zie flags.js)
//   of gewoon naar het account wisselen, en de sync starten.
// - Uitloggen: eerst versturen wat nog niet verstuurd is (hooguit UITLOG_WACHT_MS); dan alles van dit account van het toestel, en de app
//   begint opnieuw (beginOpnieuw): zo ziet een volgende gebruiker niets van de vorige.
// - Meer tabbladen (de website): in- en uitloggen geldt voor allemaal (volgAccount).
import { flags } from '../flags.js';
import { isNative } from './platform.js';
import { store } from './store/index.js';
import { maakServer, wisZeker } from './store/server.js';
import { binnenTijd, zekerOffline } from './netwerk.js';
import { nietVerstuurd, stuurWachtend } from './wachten.js';
import { meerTabbladen } from './store/tabbladen.js';
import { onthoudenAccount, onthoud, vergeet, bijAnderAccount, supabase } from './auth/index.js';
import { onthoudBericht, neemBericht, zetSpoor, wisSpoor, verwijderSpoor, zekerWeg } from './auth/poortstand.js';
import { isBezoeker, stopBezoek } from './bezoek.js';
import { opOnline, opVoorgrond, opAchtergrond, alsWakker } from './levensloop.js';
import { laterNogEens } from './inlogcode.js';
import { genavigeerd } from './router.js';
import { mijnSocialeGegevens, vergeetProfiel } from './gedeeld/profiel.js';
import { vergeetVrienden } from './gedeeld/vrienden.js';
import { wisBewaard, wisBewaardVanAnderen } from './gedeeld/bewaard.js';
import { wisVerborgen } from './moderatie/verborgen.js';
import { punt } from './meting/index.js';

/** Zo lang wacht uitloggen (en 'Mijn gegevens') hooguit op de sync. Daarna telt wat nog niet verstuurd is als 'wacht'. TOCH: na de waarschuwing. */
export const UITLOG_WACHT_MS = 10e3, TOCH_WACHT_MS = 3e3;
/** 'Alles wissen' wacht zo lang op wat nog onderweg is naar de server (ook van een ander tabblad): kwam dat pas na het wissen aan, dan stonden die films er weer. */
export const WIS_WACHT = { ms: 30e3 };
/** Zo lang wacht het opstarten hooguit op Supabase om te zien of de sessie er nog is; daarna gewoon verder. */
export const SESSIE_WACHT = { ms: 5000 };
/** Staat de pagina er zo lang na het herladen nog, dan lukte dat niet. */
export const HERLAAD = { ms: 5000 };

const poort = []; let poortStaat = false;
/** De inlogpoort tonen als er niemand is ingelogd. fn({bewust, kwijt, bezig, bericht, scherm}) tekent hem (features/account). bewust = je logde zelf uit; kwijt =
 *  je was ingelogd, maar de sessie is weg; bezig = 'uitloggen' of 'verwijderen' loopt nog, het formulier komt zo; bericht = 'verwijderd', 'misschienVerwijderd' of
 *  een andere tekst van features/account die erbij moet staan; scherm = je kijkt rond zonder account en koos zelf voor dit scherm: je kunt ook weer terug. */
export const opPoort = fn => { poort.push(fn); };
const toonPoort = (wat = {}) => { poortStaat = true; poort.forEach(f => f(wat)) };
/** Iemand die rondkijkt wil inloggen of een account maken: 'inloggen' of 'registreren'. */
export const naarPoort = scherm => toonPoort({ scherm });
/** Staat de inlogpoort er? En: hij is weer weg, er is iemand ingelogd, of je kijkt verder rond zonder account (features/account). */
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
const onthoudDit = a => { dit = a.id; onthoud(a); stopBezoek(); if (verwijderSpoor() === dit) wisSpoor() };   // je kunt inloggen: het account bestaat dus nog
/** Niet weghalen als een ander tabblad intussen met een ander account is ingelogd. */
const vergeetDit = (metSpoor = true) => { const a = onthoudenAccount(); if (!a || a.id === dit) vergeet(); if (metSpoor && verwijderSpoor() === dit) wisSpoor(); dit = null };
/** Van welk account er gegevens in het geheugen van deze pagina zitten (ook nadat de sessie weg is). */
let geladen = null;

/** De hele app begint opnieuw. Zo blijft er niets van het vorige account over in het geheugen of op het scherm: een zoekwoord, reviews achter het inlogscherm, een
 *  import die nog liep. naarStart = op de website ook met het adres van Start. Dit komt alleen terug als het niet lukt (of zonder browser: de tests). */
async function beginOpnieuw(naarStart) {
  if (!globalThis.location) return;
  if (naarStart && flags.adressen && !isNative()) location.replace('/'); else location.reload();
  await new Promise(r => setTimeout(r, HERLAAD.ms));
}

/** Een ander tabblad logde uit of in. Uit: hier ook de inlogpoort. In (of met een ander account): dit tabblad opnieuw laden, zo blijft er niets
 *  van het vorige account in het geheugen of op het scherm staan. */
function volgAccount() {
  const a = onthoudenAccount();
  if ((a ? a.id : null) === dit || (zelfUit && dit)) return;   // niets veranderd, of dit tabblad is zelf aan het uitloggen
  if (a) location.reload(); else afgemeld();
}

/** 'Nu synchroniseren' koppelen aan: de verbinding komt terug, de app komt weer naar voren (`terug`: niet als het net nog gebeurde). En `weg` (versturen wat nog wacht) aan: je doet de app weg. */
function luister(nu, weg, terug) {
  const af = [opOnline(nu), opVoorgrond(terug), opAchtergrond(weg)];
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
  geladen = account.id; herstartSync();
}

/** Supabase is de sessie echt kwijt (verlopen of op een ander toestel weggehaald): opnieuw inloggen.
 *  Niets wissen: wat nog niet verstuurd is, gaat mee na het inloggen met hetzelfde account.
 *  Was je je account aan het verwijderen en weten we niet of dat lukte, dan gaat hier wel alles weg. Behalve als er iets bij staat dat nog niet verstuurd is:
 *  bestaat het account toch nog, dan is dit de enige kopie. Kom je niet meer terug, dan gaat het na 30 dagen weg (store/onderhoud.js). Lukte het in een ander
 *  tabblad, dan weten we het zeker. */
function afgemeld({ bericht } = {}) {
  if (zelfUit || !dit) return;
  if (zekerWeg(dit)) return void verwijderd();
  const onzeker = verwijderSpoor() === dit;
  if (onzeker && !store.status().nietVerstuurd) return void verwijderd('misschienVerwijderd');
  stopSync(); stopSync = () => {}; vergeetDit(!onzeker); vergeetSociaal(); toonPoort({ kwijt: true, bericht: onzeker ? 'onzekerVerwijderd' : bericht });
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
  if (s?.email && s.id === account.id && account.email && s.email !== account.email) onthoud(s);   // je veranderde je adres op een ander toestel
  return !(s && typeof s === 'object' && s.id && s.id !== account.id);
}

/** Wat er van andere accounts nog op dit toestel staat, weg (store/onderhoud.js). Eerst vragen of de server is teruggezet naar een backup: dan is dit misschien
 *  de enige kopie. Lukt dat niet (geen internet), dan een volgende keer. */
async function ruimAnderen() {
  if (dit) wisBewaardVanAnderen(dit);
  try { await store.ruimAndereAccountsOp(await naarServer(sb.geefClient()).teruggezet?.()) } catch (e) { console.warn('Andere accounts opruimen mislukt:', e) }
}

/**
 * Bij het opstarten, na store.init(). Zonder flags.accounts: niets. Tests geven een nep-Supabase en nep-server mee.
 * De inlogcode (sb) is een los bestand, en op de website kan dat bij haperend internet niet aankomen. Met een account werkt de app dan gewoon door op dit
 * toestel, en proberen we het later nog eens. Kijk je rond, dan is hij pas nodig als je inlogt. Anders → een fout: main.js legt het uit.
 */
export async function startSessie({ laad = supabase, server } = {}) {
  if (!flags.accounts) return;
  if (server) naarServer = server;
  sb = null;
  try { sb = await laad() } catch (e) {
    if (onthoudenAccount()) return laterNogEens(laad, m => { sb = m; begin().catch(f => console.error('Sessie starten mislukt:', f)) });
    if (isBezoeker()) return;
    throw e;
  }
  return begin();
}
/** De inlogcode is er: luisteren of de sessie wegvalt, en of een ander tabblad in- of uitlogt. */
function luisterMee() {
  sb.bijAfgemeld(() => alsWakker(() => afgemeld()));
  if (meerTabbladen()) { bijAnderAccount(() => alsWakker(volgAccount)); opVoorgrond(volgAccount) }   // voorgrond: een tabblad dat stilstond, kan het seintje missen
  for (const op of [opOnline, opVoorgrond]) op(kijkVerwijderd);
}
async function begin() {
  punt('supabase geladen');   // opstartmeting
  const a = onthoudenAccount(); dit = a ? a.id : null; geladen = dit;
  // Wel een sessie, maar geen account onthouden: uitloggen kwam niet af. Weg ermee, vóór Supabase hem leest: wie het inlogscherm zag, is niet ingelogd.
  if (!a) sb.ruimSessie();
  luisterMee();
  if (!a) { ruimAnderen(); return isBezoeker() ? undefined : toonPoort({ bericht: neemBericht() }) }
  // Onthouden, maar de sessie klopt niet (meer): opnieuw inloggen. afgemeld() wist niets, dus wat nog niet verstuurd is,
  // gaat mee als hetzelfde account weer inlogt.
  if (!(await sessieKlopt(a))) return afgemeld();
  punt('sessie gecontroleerd');
  if (await kijkVerwijderd()) return;
  await koppel(a);
  punt('sync gestart');
}

/** Na een geslaagde login (of bevestiging met code) vanuit de inlogpoort. Daarna: wat er nog van een ánder account op
 *  dit toestel staat (sessie kwijtgeraakt, daarna logde iemand anders in) weg, als het allemaal verstuurd is. */
export async function naInloggen(account) {
  const ander = geladen && geladen !== account.id;   // wie er eerder in deze pagina zat, raakte zijn sessie kwijt
  zelfUit = false; if (!sb) { sb = await supabase(); luisterMee() }   // je keek rond, en de inlogcode kwam bij het opstarten niet aan
  onthoudDit(account);
  await koppel(account);
  await ruimAnderen();
  if (ander) await beginOpnieuw();
  stuurWachtend();   // raakte je je sessie kwijt, dan stond er misschien nog iets op dit toestel. Daar hoef je niet op te wachten
}

/** Je koos een ander e-mailadres, en de code ervan klopte. */
export const zetAdres = email => { if (dit) onthoud({ id: dit, email }) };
/** Het ingelogde account ({id, email}) of null. */
export const ingelogd = () => (flags.accounts ? onthoudenAccount() : null);

/**
 * Uitloggen. Staat er nog iets dat niet verstuurd is, dan eerst synchroniseren; lukt dat niet (offline), dan zonder `toch`
 * → {nietVerstuurd: n} (het scherm waarschuwt). Anders: uitloggen, het account van het toestel, de poort. → {ok}
 * {fout: 'offline'}: de inlogcode is er nog niet, dus de sessie kan niet weg.
 */
export async function uitloggen({ toch = false, wacht = toch ? TOCH_WACHT_MS : UITLOG_WACHT_MS } = {}) {
  if (!sb) return { fout: 'offline' };
  await store.bijwerken();                   // wat een ander tabblad net bewaarde, telt ook mee
  let hangt = zekerOffline();
  // Is de laatste hele ronde al even geleden, dan ook als alles verstuurd lijkt: is de server teruggezet naar een backup, dan staat het laatste alleen nog hier.
  if ((nietVerstuurd() || !store.isVers()) && !hangt) {   // heel slecht netwerk: niet eindeloos wachten (dan telt het als niet verstuurd)
    hangt = await binnenTijd(Promise.all([store.syncNu(), stuurWachtend()]), wacht) === 'te-laat'; await store.bijwerken();
  }
  const n = nietVerstuurd();
  if (n && !toch) return { nietVerstuurd: n };
  // de poort staat er meteen: wat je hierna nog zou bewaren, is straks weg zonder dat je het weet
  zelfUit = true; toonPoort({ bewust: true, bezig: 'uitloggen' });
  // een lopende ronde even afwachten; hangt hij, dan niet: na stoppen verstuurt en bewaart hij niets meer (overnemen.js voorSync)
  await stopSync(hangt ? 0 : 1500); stopSync = () => {};
  await sb.logUit();                       // de sessie van het toestel: ook offline, en binnen een paar tellen
  await ruimToestel();
  return { ok: true };
}

/** Uitgelogd: alles van het account van het toestel, en de poort. Lukt het weghalen niet (opslag doet het niet), dan toch naar
 *  de poort: je bent bij Supabase al uitgelogd. Wat bleef staan ziet een ander niet, en gaat weg bij de volgende login. */
async function ruimToestel(opties, bericht = '') {
  try { await store.wisAccount(opties) } catch (e) { console.warn('Account van het toestel halen mislukt:', e) }
  wisBewaard(dit); vergeetDit(); vergeetSociaal(); geladen = null;
  onthoudBericht(bericht); await beginOpnieuw(true);
  neemBericht(); toonPoort({ bewust: true, bericht });
}

/**
 * 'Alles wissen' met een account: eerst op de server (wis_alles, migratie 2; alleen online), dan hier. Andere toestellen
 * wissen bij hun volgende sync (sync.js, wasGewist). Je blijft ingelogd. Jouw films van vóór je account die nog niet waren overgezet, gaan ook weg; die van
 * iemand anders blijven (store/onderhoud.js). → {ok} of {fout}: 'offline' en 'mislukt' = er is niets gewist, 'onzeker' = misschien wel (dan volgt het toestel vanzelf)
 */
export async function wisAllesAccount() {
  if (!ingelogd() || !sb) return { fout: 'mislukt' };
  await stopSync(WIS_WACHT.ms); stopSync = () => {};   // geen sync-ronde tijdens het wissen (die zou oude records terugsturen)
  const uit = await store.omDeBeurt(async () => {   // ook niet van een ander tabblad
    const { op, fout } = await wisZeker(naarServer(sb.geefClient())); if (fout) return { fout: fout === 'mislukt' && zekerOffline() ? 'offline' : fout };
    // op de server is alles weg. Lukt het hier niet meteen, dan doet de volgende sync-ronde het (sync.js, wasGewist)
    try { await store.leegAccount(op) } catch (e) { console.warn('Wissen op dit toestel mislukt, de sync probeert het opnieuw:', e) }
    return { ok: true };
  }, WIS_WACHT.ms);
  herstartSync();
  return uit;
}

/**
 * Account verwijderen (Apple-eis): via de Edge Function, daarna alles van dit account van het toestel en de poort. Komt er geen duidelijk antwoord, dan
 * kijken we of het account nog bestaat: verwijderen kan gelukt zijn terwijl het antwoord kwijtraakte. → {ok} of {fout}: 'offline' en 'mislukt' = er is
 * niets veranderd, 'niet-ingelogd' (ook niets veranderd; meestal staat de poort er dan, met deze uitleg), of 'onzeker' (de app kijkt het later na, kijkVerwijderd).
 */
export async function verwijderAccount() {
  if (!ingelogd() || !sb) return { fout: 'mislukt' };
  if (zekerOffline()) return { fout: 'offline' };   // er is dan niets verstuurd
  const eerder = verwijderSpoor() === dit;   // de vorige keer kwam er geen antwoord: misschien lukte het toen al
  zelfUit = true; zetSpoor(dit);
  await stopSync(); stopSync = () => {};
  const r = await sb.verwijderAccount(), nog = r.fout ? await binnenTijd(sb.bestaatNog(), UITLOG_WACHT_MS) : false;
  if (nog === false) { await verwijderd(); return { ok: true } }
  const nee = r.fout === 'niet-ingelogd' && !eerder;   // je koos bijv. op je laptop een nieuw wachtwoord: de server weigerde, dus er is niets verwijderd
  if (nog === true || nee) wisSpoor();
  zelfUit = false;
  if (!(await sessieKlopt({ id: dit }))) {   // de sessie is intussen ook weg: dan is je account dat waarschijnlijk ook, tenzij de server weigerde
    afgemeld({ bericht: nee ? 'verwijderFout.niet-ingelogd' : '' }); return nee ? { fout: r.fout } : { ok: true };
  }
  herstartSync(); volgAccount();
  return { fout: nog === true ? 'mislukt' : r.fout === 'niet-ingelogd' ? r.fout : 'onzeker' };
}
/** Het account is weg op de server: ook alles op dit toestel, en de poort met een bericht. */
async function verwijderd(bericht = 'verwijderd') {
  zelfUit = true; if (bericht === 'verwijderd') zetSpoor(dit, true);
  toonPoort({ bewust: true, bezig: 'verwijderen' });
  await stopSync(0); stopSync = () => {};
  await sb.logUit();   // de sessie hoort bij een account dat niet meer bestaat: alleen lokaal weghalen
  await ruimToestel({ ookKopie: true }, bericht);
}
/** Viel de verbinding weg tijdens 'Account verwijderen', of ging de app dicht? Dan kijken of het account er nog is. Nooit zelf nog eens verwijderen. → true als het weg is */
async function kijkVerwijderd() {
  if (!dit || zelfUit || verwijderSpoor() !== dit) return false;
  const nog = zekerWeg(dit) ? false : await binnenTijd(sb.bestaatNog(), SESSIE_WACHT.ms);
  if (nog === true) wisSpoor();
  if (nog !== false || zelfUit || !dit) return false;
  await verwijderd(); return true;
}

/**
 * 'Mijn gegevens downloaden' (AVG): eerst synchroniseren, dan alles wat de app van je heeft plus wat Supabase over je
 * account weet. Lukte dat synchroniseren niet, of is er nog iets niet verstuurd: volledig = false (het scherm zegt dat erbij).
 */
export async function mijnGegevens({ wacht = UITLOG_WACHT_MS } = {}) {
  const rondje = !zekerOffline() && await binnenTijd(store.syncNu(), wacht);   // false = mislukt
  const info = sb ? await sb.accountInfo() : null;
  // je profiel, vrienden, blokkades, eigen berichten, groepen, meldingen, wat de moderatie over je bewaart en de filmquiz (fase 2): leeg als je
  // niets hebt; lukt ophalen niet, dan is de download niet volledig (maar hij gaat wel door)
  const sociaal = sb ? await mijnSocialeGegevens({ client: sb.geefClient(), foutSoort: sb.foutSoort }) : { ok: true, profiel: null };
  const volledig = !!info && !sociaal.fout && !!rondje && rondje !== 'te-laat' && !store.nogOphalen() && !store.status().nietVerstuurd;
  return { ...store.exportAll(), account: info || ingelogd(), profiel: sociaal.profiel ?? null,
    vrienden: sociaal.vrienden ?? [], geblokkeerd: sociaal.geblokkeerd ?? [], berichten: sociaal.berichten ?? [],
    meldingen: sociaal.meldingen ?? [], moderatie: sociaal.moderatie ?? null, groepen: sociaal.groepen ?? [], filmquiz: sociaal.quiz ?? null, volledig };
}
