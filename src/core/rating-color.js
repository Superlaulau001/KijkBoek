// Kleur per cijfer (10–100). De kleuren staan in src/styles/tokens.css (--cijfer-1 … --cijfer-100, --cijfer-geen);
// hier wordt ertussen gemengd. Geeft een echte kleurwaarde ('rgb(…)'), want het deelkaartje tekent op een canvas.
import { cssVar } from './dom.js';

/** De cijfers waarvoor tokens.css een kleur heeft (rood → oranje → geel → groen → blauw). */
export const PUNTEN = [1, 40, 50, 60, 65, 70, 75, 80, 85, 90, 95, 100];

/** 'rgb(217,74,69)' → [217, 74, 69]; null als het geen rgb-kleur is. */
export const leesRgb = s => { const n = String(s || '').match(/\d+(\.\d+)?/g); return n && n.length >= 3 ? n.slice(0, 3).map(Number) : null };

/** Kleur bij cijfer t, gemengd tussen de punten. stops = [[cijfer, [r, g, b]], …]; geen = kleur zonder cijfer. */
export function mengKleur(t, stops, geen) {
  if (!t) return geen;
  for (let i = 1; i < stops.length; i++) {
    const [a, ca] = stops[i - 1], [b, cb] = stops[i];
    if (t <= b) { const f = (t - a) / (b - a); return 'rgb(' + ca.map((c, j) => Math.round(c + (cb[j] - c) * f)).join(',') + ')' }
  }
  return 'rgb(' + stops[stops.length - 1][1].join(',') + ')';
}

// één keer uit tokens.css lezen (pas bij het eerste gebruik, dan is de opmaak geladen)
let STOPS = null, GEEN = '';
function lees() {
  if (STOPS) return;
  const s = PUNTEN.map(p => [p, leesRgb(cssVar('--cijfer-' + p))]);
  if (s.every(([, c]) => c)) { STOPS = s; GEEN = cssVar('--cijfer-geen') }
}

export function colorOf(t) {
  lees();
  return STOPS ? mengKleur(t, STOPS, GEEN) : cssVar('--cijfer-geen');
}
