// Waar elke beweging op leunt. Een beweging gaat zo: onthoud wat er staat, teken gewoon het nieuwe scherm, en speel daarna af hoe het oude het nieuwe wordt. Wat je
// ziet bewegen is dus altijd een laagje dat vanzelf weggaat: het scherm zelf klopt al vanaf de tik, je kunt meteen verder, en VoiceOver merkt er niets van.
// De laagjes heten .bw-… en staan in beweeg.css. Uit met flags.bewegingen, en met 'Verminder beweging' op het toestel.
import { flags } from '../../flags.js';
import { metWacht, VAART } from './stappen.js';

/** Mag er iets bewegen? Niet met 'Verminder beweging', niet als niemand kijkt, en niet in een test zonder echt scherm. */
export const mag = () => flags.bewegingen && typeof matchMedia === 'function' && !!document.documentElement?.animate
  && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Ligt er niets over de pagina: geen venster, geen inlogscherm en niet het beeld van het opstarten? */
export function vrij() {
  const [venster, poort, begin] = ['#sheet', '#poort', '#intro'].map(s => document.querySelector(s));
  return venster.hidden && poort.hidden && (!begin || begin.classList.contains('weg'));
}
/** Als er niets te bewegen valt: wat onthoudVak() en de rest dan teruggeven. */
export const niets = () => {};

/** Eén beweging. Daarna geldt weer gewoon wat er in de pagina staat. blijf = het blijft op de laatste stap staan (voor een laagje dat daarna weggaat). */
export function an(el, stappen, duur, { vaart = VAART.uit, wacht = 0, blijf = false, rondes = 1, deel } = {}) {
  const k = metWacht(stappen, duur, wacht, vaart), a = el.animate(k.stappen, { duration: k.duur, easing: 'linear', fill: blijf ? 'both' : 'backwards', iterations: rondes, ...(deel && { pseudoElement: deel }) });
  a.finished.catch(niets); return a;
}
/** fn als ze allemaal klaar zijn, of afgebroken. */
export const daarna = (acties, fn) => Promise.allSettled([acties].flat().map(a => a.finished)).then(fn);

/** Een laagje dat alleen beeld is. */
export function laag(naam, tag = 'i') { const el = document.createElement(tag); el.className = naam; el.setAttribute('aria-hidden', 'true'); return el }
/** Waar iets staat, gezien vanuit een vak eromheen (dat position heeft). */
export function plek(el, vak) {
  const r = el.getBoundingClientRect(), v = vak.getBoundingClientRect();
  return { x: r.left - v.left - vak.clientLeft + vak.scrollLeft, y: r.top - v.top - vak.clientTop + vak.scrollTop, b: r.width, h: r.height };
}
/** Het vak waar een laagje in komt moet position hebben. Heeft het die niet, dan krijgt het hem zolang. */
export const anker = vak => { if (getComputedStyle(vak).position === 'static') vak.classList.add('bw-anker') };

/** Dezelfde knop, ook als het scherm intussen opnieuw getekend is. kies = waarmee je hem vindt; staan er meer (een film die twee vrienden zagen), dan de zoveelste. */
export const zelfde = (knop, kies) => { const nr = [...document.querySelectorAll(kies)].indexOf(knop); return () => (knop.isConnected ? knop : document.querySelectorAll(kies)[nr]) };

/** Dingen die na elkaar tevoorschijn komen, elk iets later dan het vorige. stappen = voor allemaal gelijk, of (nummer, element) → stappen. */
export const naElkaar = (els, stappen, { stap, duur, vaart, wacht = 0, blijf } = {}) => (mag() ? [...els].map((el, i) => an(el, typeof stappen === 'function' ? stappen(i, el) : stappen, duur, { vaart, wacht: wacht + i * stap, blijf })) : []);
