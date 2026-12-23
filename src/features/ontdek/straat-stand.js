// Waar je in de filmstraat staat, en welke knoppen aan zijn. De html van de pagina is altijd dezelfde; dit zet daarna het licht,
// de tekst van het huis en de knoppen goed. Zo blijft de straat staan als de tab opnieuw getekend wordt.
import { $ } from '../../core/dom.js';
import { bron } from './bron.js';
import { STRAAT, binnen, rolVoor, plekBij } from './agenda.js';
import { kijkInhoud } from './delen.js';

const ZOEK = 1200;   // ms: zolang rolt de straat uit zichzelf en telt alleen het huis waar hij heen gaat
let plek = STRAAT.start, onderweg = 0;
const el = () => $('#v-ontdek .straat');
const rustig = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const aantal = () => document.querySelectorAll('#v-ontdek .huis').length;

/** Licht aan bij huis i, en eronder wat daar draait. */
function toon(i) {
  plek = i;
  document.querySelectorAll('#v-ontdek .lamp').forEach((l, k) => l.classList.toggle('aan', k === i));
  document.querySelectorAll('#v-ontdek .huis').forEach((h, k) => { h.hidden = k !== i });
  const n = aantal();
  document.querySelectorAll('#v-ontdek [data-straat-stap]').forEach(b => b.setAttribute('aria-disabled', String(binnen(i + +b.dataset.straatStap, n) === i)));
}
/** De knoppen Kijklijst onder `root` laten zien wat er op de lijst staat. */
export function zetKijk(root = document) {
  root.querySelectorAll('[data-mk-kijk]').forEach(b => {
    const op = !!bron()?.opLijst?.(b.dataset.mkKijk); if ((b.getAttribute('aria-pressed') === 'true') === op) return;
    b.setAttribute('aria-pressed', String(op)); b.innerHTML = kijkInhoud(op);
  });
}
/** Na het tekenen, en als de tab in beeld komt: alles terug op de plek waar je was. Een verborgen tab kan nog niet rollen. */
export function zetGoed() {
  const s = el(); if (!s) return;
  toon(binnen(plek, aantal())); zetKijk($('#v-ontdek'));
  // staat hij al bij dit huis (of rol je er net langs): niet terugtrekken, er komen steeds nieuwe filmgegevens binnen
  if (s.clientWidth && (!s.scrollLeft || plekBij(s.scrollLeft, s.clientWidth, aantal()) !== plek)) s.scrollLeft = rolVoor(plek, s.clientWidth);
}
/** Naar huis i lopen. boven: ook de pagina naar de straat rollen (vanuit het programma). */
export function loopNaar(i, { boven = false } = {}) {
  const s = el(); if (!s) return;
  const gedrag = rustig() ? 'auto' : 'smooth'; toon(binnen(i, aantal())); onderweg = Date.now() + ZOEK;
  s.scrollTo({ left: rolVoor(plek, s.clientWidth), behavior: gedrag });
  if (boven) { const sc = $('#scroller'), top = $('header.top').offsetHeight; sc.scrollTo({ top: sc.scrollTop + s.getBoundingClientRect().top - sc.getBoundingClientRect().top - top, behavior: gedrag }) }
}
export const stap = n => loopNaar(plek + n);
/** De straat rolt: bij welk huis staan we nu? */
export function gerold(s) {
  if (!s.clientWidth || Date.now() < onderweg) return;
  const i = plekBij(s.scrollLeft, s.clientWidth, aantal()); if (i !== plek) toon(i);
}
/** Een vinger op de straat: vanaf nu bepaalt de vinger waar je bent. */
export const vastgepakt = () => { onderweg = 0 };
/** Weer vooraan beginnen (langer dan 2 minuten weg, of uitgelogd). */
export const beginOpnieuw = () => { plek = STRAAT.start; onderweg = 0 };
