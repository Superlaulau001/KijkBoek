// Kort hulpje om één element te vinden.
export const $ = (s, r = document) => r.querySelector(s);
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
/**
 * Naar een scrollpositie springen en het doorrollen van een snelle veeg stoppen. Op iOS rolt een pagina na een harde veeg
 * nog even door, ook als je scrollTop zet: wissel je dan van pagina, dan rolt de nieuwe pagina mee. Even overflow:hidden
 * stopt dat (WebKit), een beeld later mag er weer gescrold worden.
 */
export function stopScroll(el, y = 0) {
  if (!el) return;
  el.style.overflowY = 'hidden'; el.scrollTop = y;
  requestAnimationFrame(() => { el.style.overflowY = ''; if (Math.abs(el.scrollTop - y) > 1) el.scrollTop = y });
}
/** Waarde van een CSS-variabele uit tokens.css (voor canvas en kleurberekeningen). */
export const cssVar = naam => getComputedStyle(document.documentElement).getPropertyValue(naam).trim();
