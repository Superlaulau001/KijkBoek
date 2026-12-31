// De pas in de maak: wat je invulde terwijl je een account maakt (maken-logic.js). Het staat alleen in het geheugen. Ga je naar je mail voor de code, dan mag een
// deel ook even op het toestel staan (core/auth/poortstand.js): je geboortedatum en je wachtwoord nooit.
import { naamVormGoed, normaliseerNaam, weergaveGoed } from '../../core/gedeeld/naam.js';
import { pasKleur } from '../../ui/pas.js';

/** zelf = je koos je gebruikersnaam zelf, anders volgt hij je naam; oud = je bent 16 of ouder, dat hoeven we niet nog eens te vragen; voor = het e-mailadres
 *  waarvoor dit account is aangevraagd. Alleen dat account krijgt deze pas: log je in met een oud account, dan verandert daar niets aan. fout = je account is er,
 *  maar je pas kwam er niet op (scherm 'naam'). */
const LEEG = { naam: '', gebruikersnaam: '', zelf: false, kleur: 1, openbaar: true, dag: '', maand: '', jaar: '', oud: false, voor: '', fout: '' };
export const C = { ...LEEG };
export const leegPas = () => { Object.assign(C, LEEG) };
/** Je geboortedatum is alleen nodig om je leeftijd te weten. */
export const vergeetDatum = () => { Object.assign(C, { dag: '', maand: '', jaar: '' }) };
const alsAdres = email => (email || '').trim().toLowerCase();
/** Voor dit adres is een account aangevraagd: daar hoort de pas bij, ook als je het later met een hoofdletter typt. */
export const hoortErbij = email => { C.voor = alsAdres(email) };
/** Is er een pas in de maak voor het account van dit adres? */
export const hoortBij = email => !!C.voor && C.voor === alsAdres(email);

/** Wat er op de pas komt. */
export const opDePas = () => ({ naam: C.naam.trim(), gebruikersnaam: C.gebruikersnaam, kleur: C.kleur, openbaar: C.openbaar });
/** Wat er op het toestel mag staan terwijl je in je mail kijkt, of niets. */
export const omTeOnthouden = email => (hoortBij(email) ? opDePas() : undefined);
/** De app is opnieuw geopend: verder met wat er toen stond. Klopt daar iets niet van, dan is er geen pas in de maak (en krijg je hem later). */
export function neemPas(p, email) {
  if (!p || typeof p.naam !== 'string' || !weergaveGoed(p.naam) || typeof p.gebruikersnaam !== 'string' || !naamVormGoed(p.gebruikersnaam)) return;
  Object.assign(C, LEEG, { naam: p.naam, gebruikersnaam: normaliseerNaam(p.gebruikersnaam), zelf: true, kleur: pasKleur(p.kleur), openbaar: p.openbaar !== false, oud: true }); hoortErbij(email);
}
