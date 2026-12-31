// Kort hulpje om één element te vinden.
export const $ = (s, r = document) => r.querySelector(s);

const TYPVELD = 'input:not([type="checkbox"], [type="file"]),textarea', metMuis = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
/** De knop waar VoiceOver of het toetsenbord nu op staat, of null. Bij gewoon tikken op een iPhone is dat er nooit een. Een keuzelijst telt alleen
 *  mee op een computer: op een telefoon springt hij open als je hem de focus geeft. */
export const focusKnop = () => { const a = document.activeElement; return a && a !== document.body && a.matches && !a.matches(TYPVELD) && (!a.matches('select') || metMuis()) ? a : null };
/** Waaraan je een knop herkent nadat alles opnieuw is getekend: zijn id, of wat hij doet (data-act, data-open, …). */
const kenmerk = e => e.tagName + (e.id ? '#' + e.id : [...e.attributes].filter(a => a.name.startsWith('data-')).map(a => `|${a.name}=${a.value}`).join(''));
/** Staat deze knop nog in el, maar doet hij het even niet (disabled, omdat er iets loopt)? */
const staatUit = (el, a) => [...el.querySelectorAll(a.tagName)].some(e => e.disabled && kenmerk(e) === kenmerk(a));
/**
 * Vervang je de knop waar VoiceOver op staat, dan begint VoiceOver weer bovenaan. Vraag dit vóór het vervangen: je krijgt een
 * functie die de focus daarna aan dezelfde knop in de nieuwe inhoud geeft (true = gelukt), of null als er niets te onthouden is.
 * naar: waar het verdergaat als die knop er dan niet meer is (selector). Tekstvelden doen niet mee: anders springt het toetsenbord open.
 */
export function onthoudFocus(el, naar) {
  const a = focusKnop(); if (!a || a === el || !el.contains?.(a)) return null;
  const k = kenmerk(a), zelfde = () => [...el.querySelectorAll(a.tagName)].filter(e => kenmerk(e) === k), nr = zelfde().indexOf(a);
  return () => {
    const l = a.isConnected ? [a] : zelfde(), e = l[nr] || l[0] || (naar && el.querySelector(naar)); if (!e) return false;
    if (!e.matches('button,a,input,select,[tabindex]')) e.setAttribute('tabindex', '-1');   // een kop: die kan van zichzelf geen focus krijgen
    e.focus({ preventScroll: true }); return document.activeElement === e;
  };
}
/** Zo lang (ms) nadat je knop verdween zetten we je er nog op terug. Met VoiceOver ben je daarna vast alweer verder. Op een computer weten we of je ergens anders
 *  heen ging: daar is het langer dan het langste wachten op een server (25 s). */
const weer = () => (metMuis() ? 30_000 : 10_000);
/**
 * Voor een vak dat zichzelf steeds opnieuw tekent. De knop waar je op staat kan dan even weg zijn, of even uit staan, omdat er iets loopt ('Opnieuw proberen'). Is hij
 * er daarna weer, dan sta je er ook weer op, als je intussen nergens anders heen ging. Vraag volg(vak) vóór het tekenen, en roep wat je krijgt erna aan.
 * naarBegin: naar de titel, want je knop is er niet meer.
 */
export function maakVolger() {
  let kwijt = null;   // {op: waar je sindsdien staat (de titel, of nergens), knop, terug, tot}
  document.addEventListener('focusin', e => { if (e.target !== kwijt?.op) kwijt = null });   // je ging zelf ergens anders heen
  return vak => {
    const toen = kwijt?.op === document.activeElement && Date.now() < kwijt.tot && kwijt, k = toen || { knop: focusKnop(), terug: onthoudFocus(vak), tot: Date.now() + weer() }; kwijt = null;
    return naarBegin => {
      if (!k.terug || k.terug()) return;
      if (!vak.contains(document.activeElement) && !staatUit(vak, k.knop)) naarBegin();
      kwijt = { ...k, op: document.activeElement };
    };
  };
}
/**
 * Tekent de app uit zichzelf opnieuw terwijl je typt (je draait je tablet, of versleept het venster), dan blijft wat je typte staan, met de cursor op dezelfde
 * plek. Vraag dit vóór het tekenen; de functie die je krijgt, zet het erna terug.
 */
export function onthoudTypen(el) {
  const velden = [...el.querySelectorAll(TYPVELD)].filter(v => v.id), a = document.activeElement, zoek = id => el.querySelector('#' + CSS.escape(id));
  const getypt = velden.filter(v => v.value !== v.defaultValue).map(v => [v.id, v.value]), cursor = velden.includes(a) && [a.selectionStart, a.selectionEnd];
  return () => {
    for (const [id, tekst] of getypt) { const v = zoek(id); if (v && v.value !== tekst) v.value = tekst }
    const v = cursor && zoek(a.id); if (!v) return;
    if (v !== document.activeElement) v.focus({ preventScroll: true }); try { v.setSelectionRange(...cursor) } catch (e) { /* een datum heeft geen cursor */ }
  };
}
/**
 * HTML in een element zetten, maar niets aanraken als die gelijk is aan de vorige keer (en er sindsdien niets anders in is
 * gezet). Zo knipperen posters niet, loopt het maatje gewoon door en blijft alles staan als er gegevens binnenkomen die dit
 * scherm niet veranderen (bijv. tijdens het laden van duizenden films). Geeft true als er echt iets is vervangen.
 * sleutel = waarop vergeleken wordt, als dat niet de html zelf is.
 */
export function zetHtml(el, html, sleutel = html) {
  const v = el.__kbHtml;
  if (v && v.html === sleutel && v.eerste === el.firstChild && v.n === el.childNodes.length) return false;
  const focus = onthoudFocus(el);
  el.innerHTML = html;
  el.__kbHtml = { html: sleutel, eerste: el.firstChild, n: el.childNodes.length };
  focus?.();
  return true;
}
/** Html in el zetten, vóór het element na (of achteraan). → wat erbij kwam */
function zetErin(el, html, na) {
  const voor = na ? na.previousSibling : el.lastChild, uit = [];
  if (na) na.insertAdjacentHTML('beforebegin', html); else el.insertAdjacentHTML('beforeend', html);
  for (let n = voor ? voor.nextSibling : el.firstChild; n && n !== na; n = n.nextSibling) uit.push(n);
  return uit;
}
/**
 * zetHtml voor een pagina in stukken: alleen een stuk dat anders is wordt vervangen. Komt er onderaan iets binnen, dan blijven de titel en de knoppen gewoon staan,
 * en loopt een beweging daarin door. Een stuk is leeg of begint met een element, en het zijn er altijd evenveel. Geeft true als er echt iets is vervangen.
 */
export function zetStukken(el, stukken) {
  const oud = el.__kbStukken, staat = oud?.flatMap(s => s.nodes), heel = oud?.length === stukken.length && staat.length === el.childNodes.length && staat.every((n, i) => n === el.childNodes[i]);
  if (heel && stukken.every((html, i) => html === oud[i].html)) return false;
  const focus = onthoudFocus(el), nieuw = []; let na = null;
  if (!heel) el.replaceChildren();
  for (let i = stukken.length - 1; i >= 0; i--) {   // van achter naar voren, en eerst het nieuwe erin: zo is de pagina nooit even te kort
    const html = stukken[i], zelfde = heel && html === oud[i].html;
    nieuw[i] = zelfde ? oud[i] : { html, nodes: zetErin(el, html, heel && oud[i].nodes[0] ? oud[i].nodes[0] : na) };
    if (heel && !zelfde) oud[i].nodes.forEach(n => n.remove());
    na = nieuw[i].nodes[0] || na;
  }
  el.__kbHtml = null; el.__kbStukken = nieuw; focus?.(); return true;
}
/** De volgende zetHtml(el) of zetStukken(el) vervangt altijd, ook bij gelijke html: el toont straks iets anders, of er is los in gewijzigd. */
export const vergeetHtml = el => { el.__kbHtml = el.__kbStukken = null };
/** Een laagje dat er even bij ligt (een beweging, ui/beweeg). zetHtml merkt er niets van: met dezelfde html blijft het vak met rust, en het laagje dus ook. */
export function legErop(el, laagje) { el.append(laagje); if (el.__kbHtml) el.__kbHtml.n++ }
export function haalEraf(laagje) { const v = laagje.parentElement?.__kbHtml; laagje.remove(); if (v) v.n-- }
// Een kaart zonder de laadstand van zijn poster (ui/poster.js): die hoort niet mee te tellen als 'veranderd'.
export const kern = h => h.replace(/<img class="fi[^>]*>/g, i => (i.match(/data-pc="([^"]*)"/) || i.match(/src="([^"]*)"/) || ['', ''])[1]);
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
  const alle = () => [...el.querySelectorAll('[data-rij]')], stand = {}, focus = onthoudFocus(el);
  for (const r of alle()) stand[r.dataset.rij] = r.scrollLeft;
  const nieuw = zetHtml(el, html, kern(html));
  for (const r of alle()) { vulRij(r, rijen[r.dataset.rij] || []); if (nieuw && stand[r.dataset.rij]) r.scrollLeft = stand[r.dataset.rij] }
  focus?.();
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
/** Zo ver moet je rollen om r ({top, bottom}) tussen boven en onder te krijgen, met wat ruimte eromheen: zo min mogelijk, en 0 als het er al staat.
 *  Past het niet, dan staat het begin bovenaan; vult het de hele plek al, dan blijft het zo. */
export function rolNodig(r, boven, onder, ruimte = 12) {
  const erboven = r.top - boven, eronder = onder - r.bottom;   // minder dan 0: daar valt het buiten beeld
  if (eronder < 0 && erboven > 0) return Math.max(0, Math.min(ruimte - eronder, erboven - ruimte));
  if (erboven < 0 && eronder > 0) return -Math.max(0, Math.min(ruimte - erboven, eronder - ruimte));
  return 0;
}
/** Rustig naar boven rollen; staat 'Verminder beweging' aan, dan in één keer. */
export const rolNaarBoven = el => el.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
/** Waarde van een CSS-variabele uit tokens.css (voor canvas en kleurberekeningen). */
export const cssVar = naam => getComputedStyle(document.documentElement).getPropertyValue(naam).trim();
