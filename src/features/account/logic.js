// Account: de stand van de inlogpoort en wat de knoppen doen. Praat met core/auth (Supabase) en core/sessie.
// Geen schermen hier: screen.js tekent, index.js koppelt.
import { supabase } from '../../core/auth/index.js';
import { naInloggen, uitloggen, ingelogd, verwijderAccount, mijnGegevens } from '../../core/sessie.js';
import { store } from '../../core/store/index.js';
import { APP_NAME } from '../../app.config.js';
import { today } from '../../core/format.js';

/** De poort: welk scherm, welk e-mailadres (blijft staan bij wisselen), bezig of niet. basis = waar je begint, en waar de terugknop naartoe gaat;
 *  null = je keek rond zonder account, dus dan is terug: verder in de app. kwijt = je was ingelogd, maar de sessie is weg. */
export const P = { scherm: 'inloggen', basis: 'inloggen', kwijt: false, email: '', bezig: false, open: false, codeGoed: false };   // codeGoed: herstelcode al gebruikt (zie nieuwWachtwoord)

export const SCHERMEN = ['welkom', 'inloggen', 'registreren', 'code', 'vergeten', 'nieuw'];
export const MIN_WACHTWOORD = 8;

/** Controles vóór we iets naar de server sturen (de server controleert daarna nog eens). → foutsoort of null */
export function controleer(scherm, v) {
  const email = (v.email || '').trim();
  if (['inloggen', 'registreren', 'vergeten'].includes(scherm) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'email';
  if (scherm === 'inloggen' && !v.wachtwoord) return 'leeg';
  if (scherm === 'registreren' || scherm === 'nieuw') {
    const w = v.wachtwoord || '';
    if (w.length < MIN_WACHTWOORD || !/[a-z]/i.test(w) || !/[0-9]/.test(w)) return 'zwak';
  }
  if (scherm === 'registreren' && !v.leeftijd16) return 'leeftijd';
  if ((scherm === 'code' || (scherm === 'nieuw' && !v.codeGoed)) && !/^[0-9]{6,10}$/.test((v.code || '').replace(/\s/g, ''))) return 'codevorm';
  return null;
}

const schoon = v => ({ ...v, email: (v.email || '').trim().toLowerCase(), code: (v.code || '').replace(/\s/g, '') });

/**
 * Formulier van het huidige scherm versturen. → {fout} | {naar: scherm} (ander scherm tonen) | {klaar: true} (ingelogd).
 * Bij 'niet-bevestigd' (inloggen vóór het bevestigen) gaat het verder met het code-scherm.
 */
export async function verstuur(scherm, ruw) {
  const fout = controleer(scherm, { ...ruw, codeGoed: P.codeGoed }); if (fout) return { fout };
  const v = schoon(ruw); P.email = v.email || P.email;
  const sb = await supabase();
  let r;
  if (scherm === 'inloggen') {
    r = await sb.logIn(v.email, v.wachtwoord);
    if (r.fout === 'niet-bevestigd') { await sb.stuurOpnieuw(v.email); return { naar: 'code' } }
  } else if (scherm === 'registreren') {
    r = await sb.registreer(v.email, v.wachtwoord, { leeftijd16: v.leeftijd16 });
    if (r.ok && r.bevestigen) return { naar: 'code' };
  } else if (scherm === 'code') r = await sb.bevestig(P.email, v.code);
  else if (scherm === 'vergeten') { r = await sb.vraagCode(v.email); if (r.ok) { P.codeGoed = false; return { naar: 'nieuw' } } }
  else if (scherm === 'nieuw') {
    r = await sb.nieuwWachtwoord(P.email, v.code, v.wachtwoord, { codeAlGoed: P.codeGoed });
    // code klopte, wachtwoord nog niet: opnieuw tekenen zonder codeveld (de code werkt maar één keer)
    if (r.codeGoed && !P.codeGoed) { P.codeGoed = true; return { fout: r.fout, herteken: true } }
  }
  if (r.fout) return { fout: r.fout };
  if (r.account) { P.codeGoed = false; await naInloggen(r.account); return { klaar: true } }
  return { fout: 'onbekend' };
}

/** Code nog een keer sturen (code-scherm: bevestigen; nieuw-scherm: wachtwoord herstellen). */
export async function stuurOpnieuw(scherm) {
  const sb = await supabase();
  return scherm === 'nieuw' ? sb.vraagCode(P.email) : sb.stuurOpnieuw(P.email);
}

export { uitloggen, ingelogd, verwijderAccount };

/** Voor Instellingen: hoeveel wijzigingen er nog niet op de server staan. */
export const nietVerstuurd = () => store.status().nietVerstuurd;

/** Hoeveel wijzigingen de server blijvend weigert (laatste sync-ronde), en die weggooien (core/store). */
export const geweigerd = () => store.status().geweigerd || 0;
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

/** Op de testserver met ?project=test: de app praat met het testproject (alleen te zien in Instellingen). */
export { opTestproject } from '../../core/auth/project.js';
