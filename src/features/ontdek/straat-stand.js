// Waar je in de filmstraat staat, en welke knoppen aan zijn. De html van de pagina is altijd dezelfde; dit zet daarna het licht,
// de tekst van het huis en de knoppen goed. Zo blijft de straat staan als de tab opnieuw getekend wordt.
import { $ } from '../../core/dom.js';
import { bron } from './bron.js';
import { STRAAT, binnen, rolVoor, plekBij } from './agenda.js';
import { kijkInhoud } from './delen.js';
import { zetBanen, allesDicht } from './banen.js';

const ZOEK = 1200;     // ms: zolang rolt de straat uit zichzelf en telt alleen het huis waar hij heen gaat
const SPELING = 60;    // px: zoveel mag de straat verschuiven voordat het gekozen huis verandert
let plek = STRAAT.start, onderweg = 0;
let anker = null;      // {rol, plek, breed}: het huis dat je koos, hoe ver de straat toen gerold was, en hoe breed hij was
let los = false;       // je bent daarna zelf verder gerold
let toetsen = false;   // de straat rolt door Tab: dan kies je pas een huis met Enter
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
  zetKijk($('#v-ontdek')); zetBanen(); const s = el(); if (!s) return;   // zonder filmhuizen is er geen straat
  const n = aantal(), breed = s.clientWidth, rol = s.scrollLeft; toon(binnen(plek, n));
  // staat hij al bij dit huis (of rol je er net langs): niet terugtrekken, er komen steeds nieuwe filmgegevens binnen
  const hier = rol && anker?.breed === breed && ((anker.plek === plek && Math.abs(rol - anker.rol) < SPELING) || plekBij(rol, breed, n, anker) === plek);
  if (breed && !hier) { s.scrollLeft = rolVoor(plek, breed); zetAnker(s.scrollLeft, breed) }
}
const zetAnker = (rol, breed) => { anker = { rol, plek, breed }; los = false };
/** Naar huis i lopen. boven: ook de pagina naar de straat rollen (vanuit het programma). */
export function loopNaar(i, { boven = false } = {}) {
  const s = el(); if (!s) return;
  const gedrag = rustig() ? 'auto' : 'smooth'; toon(binnen(i, aantal())); onderweg = Date.now() + ZOEK;
  zetAnker(Math.max(0, Math.min(s.scrollWidth - s.clientWidth, rolVoor(plek, s.clientWidth))), s.clientWidth);
  s.scrollTo({ left: anker.rol, behavior: gedrag });
  if (boven) { const sc = $('#scroller'), top = $('header.top').offsetHeight; sc.scrollTo({ top: sc.scrollTop + s.getBoundingClientRect().top - sc.getBoundingClientRect().top - top, behavior: gedrag }) }
}
export const stap = n => loopNaar(plek + n);
/** De straat rolt: bij welk huis staan we nu? */
export function gerold(s) {
  if (!s.clientWidth || !anker || toetsen || Date.now() < onderweg || (!los && Math.abs(s.scrollLeft - anker.rol) < SPELING)) return;
  los = true;
  const rol = s.scrollLeft, i = plekBij(rol, s.clientWidth, aantal(), anker); if (i !== plek) toon(i);
  if (rol < 1 || rol > s.scrollWidth - s.clientWidth - 1) anker = { rol, plek, breed: s.clientWidth };   // aan het eind van de straat: van hier loop je langs elk huis terug
}
/** Een vinger of trackpad op de straat: vanaf nu bepaalt je hand waar je bent. hand = false: de straat rolt doordat je er met Tab doorheen loopt. */
export const vastgepakt = (hand = true) => { onderweg = 0; toetsen = !hand };
/** Weer vooraan beginnen (langer dan 2 minuten weg, of uitgelogd). */
export const beginOpnieuw = () => { plek = STRAAT.start; onderweg = 0; anker = null; allesDicht(); zetBanen() };
