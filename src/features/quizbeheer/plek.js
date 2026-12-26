// Je plek op het scherm houden als het opnieuw getekend wordt: wat je aan het lezen was, het veld waarin je typt, en de knop waar je met het toetsenbord of
// VoiceOver op stond. En iets in beeld schuiven. Alles binnen het venster zelf: scrollIntoView schuift op een laptop de hele pagina mee.
import { $, focusKnop } from '../../core/dom.js';
import { keepTop } from '../../core/sheets.js';

const paneel = $('#panel'), vak = e => e.getBoundingClientRect(), RUIMTE = 12;
/** Het stuk van het venster waar iets te zien is: onder de kop die blijft staan, en boven de tabbalk. */
function zicht() { const p = vak(paneel), kop = paneel.querySelector('.kopbalk'); return { boven: p.top + (kop ? vak(kop).height : 0), onder: p.bottom } }
/** Hier rolt het venster nu naartoe: [wat, tot wanneer]. Raak je intussen zelf iets aan, dan niet meer. */
let heen = null;
for (const n of ['wheel', 'pointerdown', 'keydown']) paneel.addEventListener(n, () => { heen = null }, { passive: true });
/** Schuif net genoeg om dit stuk (een selector, of het element zelf) te laten zien. Past het niet, dan het begin ervan. */
export function laatZien(wat) {
  const e = typeof wat === 'string' ? paneel.querySelector(wat) : wat; if (!e) return; const r = vak(e), { boven, onder } = zicht();
  const omlaag = r.bottom + RUIMTE - onder, over = r.top - RUIMTE - boven, stap = omlaag > 0 ? Math.min(omlaag, over) : Math.min(over, 0); if (!stap) return;
  heen = [wat, Date.now() + 1000]; paneel.scrollTo({ top: paneel.scrollTop + stap, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}

/** Staat dit er niet, of niet helemaal in beeld? Dan moet wat daar te lezen is ook nog ergens anders staan. */
export function buitenBeeld(zoek) {
  const e = paneel.querySelector(zoek); if (!e) return true; const r = vak(e), { boven, onder } = zicht(); return r.top < boven || r.bottom > onder;
}
/** Iets meteen onder de kop zetten, zonder beweging: op dat moment schuift er al een toetsenbord in beeld. */
export const zetBovenaan = e => { paneel.scrollTop += vak(e).top - RUIMTE - zicht().boven };

// Een tekstvak met data-groei is altijd zo hoog als wat erin staat, ook terwijl je typt.
/** Even kleiner om te meten: daardoor mag de pagina niet verspringen. */
function groei(el) { const y = paneel.scrollTop; el.style.height = ''; el.style.height = el.scrollHeight + 'px'; if (paneel.scrollTop !== y) paneel.scrollTop = y }
paneel.addEventListener('input', e => { if ('groei' in e.target.dataset) groei(e.target) });
/** Na het tekenen: wat er al stond. */
export const laatGroeien = () => paneel.querySelectorAll('textarea[data-groei]').forEach(groei);

// ---------- opnieuw tekenen ----------
const VELD = 'textarea, input:not([type="checkbox"], [type="file"])', KNOP = 'button, a[href], select, textarea, input';
const MERK = 'h2, .qbrij, button, textarea, [data-merk]';
/** Waaraan je een stuk van het scherm herkent als het opnieuw getekend is: wat erbij hoort (data-…), en anders wat er staat. */
const merk = e => [e.tagName, e.id, ...Object.entries(e.dataset).flat(), e.id || Object.keys(e.dataset).length ? '' : e.textContent.slice(0, 60)].join('|');
const knoppen = () => [...paneel.querySelectorAll(KNOP)].filter(e => e.getClientRects().length);
/** Sta je helemaal bovenaan? Daar mag nieuws bovenaan komen te staan. Anders blijft alles waar het is. */
export const isBovenaan = () => paneel.scrollTop < 1;
/** Wat er nu in beeld staat en hoe hoog: [[merk, y]]. Typ je, dan telt het veld het eerst. */
function inBeeld(veld) {
  if (isBovenaan()) return []; const { boven, onder } = zicht();
  return [...(veld ? [veld] : []), ...paneel.querySelectorAll(MERK)].map(e => [merk(e), vak(e).top]).filter(([, y]) => y >= boven && y < onder);
}
/** Het venster opnieuw tekenen zonder dat je je plek kwijt bent. */
export function opPlek() {
  // de cursor telt vanaf het einde: ging er vooraan iets af (het deel dat al verstuurd is), dan staat hij nog bij dezelfde letter
  const a = document.activeElement, veld = a?.id && a.matches(VELD) && paneel.contains(a) ? a : null;
  const lang = veld?.value.length, cursor = veld && [veld.selectionStart, veld.selectionEnd].map(n => lang - n);
  const knop = focusKnop(), nr = knop ? knoppen().indexOf(knop) : -1, was = inBeeld(veld); let naar = null; keepTop();
  if (veld && !veld.isConnected) {   // het veld is vervangen: weer erin, met de cursor waar hij was, zodat het toetsenbord open blijft
    const v = paneel.querySelector('#' + CSS.escape(veld.id)); v?.focus({ preventScroll: true });
    try { v?.setSelectionRange(...cursor.map(n => Math.max(0, v.value.length - n))) } catch { /* een datum heeft geen cursor */ }
  } else if (nr >= 0 && !knop.isConnected && (!paneel.contains(document.activeElement) || document.activeElement.matches('h1, h2, h3'))) {   // die knop is weg (dan ben je nergens, of op de titel): verder bij wat er nu op zijn plek staat
    const l = knoppen(); naar = l[Math.min(nr, l.length - 1)]; naar?.focus({ preventScroll: true });
  }
  const nu = new Map(was.length ? [...paneel.querySelectorAll(MERK)].map(e => [merk(e), e]) : []), vast = was.find(([m]) => nu.has(m)), schuif = vast ? vak(nu.get(vast[0])).top - vast[1] : 0;
  if (schuif) paneel.scrollTop += schuif;
  if (naar) laatZien(naar);   // die stond misschien half onder de rand
  // rolde het venster net ergens heen, dan stopte dat door dit schuiven: verder dus, maar pas in het volgende beeldje, want eerder telt het niet
  else if (schuif && heen && Date.now() < heen[1]) requestAnimationFrame(() => { if (heen) laatZien(typeof heen[0] === 'string' ? heen[0] : focusKnop()) });
}
