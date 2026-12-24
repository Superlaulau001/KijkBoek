// Het schuifgordijn: waar elk stukje stof hangt terwijl het open- of dichtschuift.
// Met deze berekening zijn ook de plaatjes van het gordijn gemaakt (docs/ontwerp/bioscoopzaal/maken). Verander hem dus niet, anders past het licht niet meer.
// Eén helft: w = 0 aan de binnenrand (midden van het toneel), 1 aan de buitenrand. y van boven naar beneden.
const { PI, sin, cos, max, min, sqrt, exp, abs, pow } = Math;
const klem = (x, a = 0, b = 1) => max(a, min(b, x)), zacht = x => { x = klem(x); return x * x * (3 - 2 * x) };
const zachtMax = (a, b, k) => .5 * (a + b + sqrt((a - b) ** 2 + k * k));
/** Een plooi: ronde rug, smal dal. */
const rug = f => 2.02 * pow(cos(f / 2) ** 2 + .006, .84) - 1.03;
export class Doek {
  constructor(o) { Object.assign(this, { half: 5.05, y0: 1, y1: 6.5, plooien: 16, stapel: 1, diepte: .095, z: .3 }, o); this.eind = this.half - this.stapel + .06 }
  /** Waar de binnenrand hangt op tijd t (seconden, T = hoelang het openschuiven duurt). */
  rand(t, T) { const a = klem(t / T); return -.14 + (this.eind + .14) * (.3 * a + .7 * zacht(a)) }
  /** Punt op het doek: [x, y, z, hoe diep in de plooi 0..1, hoe samengeschoven 0..1]. */
  punt(kant, w, y, t = -1, T = 6, uit = 0) {
    const { half, y0, y1, plooien: N, stapel, diepte } = this, los = 1 - (y - y0) / (y1 - y0), slap = klem(los) ** 1.6, na = t - T, z = kant > 0 ? 2.1 : 0;
    const zwaai = na > 0 ? .12 * sin(na * 2.6) * exp(-na * .95) * slap : 0, rand = this.rand(t - .36 * slap, T) + zwaai;
    const rust = half * w - .14 * (1 - w), gevouwen = rand + w * stapel, X = zachtMax(rust, gevouwen, .1) - .014, dicht = klem((gevouwen - rust + .25) / .5);
    const A = (diepte * (.82 + .3 * sin(w * 23 + z * 3) * sin(w * 7.7 + z)) + dicht * .15) * (.7 + .42 * los) * (1 - .8 * zacht((w - .95) / .05)) * (1 - .5 * zacht((.02 - w) / .02));
    const f = 2 * PI * N * (w + .009 * sin(w * 31 + z) + .006 * sin(w * 12 + z * 2)) + z * 1.3 + .34 * los * sin(w * 9.3 + 1.7 * z) + .1 * sin(y * 1.7 + w * 40);
    const g = rug(f) * (.86 + .2 * sin(f * .37 + z * 2.3)) + .13 * sin(f * 2.03 + 1.1 + y * .45 + 1.3 * sin(w * 11)) * (.5 + .5 * los) + .07 * sin(f * .5 + y * .9);
    return [kant * (X + A * .3 * sin(f) * (1 - dicht * .5)), y + (los > .94 ? .01 * g : 0), this.z + A * g + uit, klem((g + 1.05) / 2.05), dicht];
  }
}
