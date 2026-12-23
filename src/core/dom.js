// Kort hulpje om één element te vinden.
export const $ = (s, r = document) => r.querySelector(s);
/** Ligt er iets overheen, dan kom je met Tab of VoiceOver niet in wat eronder ligt. Dat kan om meer redenen tegelijk: een venster, en daaroverheen de
 *  inlogpoort. Pas als ze allemaal weg zijn, doet het weer mee. */
export function zetUit(el, reden, aan) { const r = (el.__kbUit ||= new Set()); if (aan) r.add(reden); else r.delete(reden); el.inert = r.size > 0 }
/** De inlogpoort ligt over de hele app heen. */
export const zetAchterPoort = aan => { for (const e of document.querySelectorAll('#scroller, #tabs, #sheet')) zetUit(e, 'poort', aan) };
/**
 * HTML in een element zetten, maar niets aanraken als die gelijk is aan de vorige keer (en er sindsdien niets anders in is
 * gezet). Zo knipperen posters niet, loopt het maatje gewoon door en blijft alles staan als er gegevens binnenkomen die dit
 * scherm niet veranderen (bijv. tijdens het laden van duizenden films). Geeft true als er echt iets is vervangen.
 * sleutel = waarop vergeleken wordt, als dat niet de html zelf is.
 */
export function zetHtml(el, html, sleutel = html) {
  const v = el.__kbHtml;
  if (v && v.html === sleutel && v.eerste === el.firstChild && v.n === el.childNodes.length) return false;
  el.innerHTML = html;
  el.__kbHtml = { html: sleutel, eerste: el.firstChild, n: el.childNodes.length };
  return true;
}
/** De volgende zetHtml(el) vervangt altijd, ook bij gelijke html: el toont straks iets anders, of er is los in gewijzigd. */
export const vergeetHtml = el => { el.__kbHtml = null };
// Een kaart zonder de laadstand van zijn poster (ui/poster.js): die hoort niet mee te tellen als 'veranderd'.
const kern = h => h.replace(/<img class="fi[^>]*>/g, i => (i.match(/data-pc="([^"]*)"/) || i.match(/src="([^"]*)"/) || ['', ''])[1]);
function vulRij(rij, kaarten) {
  const nieuw = kaarten.map(kern), oud = rij.__kbKaarten || [];
  kaarten.forEach((h, i) => { const nu = rij.children[i]; if (!nu) rij.insertAdjacentHTML('beforeend', h); else if (oud[i] !== nieuw[i]) nu.outerHTML = h });
  while (rij.children.length > kaarten.length) rij.lastElementChild.remove();
  rij.__kbKaarten = nieuw;
}
/**
 * zetHtml voor een pagina met schuifrijen. rijen = {naam: [html per kaart]}, elk in zijn eigen <div data-rij="naam"> (leeg in de
 * html). Alleen kaarten die veranderen worden vervangen en nieuwe komen erachter: een rij blijft staan waar je was, en rolt
 * gewoon door terwijl er films bijkomen.
 */
export function zetRijen(el, html, rijen) {
  const alle = () => [...el.querySelectorAll('[data-rij]')], stand = {};
  for (const r of alle()) stand[r.dataset.rij] = r.scrollLeft;
  const nieuw = zetHtml(el, html, kern(html));
  for (const r of alle()) { vulRij(r, rijen[r.dataset.rij] || []); if (nieuw && stand[r.dataset.rij]) r.scrollLeft = stand[r.dataset.rij] }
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
