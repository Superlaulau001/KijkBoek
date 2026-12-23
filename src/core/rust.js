// Twee soorten 'straks':
// - opRustigMoment: werk dat niet nodig is voor het eerste scherm. Zo reageert de app bij het openen meteen op tikken.
// - zodraVrij: iets dat je zou onderbreken, zoals de app opnieuw laden. Dat wacht tot je even niets aan het doen bent.
import { $ } from './dom.js';
import { lagen } from './router.js';

/**
 * fn uitvoeren als de app even rustig is, maar uiterlijk na `wacht` + 2 s. Werkt ook waar requestIdleCallback ontbreekt (Safari).
 * wacht = minimaal aantal ms na nu (standaard 1500: na het eerste scherm en het openingsscherm).
 */
export function opRustigMoment(fn, wacht = 1500) {
  const doe = () => { try { const r = fn(); if (r && r.catch) r.catch(e => console.warn('Werk op rustig moment mislukt:', e)) } catch (e) { console.warn('Werk op rustig moment mislukt:', e) } };
  setTimeout(() => {
    const ric = globalThis.requestIdleCallback;
    if (typeof ric === 'function') ric(doe, { timeout: 2000 });
    else setTimeout(doe, 0);
  }, wacht);
}

/** Zo lang (ms) na je laatste letter en je laatste tik ben je even niets aan het doen. Wat je net typte of aantikte, staat dan ook op het toestel. */
export const VRIJ = { letter: 10e3, tik: 3e3 };
let letter = -Infinity, tik = -Infinity;
for (const soort of ['input', 'pointerdown', 'wheel', 'keydown']) {
  globalThis.document?.addEventListener?.(soort, () => { if (soort === 'input') letter = Date.now(); else tik = Date.now() }, { capture: true, passive: true });
}

const werk = [];
/** fn() → true zolang er iets loopt dat niet halverwege mag stoppen, zoals een import. */
export const bezigMet = fn => { werk.push(fn) };
let komtTerug = () => false;
/** fn() → komen de open vensters na het laden vanzelf terug? Dat kan alleen op de website (core/adres.js). */
export const opKomtTerug = fn => { komtTerug = fn };
const ingevuld = () => [...document.querySelectorAll('#panel input,#panel textarea')].some(e => e.value !== e.defaultValue);
/** Een venster dat na het laden weg zou zijn, of waar je iets in hebt ingevuld. Een film of een maker komt gewoon terug: die mag open blijven staan. */
const vensterOpen = () => (!$('#sheet').hidden && (!komtTerug() || ingevuld())) || [...lagen().values()].some(l => l.open());
/** Er staat nog iets in het vak waar je in typt: ook als je even nadenkt, of je code in je mail opzoekt. Een zoekwoord komt na het laden terug. */
const halfGetypt = () => { const a = document.activeElement; return !!a?.value && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.type !== 'search' };

/**
 * fn() zodra je niets aan het doen bent: niet aan het typen, geen venster open dat je kwijt zou zijn, en er loopt niets. Is dat nu al zo, dan meteen.
 * haast = voor een noodgeval: wachten tot je niet meer typt is genoeg. (Het scherm waar je was, komt na het laden terug: core/adres.js.)
 */
export function zodraVrij(fn, { haast = false } = {}) {
  const vrij = () => Date.now() - letter >= VRIJ.letter && Date.now() - tik >= VRIJ.tik && (haast || !(vensterOpen() || halfGetypt() || werk.some(f => f())));
  if (vrij()) return fn();
  const klok = setInterval(() => { if (vrij()) { clearInterval(klok); fn() } }, 1000);
}
