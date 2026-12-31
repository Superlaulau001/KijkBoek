// Iets vliegt in een boog naar een andere plek in het scherm: het affiche van een film naar Profiel, een vriend naar zijn stoel. Opzij en op-en-neer hebben elk een
// eigen vaart en dus elk een eigen laag; samen maken ze de boog (boogStappen in stappen.js).
import { boogStappen } from './stappen.js';
import { an, daarna, laag } from './basis.js';

/**
 * wat = een los element, dat van en naar = {x, y, b, h} in het scherm vliegt (naar: alleen het midden telt). vorm = zie boogStappen. Vraag eerst zelf of het mag().
 * → een belofte: aangekomen. Het laagje is dan weg.
 */
export function vlieg(wat, van, naar, { duur, ...vorm }) {
  const opzij = laag('bw-vlucht', 'div'), hoogte = laag('bw-vlucht-hoog', 'div'), maat = laag('bw-vlucht-maat', 'div');
  opzij.style.cssText = `left:${van.x}px;top:${van.y}px;width:${van.b}px;height:${van.h}px`; maat.append(wat); hoogte.append(maat); opzij.append(hoogte); document.body.append(opzij);
  const k = boogStappen({ dx: naar.x + naar.b / 2 - van.x - van.b / 2, dy: naar.y + naar.h / 2 - van.y - van.h / 2, ...vorm }), op = { blijf: true };
  return daarna([an(opzij, k.opzij, duur, op), an(hoogte, k.hoogte, duur, op), an(maat, k.maat, duur, op)], () => opzij.remove());
}
/** Waar een element nu in het scherm staat, zoals vlieg() het wil. */
export const inBeeld = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, b: r.width, h: r.height } };
