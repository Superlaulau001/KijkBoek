// Een account maken met je filmpas: klopt wat je invulde, en wat er dan naar de server gaat. De server hoort van je leeftijd alleen dat je 16 bent, nooit je
// geboortedatum. Wat je invulde staat in maken-stand.js; geen schermen hier: maken-screen.js tekent, maken-actions.js koppelt.
import { ANDERE_NAAM, maakAf } from '../filmpas/maken.js';
import { alsGebruikersnaam, naamVormGoed, weergaveGoed } from '../../core/gedeeld/naam.js';
import { emailGoed, codeGoed, MAX_WACHTWOORD, MIN_WACHTWOORD, P, verstuur, wachtwoordMis } from './logic.js';
import { C, hoortErbij, opDePas, vergeetDatum } from './maken-stand.js';

export const MIN_LEEFTIJD = 16;
const NAAM_MIN = 3, nog = n => ({ k: 'nog', n });
/** Per veld: klopt het? En zo niet, wat mist er nog ({k, n}, zie account.pas.mist)? Dat komt in de plaats van de naam van het veld. */
export const VELD = {
  naam: { goed: weergaveGoed, mist: () => ({ k: 'naam' }) },
  gebruikersnaam: { goed: naamVormGoed, mist: w => (w ? nog(NAAM_MIN - w.length) : { k: 'gebruikersnaam' }) },
  email: { goed: emailGoed, mist: w => ({ k: w.trim() ? 'emailVorm' : 'email' }) },
  wachtwoord: {
    goed: w => !wachtwoordMis(w),
    mist: w => (!w ? { k: 'wachtwoord' } : w.length < MIN_WACHTWOORD ? nog(MIN_WACHTWOORD - w.length) : !/[0-9]/.test(w) ? { k: 'cijfer' } : !/[a-z]/i.test(w) ? { k: 'letter' } : { k: 'lang', n: MAX_WACHTWOORD })
  },
  code: { goed: codeGoed, mist: () => ({ k: 'code' }) }
};
/** Het eerste veld dat nog niet klopt: [veld, wat er mist], of null. v = {veld: wat erin staat} */
export function eersteMist(v) { const veld = Object.keys(v).find(k => VELD[k] && !VELD[k].goed(v[k])); return veld ? [veld, VELD[veld].mist(v[veld])] : null }

/** Je typt je naam. Je gebruikersnaam volgt, tot je die zelf kiest. c = wat je tot nu toe invulde (bij een pas maken in Instellingen: features/filmpas/vorm.js). */
export function zetNaam(naam, c = C) { c.naam = naam; if (!c.zelf) c.gebruikersnaam = alsGebruikersnaam(naam) }
/** Je kiest zelf een gebruikersnaam. Maak je het veld leeg, dan volgt hij je naam weer. */
export function zetGebruikersnaam(tekst, c = C) { c.gebruikersnaam = alsGebruikersnaam(tekst); c.zelf = !!c.gebruikersnaam }
/** Wat de server van je gebruikersnaam vindt (controleerNaam in features/mijnprofiel) → wat er boven het veld komt te staan (account.pas.mist), of null: hij is vrij. */
export const naamMist = status => { const k = { bezig: 'bezig', 'naam-bezet': 'bezet', 'naam-niet-toegestaan': 'magNiet' }[status]; return k ? { k } : null };

/** Je geboortedatum → 'leeg' (nog niet alles), 'fout' (die dag bestaat niet), 'jong' of 'goed'. Vroegen we het al, dan is niets invullen ook goed. */
export function leeftijd({ dag, maand, jaar, oud } = C, nu = new Date()) {
  if (oud && !dag && !maand && !jaar) return 'goed'; if (!dag || !maand || jaar.length < 4) return 'leeg';
  const d = new Date(+jaar, +maand - 1, +dag); if (+jaar <= 1900 || d > nu || d.getMonth() !== +maand - 1 || d.getDate() !== +dag) return 'fout';
  return new Date(+jaar + MIN_LEEFTIJD, +maand - 1, +dag) > nu ? 'jong' : 'goed';
}
/** De dag dat je 16 wordt (JJJJ-MM-DD). */
export const welkomOp = ({ dag, maand, jaar } = C) => `${+jaar + MIN_LEEFTIJD}-${maand.padStart(2, '0')}-${dag.padStart(2, '0')}`;

/** Je account is er, maar deze naam mag niet op je pas: kies je dan een andere 'gebruikersnaam', of een andere 'naam'? Leeg = je hoeft niets te kiezen (geen internet,
 *  of iets met de server): de app maakt je pas later vanzelf af. */
export const andereNaam = fout => (!ANDERE_NAAM.includes(fout) ? '' : fout === 'weergavenaam' ? 'naam' : 'gebruikersnaam');

/** Versturen wat er staat. v = wat er in de velden staat. → zoals verstuur in logic.js: {klaar, fout?}, of {naar?, zet?, fout?} */
export async function stuur(scherm, v) {
  if (scherm === 'gegevens') {
    if (!C.oud) return { naar: 'geboren' };   // je leeftijd moet eerst bekend zijn
    const r = await verstuur('registreren', { ...v, leeftijd16: true });
    if (r.naar === 'code') { hoortErbij(P.email); vergeetDatum() } return r;
  }
  if (scherm === 'code') return verstuur('code', v);
  const r = await maakAf(opDePas()); return r.fout ? { fout: r.fout } : { klaar: true };
}
