// Kort hulpje om één element te vinden.
export const $ = (s, r = document) => r.querySelector(s);
/** Waarde van een CSS-variabele uit tokens.css (voor canvas en kleurberekeningen). */
/**
 * HTML in een element zetten, maar niets aanraken als die gelijk is aan de vorige keer (en er sindsdien niets anders in is
 * gezet). Zo knipperen posters niet, loopt het maatje gewoon door en blijft alles staan als er gegevens binnenkomen die dit
 * scherm niet veranderen (bijv. tijdens het laden van duizenden films). Geeft true als er echt iets is vervangen.
 */
export function zetHtml(el, html) {
  const v = el.__kbHtml;
  if (v && v.html === html && v.eerste === el.firstChild && v.n === el.childNodes.length) return false;
  el.innerHTML = html;
  el.__kbHtml = { html, eerste: el.firstChild, n: el.childNodes.length };
  return true;
}
export const cssVar = naam => getComputedStyle(document.documentElement).getPropertyValue(naam).trim();
