// Waar je in de filmstraat staat, en welke knoppen aan zijn. De html van de pagina is altijd dezelfde; dit zet daarna het licht,
// de tekst van het huis en de knoppen goed. Zo blijft de straat staan als de tab opnieuw getekend wordt.
import { $ } from '../../core/dom.js';
import { bron } from './bron.js';
import { STRAAT, binnen, rolVoor, plekBij } from './agenda.js';
import { kijkInhoud } from './delen.js';

// ontwerp C: het gekozen huis komt in het midden, maar bij het eerste huis blijft de muur in beeld
const rol = (s, i) => { if (!een()) return rolVoor(i, s.clientWidth); const d = s.querySelectorAll('.cdeur')[i]; return i ? d.offsetLeft + d.offsetWidth / 2 - s.clientWidth / 2 : 0 };
const ZOEK = 1200;   // ms: zolang rolt de straat uit zichzelf en telt alleen het huis waar hij heen gaat
const een = () => !!document.querySelector('#v-ontdek .straatvak.een');
let plek = document.documentElement.classList.contains('groot') && matchMedia('(min-width: 700px)').matches ? 0 : STRAAT.start, onderweg = 0;
const el = () => $('#v-ontdek .straat');
const rustig = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const aantal = () => document.querySelectorAll('#v-ontdek .huis').length;

/** Licht aan bij huis i, en eronder wat daar draait. */
function toon(i) {
  plek = i;
  document.querySelectorAll('#v-ontdek .lamp').forEach((l, k) => l.classList.toggle('aan', k === i));
  document.querySelectorAll('#v-ontdek .huis').forEach((h, k) => { h.hidden = k !== i });
  document.querySelectorAll('#v-ontdek .cdeur').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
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
  if (s.clientWidth) s.scrollLeft = rol(s, plek);
}
/** Naar huis i lopen. boven: ook de pagina naar de straat rollen (vanuit het programma). */
export function loopNaar(i, { boven = false } = {}) {
  const s = el(); if (!s) return;
  const gedrag = rustig() ? 'auto' : 'smooth'; toon(binnen(i, aantal())); onderweg = Date.now() + ZOEK;
  s.scrollTo({ left: rol(s, plek), behavior: gedrag });
  if (boven) { const sc = $('#scroller'), top = $('header.top').offsetHeight; sc.scrollTo({ top: sc.scrollTop + s.getBoundingClientRect().top - sc.getBoundingClientRect().top - top, behavior: gedrag }) }
}
export const stap = n => loopNaar(plek + n);
/** De straat rolt: bij welk huis staan we nu? */
export function gerold(s) {
  if (een() || !s.clientWidth || Date.now() < onderweg) return;
  const i = plekBij(s.scrollLeft, s.clientWidth, aantal()); if (i !== plek) toon(i);
}
/** Een vinger op de straat: vanaf nu bepaalt de vinger waar je bent. */
export const vastgepakt = () => { onderweg = 0 };
/** Weer vooraan beginnen (langer dan 2 minuten weg, of uitgelogd). */
export const beginOpnieuw = () => { plek = STRAAT.start; onderweg = 0 };
