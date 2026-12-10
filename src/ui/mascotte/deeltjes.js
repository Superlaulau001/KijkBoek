// Mascotte: deeltjes (klapstreepjes, confetti, denkbelletjes, zzz, traan) en momenten om te trillen.
// Deeltjes horen bij één poppetje (it.fx) en ruimen zichzelf op. Bij 'Verminder beweging' geen deeltjes.
import { NS, clamp, f, E, K, U, minder } from './hulp.js';

/** Seintje 'mascotte:moment' (bubbelt) op het moment dat het gebeurt: klap, landing, klapje. */
export function moment(it, naam) { it.houder.dispatchEvent(new CustomEvent('mascotte:moment', { bubbles: true, detail: { naam, actie: it.actNaam } })) }

function nieuw(tag, attrs, ouder) { const e = document.createElementNS(NS, tag); for (const a in attrs) e.setAttribute(a, attrs[a]); ouder.appendChild(e); return e }

export function klapLijnen(it, schaal = 1) {
  if (minder()) return;
  [-40, -10, 20].forEach(ang => {
    const e = nieuw('path', { d: `M0 0 H${f(12 * schaal)}`, style: `stroke:${K('accent')}`, 'stroke-width': it.klein ? 5 : 3.6, 'stroke-linecap': 'round' }, it.n.fx);
    it.fx.push({ type: 'lijn', el: e, x: it.F.klapPunt[0], y: it.F.klapPunt[1], ang, age: 0, life: .34 });
  });
}
export function confetti(it) {
  if (minder()) return;
  for (let i = 0; i < (it.klein ? 14 : 28); i++) {
    const c = `fill:${K('confetti-' + (i % 5 + 1))}`, s = (it.klein ? 6 : 3.5) + Math.random() * 4;
    const e = Math.random() < .3 ? nieuw('circle', { r: f(s * .55), style: c }, it.n.fx) : nieuw('rect', { x: f(-s / 2), y: f(-s * .32), width: f(s), height: f(s * .64), rx: 1, style: c }, it.n.fx);
    it.fx.push({ type: 'val', el: e, x: 120 + Math.random() * 50 - 25, y: it.F.top, vx: Math.random() * 230 - 115, vy: -120 - Math.random() * 140, g: 400, r: Math.random() * 360, vr: Math.random() * 720 - 360, age: 0, life: 1.4 + Math.random() * .6 });
  }
}
/* denkbelletjes en zzz staan naast het rechteroog, ook als een figuur zijn ogen ergens anders heeft */
const naastOgen = it => [it.F.ogen[1][0] - 142, it.F.ogen[1][1] - 69];
export function bel(it, nr) {
  if (minder()) return;
  const g = nieuw('g', {}, it.n.fx), r = [4, 6, 8.5][nr];
  nieuw('circle', { r, style: `fill:${K('strepen-licht')};stroke:${K('lijn')}`, 'stroke-width': 2.2 }, g);
  const [dx, dy] = naastOgen(it); it.fx.push({ type: 'bel', el: g, x: [178, 192, 208][nr] + dx, y: [54, 42, 31][nr] + dy, age: 0, life: 1.9 - nr * .36 });
}
export function zzz(it) {
  if (minder()) return;
  const g = nieuw('g', {}, it.n.fx), d = 'M-6 -6 H6 L-6 6 H6', lijn = { d, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
  nieuw('path', { ...lijn, style: `fill:none;stroke:${K('lijn')}`, 'stroke-width': 6.5 }, g);
  nieuw('path', { ...lijn, style: `fill:none;stroke:${K('strepen-licht')}`, 'stroke-width': 3 }, g);
  const [dx, dy] = naastOgen(it); it.fx.push({ type: 'zzz', el: g, x: 174 + dx, y: 62 + dy, age: 0, life: 2.6 });
}
export function traan(it) {
  if (minder()) return;
  const g = nieuw('path', { d: 'M0 -6 C3.4 -1.5 4.6 1.8 4.6 3.2 A4.6 4.6 0 0 1 -4.6 3.2 C-4.6 1.8 -3.4 -1.5 0 -6 Z', style: `fill:${U('traan')};stroke:${K('lijn')}`, 'stroke-width': 1.6 }, it.n.fx);
  it.fx.push({ type: 'traan', el: g, x: it.F.ogen[0][0] - 12, y: it.F.ogen[0][1] + 13 + 2, age: 0, life: 1.6 });
}
/** Alle deeltjes van één poppetje een stapje verder. */
export function fxTick(it, dt) {
  for (let i = it.fx.length - 1; i >= 0; i--) {
    const q = it.fx[i]; q.age += dt; const k = q.age / q.life;
    if (k >= 1) { q.el.remove(); it.fx.splice(i, 1); continue }
    let tr, op = 1;
    if (q.type === 'lijn') { tr = `translate(${q.x} ${q.y}) rotate(${q.ang}) translate(${f(7 + 22 * E.out(k))} 0) scale(${f(1 - .6 * k)} 1)`; op = 1 - k }
    else if (q.type === 'val') { q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.vr * dt; tr = `translate(${f(q.x)} ${f(q.y)}) rotate(${f(q.r)})`; op = k > .7 ? (1 - k) / .3 : 1 }
    else if (q.type === 'bel') { const s = E.back(clamp(k / .25, 0, 1)); tr = `translate(${q.x} ${f(q.y - 3 * k)}) scale(${f(s)})`; op = k > .75 ? (1 - k) / .25 : 1 }
    else if (q.type === 'zzz') { const s = .5 + .7 * E.out(k); tr = `translate(${f(q.x + 22 * k + Math.sin(k * 7) * 4)} ${f(q.y - 30 * k)}) rotate(${f(-12 + 10 * k)}) scale(${f(s)})`; op = k < .15 ? k / .15 : k > .7 ? (1 - k) / .3 : 1 }
    else if (q.type === 'traan') { const val = k < .25 ? 0 : E.in((k - .25) / .75); const s = k < .25 ? E.back(k / .25) : 1; tr = `translate(${f(q.x - 3 * val)} ${f(q.y + 4 * k + 70 * val)}) scale(${f(s)})`; op = k > .8 ? (1 - k) / .2 : 1 }
    q.el.setAttribute('transform', tr); q.el.setAttribute('opacity', f(op));
  }
}
