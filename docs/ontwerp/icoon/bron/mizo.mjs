// Mizo, precies zoals in de app: de figuren komen uit src/ui/mascotte/, de kleuren uit tokens.css. Hier alleen een vaste houding.
import { readFileSync } from 'node:fs';
import { n } from './hulp.mjs';
const APP = new URL('../../../../src/', import.meta.url);
globalThis.matchMedia = () => ({ matches: false });
const { klapper } = await import(new URL('ui/mascotte/figuren/klapper.js', APP));
const { spoel } = await import(new URL('ui/mascotte/figuren/spoel.js', APP));
const css = readFileSync(new URL('styles/tokens.css', APP), 'utf8');
const kleur = Object.fromEntries([...css.matchAll(/--mascotte-([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map(m => [m[1], m[2]]));
const K = k => { if (!kleur[k]) throw new Error('kleur ' + k); return kleur[k] };
/** var(--mascotte-x) wordt de kleurcode, url(#mascotte-x) krijgt een eigen voorvoegsel, style wordt gewone attributen. */
const vast = (s, id) => s.replace(/var\(--mascotte-([\w-]+)\)/g, (_, k) => K(k)).replace(/#mascotte-/g, '#' + id + '-')
  .replace(/style="([^"]*)"/g, (_, st) => st.split(';').filter(Boolean).map(x => { const i = x.indexOf(':'); return `${x.slice(0, i)}="${x.slice(i + 1)}"` }).join(' '));
const stop = (o, k, op) => `<stop offset="${o}" stop-color="${K(k)}"${op == null ? '' : ` stop-opacity="${op}"`}/>`;
const lin = (id, s, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${s}</linearGradient>`;
const rad = (id, s, x) => `<radialGradient id="${id}" ${x}>${s}</radialGradient>`;
const strepen = (id, h) => `<pattern id="${id}" patternUnits="userSpaceOnUse" width="26" height="26" patternTransform="rotate(${h})"><rect width="26" height="26" fill="${K('strepen-donker')}"/><rect width="13" height="26" fill="${K('strepen-licht')}"/></pattern>`;
const defs = i => '<defs>' + lin(i + '-bord', stop(0, 'bord-1') + stop(1, 'bord-2')) + lin(i + '-glans', stop(0, 'wit', .34) + stop(.45, 'wit', 0) + stop(1, 'zwart', .32))
  + lin(i + '-contact', stop(0, 'zwart', .42) + stop(1, 'zwart', 0)) + lin(i + '-zijkant', stop(0, 'zwart', 0) + stop(1, 'zwart', .22), 1, 0) + lin(i + '-mond', stop(0, 'mond-1') + stop(1, 'mond-2'))
  + rad(i + '-oog', stop(0, 'oog-1') + stop(.65, 'oog-2') + stop(1, 'oog-3'), 'cx=".36" cy=".3" r=".85"') + rad(i + '-metaal', stop(0, 'metaal-1') + stop(1, 'metaal-2'), 'cx=".35" cy=".3" r=".9"')
  + rad(i + '-hand', stop(0, 'hand-1') + stop(1, 'hand-2'), 'cx=".38" cy=".32" r=".8"') + lin(i + '-zilver', stop(0, 'zilver-1') + stop(1, 'zilver-2')) + lin(i + '-film', stop(0, 'film-1') + stop(1, 'film-2'))
  + strepen(i + '-boven', 36) + strepen(i + '-onder', -36) + '</defs>';
const lijn = K('lijn');
function oog(i, x, y, lw, lx, ly) {
  const r = 18, k = r / 17, dx = lx * 6 * k, dy = ly * 5 * k, h = 1.35;
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${i}-oog)"/><circle cx="${n(x + dx)}" cy="${n(y + k + dy)}" r="${n(8.6 * k)}" fill="${K('pupil')}"/><circle cx="${n(x - 3 * k + dx)}" cy="${n(y - 3 * k + dy)}" r="${n(3.1 * k * h)}" fill="#FFFFFF"/><circle cx="${n(x + 3 * k + dx)}" cy="${n(y + 4 * k + dy)}" r="${n(1.4 * k * h)}" fill="#FFFFFF" opacity=".85"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${lijn}" stroke-width="${lw}"/>`;
}
/** Armpje: dezelfde boog als in rig.js. kant 0 = links, 1 = rechts. */
function arm(i, sx, sy, hoek, kant) {
  const a = hoek * Math.PI / 180, dx = (kant ? 1 : -1) * Math.sin(a), dy = Math.cos(a), hx = sx + dx * 31, hy = sy + dy * 31, px = kant ? dy : -dy, py = kant ? -dx : dx;
  const d = `M${n(sx)} ${n(sy)} Q${n(sx + dx * 15 + px * 8)} ${n(sy + dy * 15 + py * 8)} ${n(hx)} ${n(hy)}`;
  return `<path d="${d}" fill="none" stroke="${lijn}" stroke-width="13" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${K('ledemaat')}" stroke-width="8" stroke-linecap="round"/><circle cx="${n(hx)}" cy="${n(hy)}" r="9" fill="url(#${i}-hand)" stroke="${lijn}" stroke-width="3.2"/>`;
}
export function klapperTek({ id = 'kl', lid = -24, lx = 0, ly = 0, lw = 3.6, klein = true, armen = null } = {}) {
  const F = klapper, [hx, hy] = F.klep.hinge, a = lid * Math.PI / 180, x1 = hx + F.klep.L * Math.cos(a), y1 = hy + F.klep.L * Math.sin(a);
  const m = `M${hx + 3} ${hy} L${n(x1)} ${n(y1)} L${n(F.klep.eind)} ${hy} Z`;
  const lijf = vast(F.lijf(lw, klein), id).replace(/<rect [^>]*fill="url\(#[\w-]+-contact\)"\/>/, r => `<clipPath id="${id}-b"><rect x="51" y="124" width="138" height="80" rx="23"/></clipPath><g clip-path="url(#${id}-b)">${r}</g>`);
  return defs(id) + lijf
    + `<clipPath id="${id}-m"><path d="${m}"/></clipPath><path d="${m}" fill="url(#${id}-mond)" stroke="${lijn}" stroke-width="${n(lw - .3)}" stroke-linejoin="round"/><g clip-path="url(#${id}-m)"><ellipse cx="${hx + 8}" cy="${hy - 2}" rx="34" ry="22" fill="${K('keel')}" opacity=".55"/><path d="M${hx + 3} ${hy} L${n(x1)} ${n(y1)}" fill="none" stroke="#000000" stroke-opacity=".38" stroke-width="9"/><ellipse cx="${n(F.klep.tong)}" cy="${hy + 4}" rx="24" ry="9.5" fill="${K('tong')}"/></g>`
    + `<g transform="rotate(${lid} ${hx} ${hy})">${F.ogen.map(([x, y]) => oog(id, x, y, lw, lx, ly)).join('')}${vast(F.klepDeel(lw, klein), id)}</g>` + vast(F.voor(), id)
    + (armen ? arm(id, F.schouder[0], F.schouder[2], armen[0], 0) + arm(id, F.schouder[1], F.schouder[2], armen[1], 1) : '');
}
export function spoelTek({ id = 'sp', open = .75, lx = 0, ly = 0, lw = 3.6, klein = true, armen = null, spin = 0, achter = true, happy = .6 } = {}) {
  const F = spoel, [mx, my, mw, diep] = F.mond, c = Math.max(-.6, Math.min(1, .55 + .45 * happy)), hw = mw / 2 * (1 + .08 * open);
  const yL = my - 6 * c, top = my + 12 * c - 4 * open - 1, bodem = my + 12 * c + 2 * (3 + open * diep), onder = my + 3 * c + 3 + open * diep;
  const d = `M${n(mx - hw)} ${n(yL)} Q${mx} ${n(top)} ${n(mx + hw)} ${n(yL)} Q${mx} ${n(bodem)} ${n(mx - hw)} ${n(yL)} Z`;
  const lijf = vast(F.lijf(lw, klein), id).replace('<g class="draai">', `<g transform="rotate(${spin} 120 154)">`);
  return defs(id) + (achter ? vast(F.achter(lw, klein), id) : '') + lijf
    + `<clipPath id="${id}-m"><path d="${d}"/></clipPath><path d="${d}" fill="url(#${id}-mond)" stroke="${lijn}" stroke-width="${n(lw - .2)}" stroke-linejoin="round"/><g clip-path="url(#${id}-m)"><ellipse cx="${mx}" cy="${n(onder - 3)}" rx="${n(mw * .26)}" ry="7.5" fill="${K('tong')}"/></g>`
    + F.ogen.map(([x, y]) => oog(id, x, y - 5.6 * open * .3, lw, lx, ly)).join('')
    + (armen ? arm(id, F.schouder[0], F.schouder[2], armen[0], 0) + arm(id, F.schouder[1], F.schouder[2], armen[1], 1) : '');
}
