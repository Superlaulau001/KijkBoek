// figuur.mjs: dezelfde mensen als in mensen.mjs, maar dan van top tot teen en aan het werk. Hoofd rond (0,0), voeten op y=264.
import { mens, M } from './mensen.mjs'; import * as P from './spullen.mjs'; import { STUK } from './films.mjs'; const { arm } = P;
const BROEK = { yara: ['#1B2350', '#12183A'], kofi: ['#4B3A8C', '#372A6B'], bo: ['#F0C45A', '#CC9A34'], selma: ['#53308A', '#40246D', 'rok'], noud: ['#3A5BC7', '#2B479F'], idris: ['#C9A26B', '#A57F4C'], nel: ['#2A3468', '#1B2350'], opa: ['#1B2456', '#111A45'], wies: ['#8D93B8', '#6A7099'], teun: ['#F2E3C2', '#D0BD95'], fleur: ['#3E63E8', '#2C4AC0'], pleun: ['#1B2350', '#12183A'],
  mina: ['#D9A02C', '#B9841C'], harm: ['#2F5FA8', '#234A86'], ravi: ['#5B2A2A', '#43201F'], sem: ['#1B1233', '#0E0920'], loes: ['#6E2C3C', '#54202D', 'rok'], ayla: ['#1B1233', '#0E0920'], tycho: ['#2F6FB3', '#235689'], cem: ['#FF7BA3', '#D85A82'] };
const SCHOEN = { yara: '#FFFFFF', kofi: '#FFFFFF', bo: '#E4483A', noud: '#5B3A24', idris: '#FFFFFF', nel: '#FFFFFF', opa: '#8A4A34', wies: '#E4483A', teun: '#8A4A34', fleur: '#FFFFFF', pleun: '#FFFFFF', mina: '#1B1233', harm: '#1F5A38', ravi: '#F2E3C2', sem: '#FFFFFF', selma: '#F2E3C2', loes: '#1B1233', ayla: '#FF5C8A', tycho: '#FFFFFF', cem: '#FFFFFF' };
const been = (k, L = 112) => { const [a, b, rok] = BROEK[k] || ['#1B2350', '#12183A'], s = SCHOEN[k] || '#FFFFFF', y = 150 + L; const schoen = `<path d="M-32 ${y + 2}q0-13 14-13h11q4 0 4 5v8z" fill="${s}"/><path d="M32 ${y + 2}q0-13-14-13H7q-4 0-4 5v8z" fill="${s}"/><path d="M-33 ${y}h30v4h-30zM3 ${y}h30v4H3z" fill="#00000040"/>`;
  return rok ? `<path d="M-15 ${y - 24}v22M15 ${y - 24}v22" stroke="${M[k].huid === 'licht' ? '#F3C3A0' : a}" stroke-width="14"/>${schoen}<path d="M-37 142h74l10 ${L - 16}q-47 12-94 0z" fill="${a}"/><path d="M12 142h25l10 ${L - 16}q-14 4-28 6 8-60-7-${L - 10}z" fill="${b}"/>`
    : `<path d="M-37 142h36v${L - 2}h-27z" fill="${a}"/><path d="M37 142H1v${L - 2}h27z" fill="${b}"/>${schoen}` };
const SCH = 'M-39 70q1-14 21-20l8-4q10 10 20 0l8 4q20 6 21 20l1 86h-80z', DON = 'M14 47l4 3q20 6 21 20l1 86H12q10-62 2-109z';
const romp = p => { const basis = k => `<path d="${SCH}" fill="${k}"/>`, donker = k => `<path d="${DON}" fill="${k}"/>`; switch (p.trui) {
  case 'jas': return `<path d="M-20 48h40v108h-40z" fill="${p.tx}"/><path d="M-40 156l1-86q1-14 21-20l5-3 9 34-3 75z" fill="${p.tk}"/><path d="M40 156l-1-86q-1-14-21-20l-5-3-9 34 3 75z" fill="${p.td}"/>`;
  case 'streep': return basis(p.tk) + [70, 94, 118, 142].map(y => `<path d="M-39 ${y}q39 10 78 0v10q-39 10-78 0z" fill="${p.tx}"/>`).join('') + `<path d="${DON}" fill="#00000026"/>`;
  case 'tuin': return basis(p.tx) + donker('#00000020') + `<path d="M-26 86h52v70h-52z" fill="${p.tk}"/><path d="M8 86h18v70H8z" fill="${p.td}"/><path d="M-27 88l-1-39 9-3 5 42zM27 88l1-39-9-3-5 42z" fill="${p.tk}"/><circle cx="-21" cy="90" r="3.500" fill="#FFD9A0"/><circle cx="21" cy="90" r="3.500" fill="#FFD9A0"/><path d="M-40 128h80v28h-80z" fill="${p.tk}"/><path d="M8 128h32v28H8z" fill="${p.td}"/>`;
  case 'col': return basis(p.tk) + donker(p.td) + `<path d="M-15 38q15 8 30 0v14q-15 8-30 0z" fill="${p.tk}"/><path d="M-15 44q15 8 30 0" stroke="${p.td}" stroke-width="2.500" fill="none"/>`;
  case 'regen': return `<path d="M-36 56q-2-20 14-22 22 18 44 0 16 2 14 22-36 20-72 0z" fill="${p.td}"/>` + basis(p.tk) + donker(p.td) + '<path d="M0 62v94" stroke="#00000030" stroke-width="3"/><circle cx="-7" cy="82" r="3" fill="#FFFFFF"/><circle cx="-7" cy="110" r="3" fill="#FFFFFF"/>';
  default: return basis(p.tk) + donker(p.td) } };
const L = (k, ...p) => arm(k, p, { w: 19, r: 10, recht: 1 }), R = (k, ...p) => arm(k, p, { w: 19, r: 10, recht: 1, kl: M[k].td, rand: '#00000030' });
const heup = k => arm(k, [[-34, 70], [-60, 104], [-38, 130]], { w: 19, r: 10, recht: 1 }), neer = k => arm(k, [[33, 70], [46, 104], [43, 138]], { w: 19, r: 10, recht: 1, kl: M[k].td, rand: '#00000030' }), neerL = k => arm(k, [[-33, 70], [-46, 104], [-43, 138]], { w: 19, r: 10, recht: 1 });
const g = (x, y, i, s = 1, h = 0) => `<g transform="translate(${x} ${y}) rotate(${h}) scale(${s})">${i}</g>`;
const statief = (x, y0 = 92) => `<g stroke="#0E1440" stroke-width="7" stroke-linecap="round"><path d="M${x} ${y0}L${x - 36} 264M${x} ${y0}L${x + 36} 264M${x} ${y0}V264"/></g><path d="M${x - 9} ${y0 - 12}h18v16h-18z" fill="#2F3A7A"/>`;
const krat = '<path d="M-54 150h108v68H-54z" fill="#A5743F"/><path d="M12 150h42v68H12z" fill="#845A2C"/><path d="M-54 170h108M-54 194h108" stroke="#6B4720" stroke-width="3"/>';
/** Houdingen: [achter de figuur, voor de figuur]. o.r = -1 spiegelt het gereedschap naar rechts. */
export const HOUDING = {
  staat: k => ['', heup(k) + neer(k)],
  handen: k => ['', neerL(k) + neer(k)],
  regie: k => ['', R(k, [33, 70], [66, 66], [88, 38]) + g(-28, 112, P.script, .78, -8) + L(k, [-34, 70], [-54, 108], [-32, 126])],
  camera: k => [statief(-78), g(-80, 56, P.cameraOpzij, 1.15) + L(k, [-34, 70], [-50, 100], [-46, 66]) + neer(k)],
  cameraR: k => [statief(78), g(80, 56, `<g transform="scale(-1 1)">${P.cameraOpzij}</g>`, 1.15) + neerL(k) + R(k, [34, 70], [50, 100], [46, 66])],
  schouder: k => ['', g(-2, 112, P.camera, .9) + L(k, [-34, 70], [-54, 112], [-38, 126]) + R(k, [34, 70], [54, 112], [34, 126])],
  hengel: k => [P.hengel(116, -58, -150, -104, { m: .92 }), L(k, [-34, 70], [-54, 10], [-38, -80]) + R(k, [34, 70], [56, 12], [42, -68])],
  hengelR: k => [P.hengel(-116, -58, 150, -104, { m: .92 }), L(k, [-34, 70], [-56, 12], [-42, -68]) + R(k, [34, 70], [54, 10], [38, -80])],
  licht: k => [`${statief(82, 200)}<path d="M82 200V-40" stroke="#0E1440" stroke-width="7"/>${g(88, -60, P.lampkop(true), 1.05, -24)}`, heup(k) + R(k, [34, 70], [62, 72], [80, 44])],
  lichtR: k => [`${statief(-82, 200)}<path d="M-82 200V-40" stroke="#0E1440" stroke-width="7"/>${g(-88, -60, `<g transform="scale(-1 1)">${P.lampkop(true)}</g>`, 1.05, 24)}`, L(k, [-34, 70], [-62, 72], [-80, 44]) + neer(k)],
  blad: (k, o) => ['', g(0, 106, o.ding || P.kroketblad, o.dm || .82) + L(k, [-34, 70], [-56, 104], [-40, 118]) + R(k, [34, 70], [56, 104], [40, 118])],
  toont: (k, o) => ['', neerL(k) + arm(k, [[34, 70], [62, 112], [58, 104]], { w: 19, recht: 1, kaal: 1, kl: M[k].td, rand: '#00000030' }) + g(58, o.dy ?? 78, o.ding, o.dm || .9, o.dh ?? 6) + P.hand(k, 58, 100, 10, -80)],
  telefoon: k => ['', P.telefoon + L(k, [-34, 70], [-64, 50], [-48, 14]) + neer(k)],
  zwaait: k => ['', neerL(k) + R(k, [34, 70], [66, 40], [72, -8])],
  juicht: k => ['', L(k, [-34, 70], [-66, 34], [-60, -40]) + R(k, [34, 70], [66, 34], [60, -40])],
};
/** Figuur van top tot teen. o.houding, o.zit (op een krat), o.kleren (afwijkende kleren), o.op (iets op het hoofd). */
export const heel = (k, o = {}) => { const p = { ...M[k], ...o.kleren }, [achter, voor] = HOUDING[o.houding || 'staat'](k, o), l = o.zit ? 66 : 112, y = 112 - l;
  return `<g transform="translate(0 ${y})">${achter}${o.zit ? krat : ''}${mens({ ...p, op: o.op, romp: been(k, l) + romp(p) })}${voor}${o.extra || ''}</g>` };
/** De koe en de teckel staan zelf. */
export const koeHeel = `<g><path d="M-44 150v112h22v-96zM44 150v112H22v-96z" fill="#F4F0E8"/><path d="M-44 246h22v16h-22zM22 246h22v16H22z" fill="#1B1233"/><path d="M-62 60q0-28 62-28t62 28l4 92q-20 28-66 28t-66-28z" fill="#F4F0E8"/><path d="M-62 60q0-12 16-20 20 20 14 52-10 30-34 38zM30 92q20-10 34 6l2 54q-14 18-36 24-12-40 0-84z" fill="#1B1233"/>${P.koekop.replace(/<path d="M-70 150q-8-90[^>]*>/, '').replace(/<path d="M-70 150q-5-60[^>]*>/, '')}</g>`;
export const teckelHeel = `<g transform="translate(0 264) scale(2.300)">${STUK.tekkel}</g>`;
