// Rekenwerk voor de nieuwe Ontdek, zonder scherm: de week van de maker, het programma en waar je in de straat staat.
import { toDate } from '../../core/format.js';
import { lang, t } from '../../core/i18n/index.js';

/** Maten van de straat in px, gelijk aan de tekening: een rand aan beide kanten, en per huis een vak. */
export const STRAAT = { rand: 45, vak: 300, hoog: 530, start: 1 };
export const straatBreed = n => STRAAT.rand * 2 + n * STRAAT.vak;
const midden = STRAAT.rand + STRAAT.vak / 2;
export const binnen = (i, n) => Math.max(0, Math.min(n - 1, i));
/** Hoe ver de straat gerold moet zijn om recht voor huis i te staan, op een scherm van `breed` px. */
export const rolVoor = (i, breed) => i * STRAAT.vak + midden - breed / 2;
/** Voor welk huis je staat als de straat `rol` px gerold is: op een telefoon het huis in het midden. Op een breed scherm komen de buitenste huizen nooit
 *  in het midden: daar loop je vanaf het huis dat je koos (anker) gelijkmatig door tot het eerste of het laatste, terwijl de straat tot dat eind rolt. */
export function plekBij(rol, breed, n, anker = { rol: 0, plek: 0 }) {
  if (breed < 2 * (midden + STRAAT.vak / 2)) return binnen(Math.round((rol + breed / 2 - midden) / STRAAT.vak), n);
  const [eind, laatste] = rol < anker.rol ? [0, 0] : [straatBreed(n) - breed, n - 1], weg = eind - anker.rol;
  return binnen(Math.round(anker.plek + (weg ? (rol - anker.rol) / weg : 0) * (laatste - anker.plek)), n);
}

/** Hoeveel dagen de maker nog te zien is: op maandag komt de volgende, dus op zondag 0. */
export const dagenOver = dag => (7 - toDate(dag).getDay()) % 7;

/** Een link in het voorbeeld: de knop staat er, maar er is nog geen site. */
export const VOORBEELD = 'voorbeeld';

/** Het programma: vanaf vandaag, vroegste eerst. plek = waar het huis in de straat staat (staat er al een plek bij, dan geldt die). */
export const programma = (huizen, vandaag) => huizen.map((h, plek) => ({ plek, ...h })).filter(h => h.datum >= vandaag)
  .sort((a, b) => (a.datum + a.tijd < b.datum + b.tijd ? -1 : 1));

/* ---- het titelbeeld op een breed scherm: naam en citaat passen altijd ---- */
// hoe breed een letter is in de letter van de naam (Bronserif, groot), in em, zonder accenten. Alles wat hier niet staat is ongeveer .55
const LETTERS = [[/[\s'’]/u, .2], [/[.,\-fijltIJıł]/u, .31], [/[crsz]/u, .42], [/[aegovxyFSZø]/u, .49], [/[ADGKOQRVXYØ]/u, .63], [/[wHNU]/u, .69], [/[mMW]/u, .87]];
/** Hoe breed een naam op één regel wordt, in em. De letters staan .02 em dichter op elkaar (--spatie-groot). */
export const naamBreed = naam => +[...naam.normalize('NFD').replace(/\p{M}/gu, '')].reduce((som, l) => som + (LETTERS.find(([soort]) => soort.test(l))?.[1] ?? .55) - .02, 0).toFixed(2);
/** Steekt er iets onder de regel uit, een letter of een teken eronder (ç, ş, ą, ị)? Dan staat de naam iets hoger. */
export const heeftStaart = naam => /[gjpqyJ,\u0323\u0326-\u0328]/u.test(naam.normalize('NFD'));
/** Het citaat op het titelbeeld is hooguit `max` tekens: tot het eind van een zin als dat kan, anders tot een heel woord. Het hele citaat staat op de makerpagina. */
export function kortCitaat(tekst, max = 100) {
  if (tekst.length <= max) return tekst;
  const zin = [...tekst.slice(0, max + 1).matchAll(/[.!?…]['’"”]?(?=\s)/gu)].pop();
  return zin?.index > max / 3 ? tekst.slice(0, zin.index + zin[0].length) : tekst.slice(0, max).replace(/[\s,;:–-]+\S*$/u, '') + '…';
}
/** ’s, ’t, ’n en ’k horen bij het woord erna: met een harde spatie staan ze nooit los aan het eind van een regel. */
export const bijElkaar = tekst => tekst.replace(/(^|\s)([’'][stnk])\s/gu, '$1$2\u00a0');

/** 13 = dertien. Boven de twintig gewoon het getal. */
export const telwoord = n => t('ontdek.telwoorden').split('|')[n] ?? String(n);
/** 'Yara’s', 'Teuns', 'Joris’' / 'Teun’s': van wie iets is, in de app-taal. */
export const bezit = naam => naam + (lang() !== 'nl' ? '’s' : /[sxz]$/i.test(naam) ? '’' : /([aiou]|[^aeou]y)$/i.test(naam) ? '’s' : 's');
