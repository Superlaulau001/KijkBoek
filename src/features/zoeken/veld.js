// De kop van Zoeken: de titel, het zoekveld en de knoppen waarmee je kiest wat je zoekt (waar.js). Tik je in het veld, dan schuift het omhoog naar de plek van
// de titel, met 'Annuleren' ernaast en de knoppen eronder (klasse open; de beweging zelf staat in style.css). De kop is altijd even hoog, dus de pagina
// eronder verspringt nooit. Verlaat je het veld terwijl er niets in staat, dan gaat alles weer terug.
import { $, rolNodig, zetHtml } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { isNative } from '../../core/platform.js';
import { svg } from '../../ui/icon.js';
import { kopOpen, plekken, waarNu, zetBezig } from './waar.js';

/** Wat er in een leeg veld staat: in rust alles wat je kunt zoeken, en daarna wat je moet typen. */
const veldTekst = () => t(kopOpen() ? 'zoeken.waar.typ.' + waarNu() : 'zoeken.waar.leeg.' + plekken().join('-'));
/** Met een hoofdletter beginnen terwijl je typt: elk woord van een naam, en bij een gebruikersnaam nooit. */
const HOOFDLETTER = { films: 'sentences', vrienden: 'off', makers: 'words' };
const knop = w => `<button role="tab" data-zoek-in="${w}"><span>${t('zoeken.waar.' + w)}</span></button>`;
export const kopHtml = () => `<div class="zkop${kopOpen() ? ' open' : ''}"><div class="ztitel pagtitel" aria-hidden="true">${t('tab.browse')}</div>
  <div class="zveld"><button class="zterug" id="tback" data-act="fhome" aria-label="${t('ui.terugFilters')}" hidden>${svg('back', 2.2)}</button><i class="zvlak"></i>
  <div class="search">${svg('browse', 2)}<input id="q" type="search" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></div>
  <div class="zschuif"><div class="zeind"><button class="filterknop" data-act="fcats" aria-label="${t('zoeken.alleFilters')}">${svg('schuiven', 2)}</button><button class="clear" data-act="clearq" aria-label="${t('zoeken.leegmaken')}" hidden>${svg('x', 2.2)}</button></div>
  <button class="zstop" data-act="zoekStop"><span>${t('zoeken.waar.stop')}</span></button></div></div>
  <div class="zwaar hscroll" role="tablist" aria-label="${t('zoeken.waar.kies')}"></div></div>`;

const kop = () => $('#v-browse .zkop'), inKop = el => !!el && !!kop()?.contains(el);
/** De rand om het veld: hier typ je. Hij komt en gaat samen met het schuiven, ook als het toetsenbord pas iets later volgt. */
const zetRand = aan => kop()?.classList.toggle('typt', aan);

function zetTekst(k) {
  const q = $('#q', k), tekst = veldTekst(); if (q.placeholder === tekst) return;
  q.placeholder = tekst; q.setAttribute('aria-label', tekst); q.setAttribute('autocapitalize', HOOFDLETTER[waarNu()]);
}
/** De kop zoals hij nu hoort: open of niet, wat er in het lege veld staat, en welke knop aan is. */
export function zetKop() {
  const k = kop(); if (!k) return;
  const rij = $('.zwaar', k), nu = waarNu(); k.classList.toggle('open', kopOpen()); zetTekst(k);
  zetHtml(rij, plekken().map(knop).join(''));
  for (const b of rij.children) {
    const aan = b.dataset.zoekIn === nu; if (b.getAttribute('aria-selected') === String(aan)) continue;
    b.setAttribute('aria-selected', aan); if (aan) inBeeld(b, rij);
  }
}
/** Passen de knoppen niet naast elkaar (grote letters), dan rolt de rij opzij. De knop die je koos staat er altijd helemaal in. */
function inBeeld(b, rij) { const r = b.getBoundingClientRect(), v = rij.getBoundingClientRect(), x = rolNodig({ top: r.left, bottom: r.right }, v.left, v.right, 20); if (x) rij.scrollLeft += x }

// Een iPhone staat stil terwijl het toetsenbord komt of gaat, de eerste keer wel een kwart seconde. Begint het veld precies dan te schuiven, dan mis je het begin en zie
// je een sprong. Is het eenmaal op gang, dan loopt het gewoon door (style.css). Daarom zitten er altijd vier beeldjes tussen het toetsenbord en het schuiven: met twee of
// drie haalde het een het ander soms nog in (28 december 2026 gemeten in de simulator). In de app begint het schuiven bij je tik, en komt daarna pas het toetsenbord. Een
// browser geeft alleen een toetsenbord op het moment van de tik zelf, en met het vinkje boven het toetsenbord sluit iOS het zelf: dan wacht het schuiven.
// Alleen het laatste telt: tik je intussen al ergens anders op, dan gaat het vorige niet meer door.
let beurt = 0;
function naVierBeeldjes(fn) { const mijn = ++beurt; let n = 4; const tel = () => { if (mijn !== beurt) return; if (n--) requestAnimationFrame(tel); else fn() }; tel() }
/** Klaar met zoeken, of naar een andere tab: het veld terug op zijn plek (als er niets meer in staat: waar.js), en het toetsenbord weg. */
export function verlaatVeld() {
  const a = document.activeElement; beurt++; zetBezig(false); zetRand(false); zetKop();
  if (inKop(a) && !a.matches('.filterknop, .zterug')) naVierBeeldjes(() => a.blur());   // die twee blijven staan: daar kun je met het toetsenbord verder
}
document.addEventListener('mousedown', e => {
  const q = e.target; if (q.closest?.('.zwaar, .zstop')) return e.preventDefault();   // de knoppen pakken de aandacht niet van het veld af: je kunt meteen verder typen
  if (q.id !== 'q' || !isNative() || kopOpen()) return;
  zetBezig(true); if (kopOpen()) { e.preventDefault(); zetRand(true); zetKop(); naVierBeeldjes(() => q.focus()) }   // valt er niets te kiezen, dan schuift er ook niets
});
document.addEventListener('focusin', e => {
  const veld = e.target.id === 'q'; if (!inKop(e.target) || (!veld && !kopOpen())) return;
  zetBezig(true); zetRand(veld); zetTekst(kop()); naVierBeeldjes(zetKop);
});
// Tik je op het kruisje, dan sta je meteen weer in het veld. En ga je naar een ander venster van je computer, dan ben je hier nog niet weg. Dus na het wachten nog eens kijken.
document.addEventListener('focusout', e => { if (inKop(e.target)) { zetRand(false); naVierBeeldjes(() => { if (!inKop(document.activeElement)) { zetBezig(false); zetKop() } }) } });
