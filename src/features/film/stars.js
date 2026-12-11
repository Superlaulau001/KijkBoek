// De sterren op het filmscherm: tikken of vegen = halve sterren, de balk eronder = per 0,1 ster,
// pijltjestoetsen = halve ster. Het cijfer telt pas als je loslaat (niet als je vinger even stilstaat). Veeg je vooral
// omhoog of omlaag (sheet dichtvegen, scrollen), dan is het geen beoordeling en blijft het oude cijfer staan.
import { $ } from '../../core/dom.js';
import { fmtR } from '../../core/format.js';
import { colorOf } from '../../core/rating-color.js';
import { cur, clampRating } from './logic.js';
import { feedback } from '../../core/feedback/index.js';
import { VEEG_DREMPEL } from '../../core/sheets.js';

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
  if (g && g.richting === 'v' && from) { c.rt = oud; const r = $('#rng'); if (r) r.value = oud; return }   // geen beoordeling
  // trillen alleen als de waarde echt verandert; bewaren pas bij loslaten (tijdens een aanraking: klaar() doet dat)
  if (from && c.rt !== oud) { feedback('ster-tik'); if (!g) naCijfer() }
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

let g = null;   // de aanraking: {bron: 'stars' | 'rng', x0, y0, start (cijfer ervoor), richting: null | 'h' | 'v', id}

function starFromX(e) {
  const row = $('#srow'); if (!row) return; const r = row.getBoundingClientRect();
  const f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); setRt(Math.max(10, Math.ceil(f * 10) * 10), 'stars');
}
const terug = () => { const c = cur(); if (c && g && c.rt !== g.start) setRt(g.start) };   // zonder 'from': niets bewaren

let balkStart = null;   // cijfer vóór het schuiven aan de balk (voor 'change' bij loslaten)
function begin(e, bron) {
  const c = cur(); if (!c) return;
  g = { bron, x0: e.clientX, y0: e.clientY, start: c.rt, richting: null, id: e.pointerId };
  if (bron === 'rng') balkStart = c.rt;
}
function beweeg(e) {
  if (!g || e.pointerId !== g.id) return;
  if (!g.richting) {
    const dx = Math.abs(e.clientX - g.x0), dy = Math.abs(e.clientY - g.y0);
    if (Math.max(dx, dy) <= VEEG_DREMPEL) return;
    g.richting = dx >= dy ? 'h' : 'v';
    if (g.richting === 'v') { terug(); return }
  }
  if (g.richting === 'h' && g.bron === 'stars') starFromX(e);
}
function klaar(e, afgebroken) {
  if (!g || e.pointerId !== g.id) return;
  if (afgebroken && g.bron === 'rng' && g.richting !== 'v') { g = null; return }   // de balk zelf nam het over: 'change' bewaart
  const c = cur();
  if (c) {
    if (afgebroken || g.richting === 'v') terug();
    else { if (g.bron === 'stars' && !g.richting) starFromX(e); if (c.rt !== g.start) { g = null; naCijfer() } }   // tik of veeg: nu bewaren
  }
  g = null;
}

export function initStars() {
  document.addEventListener('pointerdown', e => {
    if (!cur()) return;
    if (e.target.closest('#srow')) { e.preventDefault(); begin(e, 'stars') } else if (e.target.id === 'rng') begin(e, 'rng');
  });
  document.addEventListener('pointermove', beweeg);
  document.addEventListener('pointerup', e => klaar(e, false));
  document.addEventListener('pointercancel', e => klaar(e, true));   // de browser nam het over (scrollen): geen beoordeling
  // de balk losgelaten: bewaren als het cijfer anders is dan ervoor (ook als de aanraking hierboven al bewaarde: dat wordt één keer)
  document.addEventListener('change', e => {
    if (e.target.id !== 'rng') return;
    const c = cur(); if (c && !g && balkStart !== null && c.rt !== balkStart) naCijfer();
    balkStart = null;
  });
  /* tijdens het vegen over de sterren schuift het venster niet mee */
  document.addEventListener('touchmove', e => { if (g && g.bron === 'stars' && g.richting === 'h') e.preventDefault() }, { passive: false });
  document.addEventListener('keydown', e => {
    const c = cur(); if (!c || e.target.id !== 'srow') return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); setRt(c.rt + 10, 'stars') }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); setRt(c.rt - 10, 'stars') }
  });
}
