// Rekenwerk voor de nieuwe Ontdek, zonder scherm: de week van de maker, het programma en waar je in de straat staat.
import { toDate } from '../../core/format.js';
import { lang } from '../../core/i18n/index.js';

/** Maten van de straat in px, gelijk aan de tekening: een rand aan beide kanten, en per huis een vak. */
export const STRAAT = { rand: 45, vak: 300, hoog: 530, start: 1 };
export const straatBreed = n => STRAAT.rand * 2 + n * STRAAT.vak;
const midden = STRAAT.rand + STRAAT.vak / 2;
export const binnen = (i, n) => Math.max(0, Math.min(n - 1, i));
/** Hoe ver de straat gerold moet zijn om recht voor huis i te staan, op een scherm van `breed` px. */
export const rolVoor = (i, breed, s = 1) => (i * STRAAT.vak + midden) * s - breed / 2;
/** Voor welk huis je staat. */
export const plekBij = (rol, breed, n, s = 1) => binnen(Math.round(((rol + breed / 2) / s - midden) / STRAAT.vak), n);

/** Hoeveel dagen de maker nog te zien is: op maandag komt de volgende, dus op zondag 0. */
export const dagenOver = dag => (7 - toDate(dag).getDay()) % 7;

/** Een link in het voorbeeld: de knop staat er, maar er is nog geen site. */
export const VOORBEELD = 'voorbeeld';

/** Het programma: vanaf vandaag, vroegste eerst. plek = waar het huis in de straat staat (staat er al een plek bij, dan geldt die). */
export const programma = (huizen, vandaag) => huizen.map((h, plek) => ({ plek, ...h })).filter(h => h.datum >= vandaag)
  .sort((a, b) => (a.datum + a.tijd < b.datum + b.tijd ? -1 : 1));

/** 'Yara’s', 'Teuns', 'Joris’' / 'Teun’s': van wie iets is, in de app-taal. */
export const bezit = naam => naam + (lang() !== 'nl' ? '’s' : /[sxz]$/i.test(naam) ? '’' : /([aiou]|[^aeou]y)$/i.test(naam) ? '’s' : 's');
