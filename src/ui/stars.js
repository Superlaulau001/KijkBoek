// Sterren en cijferlabels. Cijfers zijn 10–100 en worden getoond als 0,5–5,0 sterren.
import { STAR_P, starI } from './icon.js';
import { fmtR } from '../core/format.js';
import { colorOf } from '../core/rating-color.js';

/** Vijf sterren, gedeeltelijk gevuld volgens v (0–100). */
export function starsHtml(v) {
  let h = '';
  for (let i = 0; i < 5; i++) {
    const f = Math.max(0, Math.min(1, v / 20 - i));
    h += `<span class="st"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR_P}"/></svg><span class="sf" style="width:${(f * 100).toFixed(1)}%"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR_P}"/></svg></span></span>`;
  }
  return h;
}

/** Cijfer rechts in een rij (ster + 3,5), in de kleur van het cijfer. Leeg zonder cijfer. */
export const scoreBadge = r => (r ? `<span class="sc" style="--sc:${colorOf(r)}">${starI}${fmtR(r)}</span>` : '');

/** Cijfer als labeltje op een poster. */
export const posterBadge = r => (r ? `<span class="pb" style="--sc:${colorOf(r)}">${starI}${fmtR(r)}</span>` : '');
