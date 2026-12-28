// De kop van Zoeken: de titel, het zoekveld en de knoppen waarmee je kiest wat je zoekt (waar.js). Tik je in het veld, dan schuift het omhoog naar de plek van
// de titel, met 'Annuleren' ernaast en de knoppen eronder (klasse open; de beweging zelf staat in style.css). De kop is altijd even hoog, dus de pagina
// eronder verspringt nooit. Verlaat je het veld terwijl er niets in staat, dan gaat alles weer terug.
import { $, rolNodig, zetHtml } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { kopOpen, plekken, waarNu, zetBezig } from './waar.js';

/** Wat er in een leeg veld staat: in rust alles wat je kunt zoeken, en daarna wat je moet typen. */
const veldTekst = () => t(kopOpen() ? 'zoeken.waar.typ.' + waarNu() : 'zoeken.waar.leeg.' + plekken().join('-'));
/** Met een hoofdletter beginnen terwijl je typt: elk woord van een naam, en bij een gebruikersnaam nooit. */
const HOOFDLETTER = { films: 'sentences', vrienden: 'off', makers: 'words' };
const knop = w => `<button role="tab" data-zoek-in="${w}"><span>${t('zoeken.waar.' + w)}</span></button>`;
export const kopHtml = () => `<div class="zkop${kopOpen() ? ' open' : ''}"><div class="ztitel pagtitel" aria-hidden="true">${t('tab.browse')}</div>
  <div class="zveld"><button class="zterug" id="tback" data-act="fhome" aria-label="${t('ui.terugFilters')}" hidden>${svg('back', 2.2)}</button>
  <div class="search">${svg('browse', 2)}<input id="q" type="search" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"><button class="filterknop" data-act="fcats" aria-label="${t('zoeken.alleFilters')}">${svg('schuiven', 2)}</button><button class="clear" data-act="clearq" aria-label="${t('zoeken.leegmaken')}" hidden>${svg('x', 2.2)}</button></div>
  <button class="zstop" data-act="zoekStop"><span><i>${t('zoeken.waar.stop')}</i></span></button></div>
  <div class="zwaar hscroll" role="tablist" aria-label="${t('zoeken.waar.kies')}"></div></div>`;

const kop = () => $('#v-browse .zkop'), inKop = el => !!el && !!kop()?.contains(el);

/** De kop zoals hij nu hoort: open of niet, wat er in het lege veld staat, en welke knop aan is. */
export function zetKop() {
  const k = kop(); if (!k) return;
  const q = $('#q', k), rij = $('.zwaar', k), nu = waarNu(), tekst = veldTekst();
  k.classList.toggle('open', kopOpen());
  if (q.placeholder !== tekst) { q.placeholder = tekst; q.setAttribute('aria-label', tekst); q.setAttribute('autocapitalize', HOOFDLETTER[nu]) }
  zetHtml(rij, plekken().map(knop).join(''));
  for (const b of rij.children) {
    const aan = b.dataset.zoekIn === nu; if (b.getAttribute('aria-selected') === String(aan)) continue;
    b.setAttribute('aria-selected', aan); if (aan) inBeeld(b, rij);
  }
}
/** Passen de knoppen niet naast elkaar (grote letters), dan rolt de rij opzij. De knop die je koos staat er altijd helemaal in. */
function inBeeld(b, rij) { const r = b.getBoundingClientRect(), v = rij.getBoundingClientRect(), x = rolNodig({ top: r.left, bottom: r.right }, v.left, v.right, 20); if (x) rij.scrollLeft += x }
/** Klaar met zoeken, of naar een andere tab: het toetsenbord weg, en het veld terug op zijn plek (als er niets meer in staat: waar.js). */
export function verlaatVeld() {
  const a = document.activeElement; if (inKop(a) && !a.matches('.filterknop, .zterug')) a.blur();   // die twee blijven staan: daar kun je met het toetsenbord verder
  zetBezig(false); zetKop();
}

// Een iPhone staat even stil terwijl het toetsenbord komt, de eerste keer wel een kwart seconde. Begon het veld dan al te schuiven, dan zag je het springen.
// Daarom pas na twee beeldjes: het tweede komt er pas als het scherm weer beweegt.
const zodraHetBeweegt = fn => requestAnimationFrame(() => requestAnimationFrame(fn));
document.addEventListener('focusin', e => { if (e.target.id === 'q' || (kopOpen() && inKop(e.target))) { zetBezig(true); zodraHetBeweegt(zetKop) } });
// Pas even later kijken: tik je op het kruisje, dan sta je meteen weer in het veld. En ga je naar een ander venster van je computer, dan ben je hier nog niet weg.
document.addEventListener('focusout', e => { if (inKop(e.target)) setTimeout(() => { if (!inKop(document.activeElement)) { zetBezig(false); zetKop() } }) });
// De knoppen pakken de aandacht niet van het veld af: het toetsenbord blijft staan, zodat je meteen verder kunt typen.
document.addEventListener('mousedown', e => { if (e.target.closest?.('.zwaar, .zstop')) e.preventDefault() });
