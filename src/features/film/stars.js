// De sterren op het filmscherm: tikken of vegen = halve sterren, de balk eronder = per 0,1 ster,
// pijltjestoetsen = halve ster. Tijdens het beoordelen schuift het venster niet mee.
import { $ } from '../../core/dom.js';
import { fmtR } from '../../core/format.js';
import { colorOf } from '../../core/rating-color.js';
import { cur, clampRating } from './logic.js';
import { feedback } from '../../core/feedback/index.js';

export function paintStars(v) {
  const box = $('#stars'); if (!box) return;
  box.style.setProperty('--sc', colorOf(v));
  box.querySelectorAll('.sf').forEach((el, i) => { el.style.width = (Math.max(0, Math.min(1, v / 20 - i)) * 100).toFixed(1) + '%' });
  const sv = $('#sval'); if (sv) sv.textContent = fmtR(v);
  const row = $('#srow'); if (row) row.setAttribute('aria-valuenow', (v / 20).toFixed(1));
}

let naCijfer = () => {};
/** Wordt aangeroepen als de gebruiker het cijfer echt verandert (actions.js bewaart dan automatisch). */
export const bijCijfer = fn => { naCijfer = fn; };
let naZetten = () => {};
/** Seintje bij elk cijfer dat gezet wordt, ook tijdens vegen (niet bij het oprollen bij openen): het maatje naast de sterren. */
export const bijZetten = fn => { naZetten = fn; };

/** Cijfer zetten (from = 'rng' als het van de balk komt, dan de balk niet terugzetten). */
export function setRt(v, from) {
  const c = cur(); if (!c) return;
  const oud = c.rt; c.rt = clampRating(v);
  if (from && c.rt !== oud) { feedback('ster-tik'); naCijfer() }   // alleen als de waarde echt verandert, niet bij elke beweging
  const r = $('#rng'); if (r && from !== 'rng') r.value = c.rt;
  paintStars(c.rt); naZetten(c.rt);
}

/** Sterren laten 'oplopen' bij het openen van een film met cijfer. */
export function rollStars(from, to) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const t0 = performance.now(), D = 460;
  const step = t => { if (!$('#stars')) return; const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3); paintStars(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); else { const c = cur(); paintStars(c ? c.rt : to) } };
  paintStars(from); requestAnimationFrame(step);
}

let starDrag = false;
function starFromX(e) {
  const row = $('#srow'); if (!row) return; const r = row.getBoundingClientRect();
  const f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); setRt(Math.max(10, Math.ceil(f * 10) * 10), 'stars');
}

export function initStars() {
  document.addEventListener('pointerdown', e => { if (!cur() || !e.target.closest('#srow')) return; e.preventDefault(); starDrag = true; starFromX(e) });
  document.addEventListener('pointermove', e => { if (starDrag) starFromX(e) });
  ['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => { starDrag = false }));
  /* tijdens het beoordelen staat het venster vast: vegen over sterren of balk schuift niets mee */
  document.addEventListener('touchmove', e => { if (starDrag || (e.target.closest && e.target.closest('#srow,.starbox') && !e.target.closest('.range'))) e.preventDefault() }, { passive: false });
  document.addEventListener('keydown', e => {
    const c = cur(); if (!c || e.target.id !== 'srow') return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); setRt(c.rt + 10, 'stars') }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); setRt(c.rt - 10, 'stars') }
  });
}
