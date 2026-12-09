// Posterkleur: de hoofdkleur van de poster kleurt het filmscherm (rustig gemaakt, gemengd met --tint-basis).
// De kleur wordt één keer berekend en bewaard in de TMDB-cache (m.c).
import { $, cssVar } from '../../core/dom.js';
import { IMG } from '../../core/tmdb/images.js';
import { META, saveMeta } from '../../core/tmdb/meta.js';
import { cur } from './logic.js';

const hexOf = (r, g, b) => '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
function mixHex(a, b, t) { const A = a.match(/\w\w/g).map(h => parseInt(h, 16)), B = b.match(/\w\w/g).map(h => parseInt(h, 16)); return hexOf(...A.map((v, i) => v * t + B[i] * (1 - t))) }

/** Een kleur rustig maken: verzadiging en helderheid begrenzen. */
function calmColor(r, g, b) {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0, l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6 }
  s = Math.min(s, .6); l = Math.min(Math.max(l, .3), .44);
  const q = l < .5 ? l * (1 + s) : l + s - l * s, pp = 2 * l - q, f = t => { t = (t + 1) % 1; return t < 1 / 6 ? pp + (q - pp) * 6 * t : t < .5 ? q : t < 2 / 3 ? pp + (q - pp) * (2 / 3 - t) * 6 : pp };
  return hexOf(f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255);
}

function tintFor(id, cb) {
  const m = META.get(id); if (!m || !m.p) return;
  if (typeof m.c === 'string') { if (m.c) cb(m.c); return }
  if (m.c === false) return; m.c = false;
  const img = new Image(); img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const c = document.createElement('canvas'); c.width = 24; c.height = 36; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 24, 36);
      const d = x.getImageData(0, 0, 24, 36).data; let r = 0, g = 0, b = 0, w = 0;
      for (let i = 0; i < d.length; i += 4) { const R = d[i], G = d[i + 1], B = d[i + 2], mx = Math.max(R, G, B), mn = Math.min(R, G, B), sat = mx ? (mx - mn) / mx : 0, wt = .08 + sat * sat * (mx / 255); r += R * wt; g += G * wt; b += B * wt; w += wt }
      m.c = calmColor(r / w, g / w, b / w); saveMeta([m]); cb(m.c)
    } catch (e) { m.c = false }
  };
  img.onerror = () => { m.c = false };
  img.src = IMG + 'w92' + m.p + '?kleur=1';
}

/** Kleur het open filmscherm met de posterkleur van film id (zodra die bekend is). */
export function applyTint(id) {
  tintFor(id, hex => {
    const c = cur();
    if (c && c.f.id === id) { const p = $('#panel'); if (p.classList.contains('tinted')) p.style.setProperty('--tintsoft', mixHex(hex, cssVar('--tint-basis'), .34)) }
  });
}
