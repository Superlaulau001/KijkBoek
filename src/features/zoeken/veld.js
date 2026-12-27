// Het zoekveld van Zoeken, en de knoppen Films en Vrienden eronder (waar.js). Die komen zodra je in het veld tikt, en gaan weer weg als je het leeg verlaat.
import { $ } from '../../core/dom.js';
import { S } from '../../core/shell.js';
import { zodraLos } from '../../core/vinger.js';
import { t } from '../../core/i18n/index.js';
import { inVrienden, knoppenTeZien, metVrienden, zetOpen } from './waar.js';

const knop = w => `<button role="tab" data-zoek-in="${w}"><span>${t('zoeken.waar.' + w)}</span></button>`;
export const waarHtml = () => `<div class="zwaar" role="tablist" aria-label="${t('zoeken.waar.kies')}" hidden>${knop('films')}${knop('vrienden')}</div>`;

const kop = () => $('#v-browse .zkop'), inKop = el => !!el && !!kop()?.contains(el);

/** Wat er in het veld staat zolang je niets typte, of de knoppen er staan, en welke van de twee aan is. */
export function zetKop() {
  const k = kop(); if (!k) return;
  const q = $('#q', k), rij = $('.zwaar', k), wie = inVrienden(), aan = knoppenTeZien(), tekst = t(wie ? 'zoeken.waar.naam' : aan || !metVrienden() ? 'zoeken.zoekEenFilm' : 'zoeken.waar.alles');
  if (q.placeholder !== tekst) { q.placeholder = tekst; q.setAttribute('aria-label', tekst); q.setAttribute('autocapitalize', wie ? 'off' : 'sentences') }
  for (const b of rij.children) b.setAttribute('aria-selected', b.dataset.zoekIn === S.zoekIn);
  if (rij.hidden !== aan) return;
  const sc = $('#scroller'), res = $('#res'), y = res.getBoundingClientRect().top;
  rij.hidden = !aan;
  const d = res.getBoundingClientRect().top - y; if (d && sc.scrollTop) sc.scrollTop += d;   // was je al gerold, dan blijft staan waar je naar keek
}

/* Weg met de knoppen, maar pas als er niets meer rolt en je vinger los is. Anders verspringt de pagina onder je vinger, of stopt je veeg halverwege. */
const RUST = 160;   // zo lang (ms) mag er niets gerold hebben
let verlaten = false, raakt = false, klok = 0;
function straks() { clearTimeout(klok); klok = setTimeout(() => { if (verlaten && !raakt) zodraLos(sluitKnoppen) }, RUST) }
/** Ben je niet meer met het veld bezig, dan gaan de knoppen nu weg (waar.js zegt of dat mag). */
export function sluitKnoppen() { clearTimeout(klok); verlaten = false; if (!inKop(document.activeElement)) { zetOpen(false); zetKop() } }
/** Naar een andere tab: het toetsenbord weg, en de volgende keer begint het veld weer zoals eerst. */
export function verlaatVeld() { if (inKop(document.activeElement)) document.activeElement.blur(); zetOpen(false) }

document.addEventListener('focusin', e => { if (e.target.id === 'q') { verlaten = false; zetOpen(true); zetKop() } });
document.addEventListener('focusout', e => { if (inKop(e.target) && !inKop(e.relatedTarget)) { verlaten = true; straks() } });
document.addEventListener('scroll', e => { if (verlaten && e.target.id === 'scroller') straks() }, { capture: true, passive: true });
// Luister op het element onder je vinger zelf: wordt dat intussen vervangen (er komen posters binnen), dan hoort alleen dat element nog dat je losliet.
const los = e => { raakt = e.touches.length > 0; if (verlaten && !raakt) straks() };
document.addEventListener('touchstart', e => { raakt = true; for (const s of ['touchend', 'touchcancel']) e.target.addEventListener(s, los, { passive: true }) }, { capture: true, passive: true });
// De knoppen pakken de aandacht niet van het veld af: het toetsenbord blijft staan, zodat je meteen verder kunt typen.
document.addEventListener('mousedown', e => { if (e.target.closest?.('.zwaar')) e.preventDefault() });
