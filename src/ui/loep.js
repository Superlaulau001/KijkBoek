// Een loep die uitklapt tot een zoekveld: bij je films op Profiel, en bij je gesprekken (vlag zoekInEigen). Het veld ligt over de regel waar de loep in staat, dus de
// pagina verspringt niet. Hier staat wat het veld doet. Wat er dan in de lijst komt, bepaalt het scherm zelf: dat vraagt loepVraag().
// Zo gebruik je hem: maakLoep(naam, {…}) in actions.js, loepHtml(naam, tekst) in het scherm, en na elke keer tekenen zetLoep(naam).
import { $ } from '../core/dom.js';
import { registerAttrs } from '../core/actions.js';
import { isNative } from '../core/platform.js';
import { t } from '../core/i18n/index.js';
import { beweegVeld, laatLos, verschijnt } from './beweeg/zoekveld.js';
import { svg } from './icon.js';

const loepen = new Map();   // naam → {open, q, teken, voor}
/** lijst = waar de lijst staat (een selector). teken = er staat iets anders in het veld: teken hem opnieuw. voor = het veld gaat zo open: rol bijv. eerst een stuk omhoog, en geef terug hoe je weet of de pagina er al is. */
export const maakLoep = (naam, { lijst, teken, voor }) => loepen.set(naam, { open: false, q: '', voor, teken() { const was = $(lijst)?.firstChild; teken(); const nu = $(lijst); if (nu && nu.firstChild !== was) verschijnt(nu.firstElementChild) } });
/** Wat er in het veld staat. '' = niets, of het veld is dicht. */
export const loepVraag = naam => loepen.get(naam)?.q.trim() || '';

/** tekst = wat er in het lege veld staat, en hoe de knop heet (al ge-escaped). */
export const loepHtml = (naam, tekst) => `<div class="loep" data-loep="${naam}" role="search"><button class="loep-knop" data-loep-op="${naam}" aria-label="${tekst}">${svg('browse', 2)}</button>
  <div class="loep-veld" inert><div class="loep-schuif"><span class="loep-vlak"></span><span class="loep-teken">${svg('browse', 2)}</span><span class="loep-leeg" aria-hidden="true">${tekst}</span></div>
  <input type="search" placeholder=" " aria-label="${tekst}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search"><span class="loep-rand"></span>
  <button class="loep-kruis" data-loep-dicht="${naam}" aria-label="${t('ui.zoekenDicht')}">${svg('x', 2.2)}</button></div></div>`;

const vakVan = naam => $(`[data-loep="${naam}"]`), veldVan = vak => $('input', vak);
/** Na het tekenen: het veld staat zoals je het achterliet, ook als de pagina er een nieuw veld voor neerzette. */
export function zetLoep(naam) {
  const vak = vakVan(naam), l = loepen.get(naam); if (!vak || !l) return;
  vak.classList.toggle('open', l.open); $('.loep-veld', vak).inert = !l.open; $('.loep-knop', vak).inert = l.open;
  if (!vak.classList.contains('gaat') && veldVan(vak).value.trim() !== l.q.trim()) veldVan(vak).value = l.q;
}

/** Het toetsenbord erbij. In een browser moet dat bij de tik zelf. In de app iets later: dan is het veld al onderweg, en staat de pagina op zijn plek (er). Vraag je het eerder, dan stopt iOS halverwege
 *  met rollen, en ligt het veld onder het toetsenbord, dan schuift het de hele pagina omhoog. Gemeten in de simulator op 31 december 2026. */
function typ(l, vak, er) {
  const veld = veldVan(vak), begin = performance.now(), nu = () => { if (l.open && veld.isConnected) veld.focus({ preventScroll: true }) };
  if (!isNative()) return nu();
  const kijk = () => { const weg = performance.now() - begin; if (weg < 30 || (weg < 600 && er && !er())) requestAnimationFrame(kijk); else nu() };
  requestAnimationFrame(kijk);
}
function open(naam) {
  const vak = vakVan(naam), l = loepen.get(naam); if (!vak || !l || l.open) return;
  l.open = true; vak.classList.remove('gaat'); vak.classList.add('komt'); zetLoep(naam);
  beweegVeld(vak, true).then(() => vak.classList.remove('komt'));   // zolang hij komt, zie je het streepje van het toetsenbord nog niet: dat staat al waar het veld straks is
  typ(l, vak, l.voor?.());
}
/** Dicht en leeg. stil = zonder beweging (je gaat naar een ander onderdeel). */
export function sluitLoep(naam, { stil = false } = {}) {
  const vak = vakVan(naam), l = loepen.get(naam); if (!l?.open) return;
  const vol = !!l.q.trim(); l.open = false; l.q = ''; if (!vak) return;
  if (stil) { zetLoep(naam); return }
  vak.classList.add('gaat'); veldVan(vak).blur(); zetLoep(naam);
  beweegVeld(vak, false).then(af => { if (af === false || l.open) return; vak.classList.remove('gaat'); laatLos(vak); zetLoep(naam) });
  if (vol) requestAnimationFrame(() => requestAnimationFrame(() => l.teken()));   // eerst de beweging op weg, dan pas de hele lijst terug
}

registerAttrs({ loepOp: (b, e, naam) => open(naam), loepDicht: (b, e, naam) => sluitLoep(naam) });
let beeld = 0;
const bij = e => { const vak = e.target.closest?.('.loep'); return vak ? { vak, naam: vak.dataset.loep, l: loepen.get(vak.dataset.loep) } : {} };
document.addEventListener('input', e => { const { l } = bij(e); if (!l) return; l.q = e.target.value; cancelAnimationFrame(beeld); beeld = requestAnimationFrame(() => l.teken()) });
// Verlaat je een leeg veld, dan wordt het weer een loep. Ging je alleen naar een ander venster van je computer, dan ben je hier nog.
document.addEventListener('focusout', e => { const { l, vak, naam } = bij(e); if (l?.open && !e.target.matches('.loep-knop')) requestAnimationFrame(() => { if (!l.q.trim() && !vak.contains(document.activeElement)) sluitLoep(naam) }) });
document.addEventListener('mousedown', e => { if (e.target.closest?.('.loep-kruis')) e.preventDefault() });   // anders ben je het veld al uit voor de klik er is
document.addEventListener('keydown', e => {
  const { l, vak, naam } = bij(e); if (!l?.open || e.isComposing) return;
  if (e.key === 'Enter' && e.target.matches('input')) e.target.blur();
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); sluitLoep(naam); $('.loep-knop', vak).focus({ preventScroll: true }) }
}, true);
