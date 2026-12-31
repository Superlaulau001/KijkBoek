// Zet je een film met de plus op je kijklijst, dan vliegt zijn affiche naar Profiel: daar staat je kijklijst. Alleen beeld, de film staat er dan al op.
import { $ } from '../../core/dom.js';
import { META } from '../../core/tmdb/meta.js';
import { docOf } from '../../core/films.js';
import { laadAlvast } from '../../ui/poster.js';
import { an, mag, niets } from '../../ui/beweeg/basis.js';
import { inBeeld, vlieg } from '../../ui/beweeg/boog.js';
import { DUUR } from '../../ui/beweeg/stappen.js';
import { bigPoster } from './parts.js';

const GEDULD = 250;            // zo lang (ms) wacht hij hooguit op het affiche; is het er dan niet, dan vliegt er een stuk van de foto die je al zag
const MAAT = { b: 104, h: 156 };   // zo groot stijgt hij op vanaf een brede foto

let alvast = { id: 0, er: null };
/** Het affiche ophalen, één keer per film. Je kijklijst heeft het zo toch nodig. */
const haal = id => { if (alvast.id !== id) { const p = META.get(id)?.p; alvast = { id, er: p ? laadAlvast(p, 'w185') : null } } return alvast.er };
document.addEventListener('pointerdown', e => { const id = +e.target.closest?.('[data-wadd]')?.dataset.wadd; if (id && mag() && !docOf(id)?.watch) haal(id) }, { capture: true, passive: true });

/** Het teken van Profiel in het menu, of null als er iets voor ligt. */
function doel() {
  const teken = $('#tabs [data-tab="profiel"] svg'), r = teken && inBeeld(teken);
  return r && document.elementFromPoint(r.x + r.b / 2, r.y + r.h / 2)?.closest('#tabs') ? { teken, r } : null;
}
/** Het beeld van deze film dat het dichtst bij de knop staat. */
function beeldBij(knop, id) { for (let p = knop.parentElement; p; p = p.parentElement) { const b = p.querySelector(`[data-open="${id}"]`); if (b) return b } return null }
/** Een affiche stijgt op vanaf zijn eigen plek, en vanaf een brede foto komt hij eerst tevoorschijn. */
function opstijgen(r) {
  if (r.h > r.b) return { van: r, pop: false };
  const y = Math.min(Math.max(r.y + (r.h - MAAT.h) / 2, 70), innerHeight - 2 * MAAT.h);
  return { van: { x: r.x + (r.b - MAAT.b) / 2 - 40, y, ...MAAT }, pop: true };
}
/** Aangekomen: het teken veert op en licht even op. */
function landt() {
  const { teken } = doel() || {}; if (!teken) return;
  an(teken, [{ transform: 'scale(1)' }, { transform: 'scale(1.26)', offset: .35 }, { transform: 'scale(1)' }], 340, { vaart: 'ease-out' });
  const rust = getComputedStyle(teken).color, licht = getComputedStyle(document.documentElement).getPropertyValue('--kleur-accent').trim();
  an(teken, [{ color: licht }, { color: licht, offset: .5 }, { color: rust }], 700, { vaart: 'linear' });
}

/** Vlak voor je de film op je kijklijst zet: waar staat zijn beeld? → vertrek(): nu mag hij gaan. */
export function onthoudVlucht(knop, id) {
  const beeld = mag() && doel() && beeldBij(knop, id); if (!beeld) return niets;
  const { van, pop } = opstijgen(inBeeld(beeld)), foto = beeld.querySelector('img.ok')?.cloneNode();
  return async () => {
    const er = await Promise.race([haal(id), new Promise(r => setTimeout(r, GEDULD, null))]), naar = mag() && doel(); if (!naar || !(er || foto)) return;
    const vak = document.createElement('div'); vak.className = 'bw-affiche'; vak.insertAdjacentHTML('beforeend', er ? bigPoster(id, '') : '<span class="po"></span>'); if (!er) vak.firstElementChild.append(foto);
    await vlieg(vak, van, naar.r, { duur: DUUR.vlucht, eind: 14 / van.b, pop, weg: true }); landt();
  };
}
