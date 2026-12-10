// Mascotte: de bewegingen. STATEN (stemmingen die blijven) en ACTIES (spelen één keer).
// Getallen van het rig (zie rig.js). Tijdlijnen: [tijd, waarde, easing]; null = waar hij was, 'B' = zijn stemming.
// Nieuwe stemming: een pose (alleen wat afwijkt van REST) + een loop. Nieuwe actie: een tijdlijn per getal.
// Zet een nieuwe stemming of actie ook in de tabel in docs/mascotte.md.
import { lerp, E, minder } from './hulp.js';
import { moment, klapLijnen, confetti, bel, zzz } from './deeltjes.js';

export const REST = { y: 0, rot: 0, sx: 1, sy: 1, lid: 0, lx: 0, ly: 0, blink: 0, happy: 0, ool: 0, oolD: 0, tilt: 0, armL: 24, armR: 24, legL: 0, legR: 0 };
export const VEER = ['armL', 'armR', 'legL', 'legR'];
export const GLAD = ['lx', 'ly'];

export const STATEN = {
  rust: { pose: {}, kijkt: 1, knipper: 1,
    loop(it, t, w, b) {
      if (minder()) return;
      const a = Math.sin(t * 2 * Math.PI / 3.2 + it.fase); b.sy += .014 * a * w; b.sx -= .007 * a * w;
      if (!it.act && w > .5) { if (t > it.trek) { it.trekT = t; it.trek = t + 6 + Math.random() * 7 } const u = (t - it.trekT) / .42; if (u >= 0 && u < 1) b.lid -= 7 * Math.sin(u * Math.PI) * w }
    } },
  denken: { pose: { lx: .6, ly: -.8, ool: .04, oolD: .26, lid: -7, armR: 200, armL: 18, rot: -3 }, kijkt: 0, knipper: .6,
    loop(it, t, w, b) {
      const u = (t + it.fase) % 2.2;
      for (const s of [0, .26]) { const q = (u - s) / .2; if (q >= 0 && q < 1) b.lid += 5.5 * Math.sin(q * Math.PI) * w }
      if (minder()) return;
      const a = Math.sin(t * 2 * Math.PI / 3.6); b.sy += .008 * a * w;
      if (!it.act && w > .6 && t > it.bel) { bel(it, it.belNr); it.belNr = (it.belNr + 1) % 3; it.bel = t + (it.belNr ? .36 : 1.7) }
    } },
  slapen: { pose: { ool: 1, tilt: -1, ly: .3, lid: -2, armL: 12, armR: 12, rot: 4, y: 1 }, kijkt: 0, knipper: 0,
    loop(it, t, w, b) {
      if (minder()) return;
      const a = Math.sin(t * 2 * Math.PI / 4.2 + it.fase); b.sy += .028 * a * w; b.sx -= .012 * a * w; b.lid -= 4.5 * (a + 1) / 2 * w;
      if (!it.act && w > .6 && t > it.zzz) { zzz(it); it.zzz = t + 1.7 }
    } },
  verdrietig: { pose: { ool: .4, tilt: -6, ly: .8, lx: -.15, armL: 7, armR: 7, y: 2, sy: .965, sx: 1.02 }, kijkt: 0, knipper: .7,
    loop(it, t, w, b) {
      if (minder()) return;
      const a = Math.sin(t * 2 * Math.PI / 4.6 + it.fase); b.sy += .01 * a * w;
      const u = ((t + it.fase) % 6.5) / 1.3; if (u < 1) { const z = Math.sin(u * Math.PI); b.sy += .035 * z * (u < .5 ? 1 : -.2) * w; b.ly -= .35 * z * w; b.lid -= 3 * z * w }
    } }
};

export const ACTIES = {
  klap: { dur: 1.15, tr: {
    lid: [[0, null], [.32, -27, 'out'], [.46, -29.5], [.53, 0, 'in'], [.64, -6, 'out'], [.78, 0], [1.15, 'B']],
    sy: [[0, null], [.3, .95, 'out'], [.5, 1.02], [.54, .9, 'in'], [.7, 1.03, 'out'], [.92, 'B']],
    sx: [[0, null], [.3, 1.03, 'out'], [.5, .99], [.54, 1.08, 'in'], [.7, .98, 'out'], [.92, 'B']],
    rot: [[0, null], [.32, -3, 'out'], [.54, 2, 'in'], [.85, 'B']],
    lx: [[0, null], [.25, .5, 'out'], [.5, .55], [.62, 0, 'out'], [1.15, 'B']],
    ly: [[0, null], [.25, -.7, 'out'], [.5, -.7], [.62, 0, 'out'], [1.15, 'B']],
    ool: [[0, null], [.26, .12, 'out'], [.5, .12], [.56, 0, 'out'], [.95, 0], [1.15, 'B']],
    oolD: [[0, null], [.26, 0, 'out'], [.95, 0], [1.15, 'B']],
    tilt: [[0, null], [.26, 3, 'out'], [.5, 3], [.56, 0, 'out'], [.95, 0], [1.15, 'B']],
    happy: [[0, null], [.53, 0], [.58, .95, 'out'], [.95, .95], [1.15, 'B']],
    armL: [[0, null], [.32, 48, 'out'], [.54, 6, 'in'], [.95, 'B']],
    armR: [[0, null], [.32, 48, 'out'], [.54, 6, 'in'], [.95, 'B']]
  }, ev: [[.53, it => { klapLijnen(it); moment(it, 'klap') }]] },

  hallo: { dur: 1.75, tr: {
    y: [[0, null], [.18, -14, 'out'], [.36, 'B', 'in']],
    sy: [[0, null], [.12, 1.05, 'out'], [.36, .92, 'in'], [.5, 1.02, 'out'], [.72, 'B']],
    sx: [[0, null], [.12, .97], [.36, 1.07, 'in'], [.5, .99], [.72, 'B']],
    rot: [[0, null], [.42, -5], [.82, 4], [1.22, -3], [1.75, 'B']],
    lid: [[0, null], [.45, -16, 'out'], [.6, -4], [.75, -19], [.9, -5], [1.05, -15], [1.32, 'B']],
    happy: [[0, null], [.3, 1, 'out'], [1.4, 1], [1.75, 'B']],
    ool: [[0, null], [.3, 0, 'out'], [1.4, 0], [1.75, 'B']], oolD: [[0, null], [.3, 0, 'out'], [1.4, 0], [1.75, 'B']], tilt: [[0, null], [.3, 0, 'out'], [1.4, 0], [1.75, 'B']],
    lx: [[0, null], [.3, 0], [1.4, 0], [1.75, 'B']], ly: [[0, null], [.3, -.15], [1.4, -.15], [1.75, 'B']],
    armR: [[0, null], [.36, 152, 'back'], [.56, 122], [.76, 160], [.96, 122], [1.16, 160], [1.36, 140], [1.7, 'B']],
    armL: [[0, null], [.36, 30], [1.4, 30], [1.7, 'B']]
  }, ev: [] },

  juich: { dur: 2.05, tr: {
    y: [[0, null], [.22, 3, 'out'], [.6, -29, 'out'], [.72, -31], [1.0, 0, 'in'], [1.3, 0], [1.42, -11, 'out'], [1.56, 'B', 'in']],
    sy: [[0, null], [.22, .86, 'out'], [.32, 1.12, 'out'], [.6, 1.02], [.95, 1.07], [1.0, .86, 'in'], [1.18, 1.03, 'out'], [1.3, 1], [1.56, .94], [1.76, 'B', 'out']],
    sx: [[0, null], [.22, 1.1, 'out'], [.32, .92, 'out'], [.6, .99], [.95, .96], [1.0, 1.1, 'in'], [1.18, .98, 'out'], [1.3, 1], [1.56, 1.04], [1.76, 'B', 'out']],
    rot: [[0, null], [.32, 0], [.62, -6, 'out'], [.96, 5], [1.12, 'B']],
    lid: [[0, null], [.25, -8], [.45, -19, 'out'], [.9, -17], [1.0, 0, 'in'], [1.18, -15, 'out'], [1.28, 0, 'in'], [1.42, -15, 'out'], [1.52, 0, 'in'], [2.05, 'B']],
    happy: [[0, null], [.25, 1, 'out'], [1.82, 1], [2.05, 'B']],
    ool: [[0, null], [.25, 0, 'out'], [1.82, 0], [2.05, 'B']], oolD: [[0, null], [.25, 0, 'out'], [1.82, 0], [2.05, 'B']], tilt: [[0, null], [.25, 0, 'out'], [1.82, 0], [2.05, 'B']],
    lx: [[0, null], [.3, 0], [1.82, 0], [2.05, 'B']], ly: [[0, null], [.3, -.4], [1.0, 0], [1.82, 0], [2.05, 'B']],
    armL: [[0, null], [.22, -8, 'out'], [.42, 165, 'back'], [1.5, 156], [1.95, 'B']],
    armR: [[0, null], [.22, -8, 'out'], [.42, 165, 'back'], [1.5, 156], [1.95, 'B']],
    legL: [[0, null], [.32, 0], [.5, -28, 'out'], [.9, -22], [1.0, 'B', 'in']],
    legR: [[0, null], [.32, 0], [.5, 28, 'out'], [.9, 22], [1.0, 'B', 'in']]
  }, ev: [[.42, it => confetti(it)], [1.0, it => moment(it, 'landing')], [1.28, it => { klapLijnen(it, .7); moment(it, 'klapje') }], [1.52, it => { klapLijnen(it, .7); moment(it, 'klapje') }]] },

  /* overgangen: spelen vanzelf bij het wisselen van stemming */
  gaap: { dur: 1.9, tr: {
    lid: [[0, null], [.75, -23, 'io'], [1.25, -23], [1.75, 'B', 'io']],
    ool: [[0, null], [.6, .75], [1.3, .85], [1.8, 'B']], oolD: [[0, null], [.6, 0], [1.8, 'B']], tilt: [[0, null], [.6, -3], [1.3, -3], [1.8, 'B']],
    happy: [[0, null], [.3, 0], [1.9, 'B']],
    sy: [[0, null], [.75, 1.06], [1.25, 1.05], [1.7, 'B']], sx: [[0, null], [.75, .97], [1.25, .97], [1.7, 'B']],
    rot: [[0, null], [.75, -3], [1.3, -3], [1.9, 'B']], ly: [[0, null], [.7, -.4], [1.3, -.4], [1.8, 'B']], lx: [[0, null], [.5, 0], [1.8, 'B']],
    armL: [[0, null], [.7, 70, 'out'], [1.25, 64], [1.8, 'B']], armR: [[0, null], [.7, 70, 'out'], [1.25, 64], [1.8, 'B']]
  }, ev: [] },
  /* na het wisselen van poppetje: een hupje en even blij */
  wissel: { dur: .75, tr: {
    y: [[0, null], [.1, 2, 'out'], [.3, -13, 'out'], [.5, 'B', 'in']],
    sy: [[0, null], [.1, .9, 'out'], [.3, 1.07, 'out'], [.5, .92, 'in'], [.7, 'B', 'out']],
    sx: [[0, null], [.1, 1.08, 'out'], [.3, .96, 'out'], [.5, 1.07, 'in'], [.7, 'B', 'out']],
    happy: [[0, null], [.12, 1, 'out'], [.58, 1], [.75, 'B']],
    armL: [[0, null], [.3, 70, 'out'], [.7, 'B']], armR: [[0, null], [.3, 70, 'out'], [.7, 'B']]
  }, ev: [] },
  wakker: { dur: 1.1, tr: {
    ool: [[0, null], [.18, 0, 'out'], [.3, .85], [.4, 0], [.55, .85], [.66, 0], [1.1, 'B']],
    oolD: [[0, null], [.2, 0], [1.1, 'B']], tilt: [[0, null], [.2, 0], [1.1, 'B']],
    sy: [[0, null], [.15, 1.05, 'out'], [.35, .97], [.55, 1.01], [.8, 'B']],
    rot: [[0, null], [.2, -4], [.38, 3], [.56, -1.5], [.8, 'B']],
    lx: [[0, null], [.2, -.5], [.45, .5], [.7, 0], [1.1, 'B']], ly: [[0, null], [.2, -.3], [.8, 0], [1.1, 'B']],
    lid: [[0, null], [.15, -8, 'out'], [.35, 'B']],
    armL: [[0, null], [.15, 40, 'out'], [.5, 'B']], armR: [[0, null], [.15, 40, 'out'], [.5, 'B']]
  }, ev: [] }
};

export function sample(keys, t, begin, basis) {
  const v = i => { const x = keys[i][1]; return x === null ? begin : x === 'B' ? basis : x };
  if (t <= keys[0][0]) return v(0);
  for (let i = 1; i < keys.length; i++) {
    if (t < keys[i][0]) { const t0 = keys[i - 1][0], t1 = keys[i][0]; return lerp(v(i - 1), v(i), (E[keys[i][2]] || E.io)((t - t0) / (t1 - t0))) }
  }
  return v(keys.length - 1);
}

