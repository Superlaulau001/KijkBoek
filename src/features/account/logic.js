// Account: de stand van de inlogpoort en wat de knoppen doen. Praat met core/auth (Supabase) en core/sessie.
// Geen schermen hier: screen.js tekent, index.js koppelt.
import { flags } from '../../flags.js';
import { supabase } from '../../core/auth/index.js';
import { onthoudPoort, vergeetPoort, leesPoort } from '../../core/auth/poortstand.js';
import { naInloggen, uitloggen, ingelogd, verwijderAccount, mijnGegevens } from '../../core/sessie.js';
import { nietVerstuurd, waaromWacht } from '../../core/wachten.js';
import { store } from '../../core/store/index.js';
import { APP_NAME } from '../../app.config.js';
import { today } from '../../core/format.js';
import { bewaarPas, maakAf } from '../filmpas/maken.js';
import { C, hoortBij, leegPas, neemPas, omTeOnthouden, opDePas, vergeetDatum } from './maken-stand.js';

/** De poort: welk scherm, welk e-mailadres (blijft staan bij wisselen), bezig of niet. basis = waar je begint, en waar de terugknop naartoe gaat;
 *  null = je keek rond zonder account, dus dan is terug: verder in de app. kwijt = je was ingelogd, maar de sessie is weg.
 *  wachtwoord = wat je net koos, tot de code klopt (alleen in het geheugen; zie bevestig in core/auth). codeGoed = de code klopte al en werkt niet nog eens.
 *  loopt = op het scherm 'bezig': wat er nog loopt voordat je weer kunt inloggen ('uitloggen' of 'verwijderen'). */
export const P = { scherm: 'inloggen', basis: 'inloggen', kwijt: false, email: '', wachtwoord: '', codeGoed: false, bezig: false, open: false, loopt: '' };

export const SCHERMEN = ['welkom', 'inloggen', 'registreren', 'geboren', 'gegevens', 'code', 'naam', 'vergeten', 'nieuw'];
export const MIN_WACHTWOORD = 8, MAX_WACHTWOORD = 72;   // de bovengrens is van Supabase, in bytes
const METCODE = ['code', 'nieuw'];

const MAKEN = ['registreren', 'geboren', 'gegevens', 'naam'];
/** Is dit een scherm met je filmpas (maken-screen.js)? Het codescherm alleen als er een pas in de maak is. Log je in met een adres dat nog niet bevestigd is, of is
 *  er te veel tijd voorbij, dan is die er niet: dan krijg je het gewone codescherm, en je pas later. */
export const inMaken = (s = P.scherm) => flags.filmpas && (MAKEN.includes(s) || (s === 'code' && hoortBij(P.email)));

/** Naar een ander scherm van de poort. Bij een codescherm onthouden waar je was: iOS kan de app sluiten terwijl je in je mail kijkt. */
export function kiesScherm(s) {
  P.scherm = s;
  if (METCODE.includes(s)) { P.email = P.email.toLowerCase(); return onthoudPoort(s, P.email, omTeOnthouden(P.email)) }   // naar dat adres ging de code, ook als je het met een hoofdletter typte
  vergeetPoort(); if (!inMaken(s)) { P.wachtwoord = ''; vergeetDatum(); C.oud = false }   // een stap terug: wat je al invulde, staat er nog
  if (s === 'vergeten') C.voor = '';   // dat gaat over een account dat er al is
  if (P.codeGoed) { P.codeGoed = false; supabase().then(sb => sb.vergeetCode()).catch(() => {}) }
}
/** De poort gaat open (bij het opstarten, na uitloggen, of omdat je rondkeek en wilt inloggen): op het codescherm als je daar net nog was, anders op scherm.
 *  basis: Inloggen of de welkomstpagina (null: zie P). loopt: er is nog iets bezig, dan eerst alleen dat. */
export function beginPoort(basis = 'inloggen', loopt = '', scherm = basis) {
  const w = leesPoort(); Object.assign(P, { codeGoed: false, wachtwoord: '', bezig: false, basis, loopt }); leegPas();
  if (loopt) P.scherm = 'bezig';
  else if (w && METCODE.includes(w.scherm)) { P.scherm = w.scherm; P.email = w.email; neemPas(w.pas, w.email) } else P.scherm = scherm;
}

/** Ziet dit eruit als een e-mailadres, en als een code uit de mail? */
export const emailGoed = email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((email || '').trim());
export const codeGoed = code => /^[0-9]{6,10}$/.test((code || '').replace(/\s/g, ''));
/** Wat er aan een nieuw wachtwoord schort: 'zwak', 'lang' of null (het is goed). */
export function wachtwoordMis(w = '') {
  if (w.length < MIN_WACHTWOORD || !/[a-z]/i.test(w) || !/[0-9]/.test(w)) return 'zwak';
  return new TextEncoder().encode(w).length > MAX_WACHTWOORD ? 'lang' : null;
}
/** Controles vóór we iets naar de server sturen (de server controleert daarna nog eens). → foutsoort of null */
export function controleer(scherm, v) {
  if (['inloggen', 'registreren', 'vergeten'].includes(scherm) && !emailGoed(v.email)) return 'email';
  if (scherm === 'inloggen' && !v.wachtwoord) return 'leeg';
  if ((scherm === 'code' || (scherm === 'nieuw' && !v.codeGoed)) && !codeGoed(v.code)) return 'codevorm';
  if (scherm === 'registreren' || scherm === 'nieuw' || (scherm === 'code' && v.wachtwoord !== undefined)) { const mis = wachtwoordMis(v.wachtwoord); if (mis) return mis }
  if (scherm === 'registreren' && !v.leeftijd16) return 'leeftijd';
  return null;
}

const schoon = v => ({ ...v, email: (v.email || '').trim().toLowerCase(), code: (v.code || '').replace(/\s/g, '') });

/**
 * Formulier van het huidige scherm versturen. → {klaar: true} (ingelogd), of {fout?, naar?, zet?}: naar = het scherm dat je dan ziet, zet = wat P daar moet
 * weten. Dat zet index.js, want ging je intussen naar een ander scherm, dan telt het antwoord niet meer. Klaar met een fout: je bent ingelogd, maar je pas kon nog
 * niet op je account.
 * Bij 'niet-bevestigd' (inloggen vóór het bevestigen) gaat het verder met het code-scherm.
 */
export async function verstuur(scherm, ruw) {
  const fout = controleer(scherm, { ...ruw, codeGoed: P.codeGoed }); if (fout) return { fout };
  const v = schoon(ruw); P.email = v.email || P.email;
  const sb = await supabase(), naarCode = { naar: 'code', zet: { wachtwoord: v.wachtwoord } }, codeGoed = P.codeGoed;
  const pas = flags.filmpas && (scherm === 'registreren' ? opDePas() : METCODE.includes(scherm) && omTeOnthouden(P.email));
  let r;
  if (scherm === 'inloggen') {
    r = await sb.logIn(v.email, v.wachtwoord);
    if (r.fout === 'niet-bevestigd') { const h = await sb.stuurOpnieuw(v.email); return codeOnderweg(h) ? naarCode : { fout: h.fout } }
  } else if (scherm === 'registreren') {
    r = await sb.registreer(v.email, v.wachtwoord, { leeftijd16: v.leeftijd16 });
    if (r.ok ? r.bevestigen : codeOnderweg(r)) return naarCode;   // ging je even terug, dan is de code van net nog onderweg
  } else if (scherm === 'code') r = await sb.bevestig(P.email, v.code, P.wachtwoord || v.wachtwoord);
  else if (scherm === 'vergeten') { r = await sb.vraagCode(v.email); if (codeOnderweg(r)) return { naar: 'nieuw', zet: { codeGoed: false } } }
  else if (scherm === 'nieuw') r = await sb.nieuwWachtwoord(P.email, v.code, v.wachtwoord, { codeAlGoed: codeGoed });
  // de code klopte en werkt niet nog eens, maar je wachtwoord staat nog niet: verder zonder codeveld (of juist weer met, als het te lang duurde)
  if (r.fout) return !!r.codeGoed === codeGoed ? { fout: r.fout } : { fout: r.fout, naar: 'nieuw', zet: { codeGoed: !codeGoed } };
  if (r.account) { P.codeGoed = false; vergeetPoort(); return binnen(r.account, pas) }
  return { fout: 'onbekend' };
}
/** De code klopte, of je wachtwoord. Is er een pas in de maak, dan staat die meteen op het toestel: sluit je nu de app, dan komt hij later vanzelf op je account. */
async function binnen(account, pas) {
  const zet = () => ingelogd()?.id === account.id && (bewaarPas(pas), true), klaar = naInloggen(account), al = pas && zet();
  await klaar; if (!pas) return { klaar: true };
  if (!al) zet(); const { fout } = await maakAf(pas); return { klaar: true, fout };
}
/** Is er een code onderweg? Ook als er binnen de laatste minuut al een gestuurd was: die werkt gewoon. */
const codeOnderweg = r => r.ok || r.fout === 'net-gestuurd';

/** Code nog een keer sturen (code-scherm: bevestigen; nieuw-scherm: wachtwoord herstellen). */
export async function stuurOpnieuw(scherm) {
  const sb = await supabase();
  return scherm === 'nieuw' ? sb.vraagCode(P.email) : sb.stuurOpnieuw(P.email);
}

/** nietVerstuurd en waaromWacht, voor Instellingen: hoeveel wijzigingen er nog niet op de server staan, en waarom als dat niet aan het internet ligt. */
export { uitloggen, ingelogd, nietVerstuurd, waaromWacht, verwijderAccount };

/** Hoeveel wijzigingen de server blijvend weigert (laatste sync-ronde), en die weggooien (core/store). */
export const geweigerd = () => store.status().geweigerd || 0;
/** Heeft de server al je films, cijfers en lijsten? Dan kan er nog wel iets van een ander onderdeel wachten (core/wachten.js). */
export const filmsBinnen = () => !store.status().nietVerstuurd;
/** Komen je films nog van de server? '' = alles is hier al eens opgehaald, anders 'bezig' of 'mislukt'. */
export const nogOphalen = () => store.nogOphalen();
export const gooiGeweigerdWeg = () => store.gooiGeweigerdWeg();

/** 'Mijn gegevens downloaden': het bestand (JSON) en of het volledig is. → {blob, naam, volledig} */
export async function gegevensBestand() {
  const data = await mijnGegevens();
  return {
    blob: new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }),
    naam: APP_NAME.toLowerCase() + '-gegevens-' + today() + '.json',
    volledig: data.volledig
  };
}

// Het deelmenu van de iPhone gaat alleen open vlak na een tik. Duurde het ophalen langer, dan ligt het bestand hier klaar voor de volgende tik.
const KLAAR_MS = 5 * 60e3;
let klaar = null;
export const bestandKlaar = () => (klaar && klaar.voor === ingelogd()?.id && Date.now() - klaar.at < KLAAR_MS ? klaar.b : null);
export const legKlaar = b => { klaar = b && { b, voor: ingelogd()?.id, at: Date.now() } };

/** Op de testserver met ?project=test: de app praat met het testproject (alleen te zien in Instellingen). */
export { opTestproject } from '../../core/auth/project.js';
