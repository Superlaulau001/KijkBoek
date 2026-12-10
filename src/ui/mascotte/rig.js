// Mascotte: de gedeelde tekening (rig) en teken(), dat de getallen van de motor erop zet.
// Gedeeld door alle maatjes: ogen met oogleden en blije maantjes, armpjes, beentjes, schaduw en de twee soorten mond.
// Het lijf zelf komt uit figuren/. viewBox 240×240, voeten op y 222.
import { NS, clamp, f, esc, K, U, kl } from './hulp.js';

const OOG_R = 18;
const KIJK = [6 * OOG_R / 17, 5 * OOG_R / 17];
let volgnr = 0;

const stop = (o, n, op) => `<stop offset="${o}" style="stop-color:${K(n)}${op == null ? '' : `;stop-opacity:${op}`}"/>`;
const lin = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="mascotte-${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops}</linearGradient>`;
const rad = (id, stops, extra = '') => `<radialGradient id="mascotte-${id}" ${extra}>${stops}</radialGradient>`;
const strepen = (id, hoek) => `<pattern id="mascotte-${id}" patternUnits="userSpaceOnUse" width="26" height="26" patternTransform="rotate(${hoek})"><rect width="26" height="26" ${kl('strepen-donker')}/><rect width="13" height="26" ${kl('strepen-licht')}/></pattern>`;
const DEFS = `<svg xmlns="${NS}" id="mascotte-defs" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>`
  + lin('bord', stop(0, 'bord-1') + stop(1, 'bord-2'))
  + lin('ooglid', stop(0, 'lid-1') + stop(1, 'lid-2'))
  + lin('glans', stop(0, 'wit', .34) + stop(.45, 'wit', 0) + stop(1, 'zwart', .32))
  + lin('contact', stop(0, 'zwart', .42) + stop(1, 'zwart', 0))
  + lin('zijkant', stop(0, 'zwart', 0) + stop(1, 'zwart', .22), 1, 0)
  + lin('mond', stop(0, 'mond-1') + stop(1, 'mond-2'))
  + lin('traan', stop(0, 'traan-1') + stop(1, 'traan-2'))
  + rad('oog', stop(0, 'oog-1') + stop(.65, 'oog-2') + stop(1, 'oog-3'), 'cx=".36" cy=".3" r=".85"')
  + rad('schaduw', stop(0, 'zwart', .55) + stop(1, 'zwart', 0))
  + rad('metaal', stop(0, 'metaal-1') + stop(1, 'metaal-2'), 'cx=".35" cy=".3" r=".9"')
  + rad('hand', stop(0, 'hand-1') + stop(1, 'hand-2'), 'cx=".38" cy=".32" r=".8"')
  + lin('zilver', stop(0, 'zilver-1') + stop(1, 'zilver-2'))
  + lin('film', stop(0, 'film-1') + stop(1, 'film-2'))
  + strepen('boven', 36) + strepen('onder', -36) + `</defs></svg>`;
/** Verlopen en patronen één keer per pagina (alle poppetjes verwijzen ernaar). */
export const zorgVoorDefs = () => { if (!document.getElementById('mascotte-defs')) document.body.insertAdjacentHTML('afterbegin', DEFS) };

function oog(x, y, cid, lw, klein) {
  const r = OOG_R, k = r / 17, hl = klein ? 1.35 : 1;
  const yb = y + 12, maan = `M${x - r + 1} ${yb} A${r - 1} ${r - 1} 0 0 1 ${x + r - 1} ${yb} Q${x} ${f(yb - r * .7)} ${x - r + 1} ${yb} Z`;
  return `<g class="oog"><g class="open"><clipPath id="${cid}"><circle cx="${x}" cy="${y}" r="${r - 1}"/></clipPath>`
    + `<circle cx="${x}" cy="${y}" r="${r}" ${kl(U('oog'))}/>`
    + `<g clip-path="url(#${cid})"><g class="kijk"><circle cx="${x}" cy="${f(y + k)}" r="${f(8.6 * k)}" ${kl('pupil')}/><circle cx="${f(x - 3 * k)}" cy="${f(y - 3 * k)}" r="${f(3.1 * k * hl)}" ${kl('wit')}/><circle cx="${f(x + 3 * k)}" cy="${f(y + 4 * k)}" r="${f(1.4 * k * hl)}" ${kl('wit')} opacity=".85"/></g>`
    + `<path class="ooglid" ${kl(U('ooglid'))}/><path class="ooglijn" ${kl('none', 'lijn')} stroke-width="${lw + .2}" stroke-linecap="round"/></g>`
    + `<circle cx="${x}" cy="${y}" r="${r}" ${kl('none', 'lijn')} stroke-width="${lw}"/></g>`
    + `<g class="blij" opacity="0"><path d="${maan}" ${kl(U('oog'), 'lijn')} stroke-width="${lw}" stroke-linejoin="round"/>${klein ? '' : `<path d="M${x - 10} ${y + 3} Q${x - 5} ${y - 2.5} ${x + 2} ${y - 3}" ${kl('none', 'wit')} stroke-width="2" stroke-linecap="round" opacity=".9"/>`}</g></g>`;
}

function ledematen(klein) {
  const u = klein ? 13 : 10, i = klein ? 8 : 6, lw = klein ? 3.2 : 2.4;
  const been = `<g class="been"><path class="u" ${kl('none', 'lijn')} stroke-width="${u}" stroke-linecap="round"/><path class="i" ${kl('none', 'ledemaat')} stroke-width="${i}" stroke-linecap="round"/><g class="schoen"><ellipse rx="11.5" ry="6.5" ${kl('schoen', 'lijn')} stroke-width="${lw}"/>${klein ? '' : `<ellipse cx="-3" cy="-2.6" rx="5" ry="1.8" ${kl('wit')} opacity=".28"/>`}</g></g>`;
  const arm = `<g class="arm"><path class="u" ${kl('none', 'lijn')} stroke-width="${u}" stroke-linecap="round"/><path class="i" ${kl('none', 'ledemaat')} stroke-width="${i}" stroke-linecap="round"/><g class="hand"><circle r="${klein ? 9 : 7.6}" ${kl(U('hand'), 'lijn')} stroke-width="${lw}"/>${klein ? '' : `<path d="M-4.5 -2 Q0 -5.5 4.5 -2" ${kl('none', 'lijn')} stroke-width="1.5" opacity=".45"/>`}</g></g>`;
  return { benen: `<g class="benen">${been}${been}</g>`, armen: `<g class="armen">${arm}${arm}</g>` };
}

/* Twee soorten mond. 'klep': een deel draait open rond een scharnier (klapper).
   'gezicht': een mond op het lijf die opengaat met hetzelfde getal (lid) en lacht of treurt met de oogleden. */
function klepMond(F, id, lw, klein) {
  const [hx, hy] = F.klep.hinge, tx = F.klep.tong;
  return `<path class="mond" ${kl(U('mond'), 'lijn')} stroke-width="${lw - .3}" stroke-linejoin="round"/><g clip-path="url(#${id}-mond)"><ellipse cx="${hx + 8}" cy="${hy - 2}" rx="34" ry="22" ${kl('keel')} opacity=".55"/><path class="mondrand" ${kl('none', 'zwart')} stroke-opacity=".38" stroke-width="9"/><ellipse class="tong" cx="${f(tx)}" cy="${hy + 4}" rx="24" ry="9.5" ${kl('tong')}/>${klein ? '' : `<ellipse cx="${f(tx - 6)}" cy="${hy - 1.5}" rx="9" ry="2.2" ${kl('wit')} opacity=".35"/>`}</g><clipPath id="${id}-mond"><path class="mondclip"/></clipPath>`;
}
function gezichtMond(F, id, lw, klein) {
  const [mx, , mw] = F.mond;
  return `<path class="mond" ${kl(U('mond'), 'lijn')} stroke-width="${lw - .2}" stroke-linejoin="round"/><g clip-path="url(#${id}-mond)"><ellipse class="tong" cx="${mx}" rx="${f(mw * .26)}" ry="7.5" ${kl('tong')}/></g><clipPath id="${id}-mond"><path class="mondclip"/></clipPath>`
    + (klein ? '' : `<path class="mondrand" ${kl('none', 'wit')} stroke-opacity=".3" stroke-width="1.6" stroke-linecap="round"/>`);
}

/** De SVG van één poppetje. Elk poppetje krijgt eigen clipPath-id's (er kunnen er meerdere op het scherm staan). */
export function bouwRig(F, klein, kader, label) {
  const id = 'mascotte' + (++volgnr), lw = klein ? 3.6 : 2.5, lm = ledematen(klein), [vx, vy, vw] = F.vb[kader];
  const mond = F.klep ? klepMond(F, id, lw, klein) : gezichtMond(F, id, lw, klein);
  const toegang = label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"';
  return `<svg xmlns="${NS}" viewBox="${vx} ${vy} ${vw} ${vw}" width="100%" height="100%" style="display:block;overflow:${kader === 'ruim' ? 'hidden' : 'visible'}" focusable="false" ${toegang}><g class="rig"><ellipse class="schaduw" cx="120" cy="224" rx="${F.schaduw}" ry="7.5" ${kl(U('schaduw'))}/>`
    + `<g class="lijf">${F.achter ? F.achter(lw, klein, id) : ''}${lm.benen}${F.lijf(lw, klein, id)}${mond}`
    + `<g class="klep">${F.ogen.map(([x, y], i) => oog(x, y, `${id}-o${i}`, lw, klein)).join('')}${F.klepDeel ? F.klepDeel(lw, klein, id) : ''}</g>`
    + `${F.voor ? F.voor(lw, klein, id) : ''}${lm.armen}</g><g class="fx"></g></g></svg>`;
}

/* ---------------- tekenen per frame ---------------- */
const zet2 = (g, d) => { g.u.setAttribute('d', d); g.i.setAttribute('d', d) };
export function teken(it) {
  const p = it.p, n = it.n, r = OOG_R, F = it.F;
  n.lijf.setAttribute('transform', `translate(120 222) translate(0 ${f(p.y)}) rotate(${f(p.rot)}) scale(${f(p.sx)} ${f(p.sy)}) translate(-120 -222)`);
  const op = clamp(-p.y / 70, 0, 1);
  n.schaduw.setAttribute('rx', f(F.schaduw * (1 - .45 * op)));
  n.schaduw.setAttribute('opacity', f(1 - .55 * op));
  // klep-mond: de ogen draaien mee met de klep; gezicht-mond: de ogen veren een beetje omhoog als de mond opengaat
  n.klep.setAttribute('transform', F.klep ? `rotate(${f(p.lid)} ${F.klep.hinge[0]} ${F.klep.hinge[1]})` : `translate(0 ${f(p.lid * .2)})`);
  n.oog.forEach((o, i) => {
    const [x, y] = F.ogen[i], h = p.happy, knijp = 1 - Math.abs(2 * h - 1);
    o.open.setAttribute('transform', `translate(${x} ${y}) scale(1 ${f(1 - .92 * knijp)}) translate(${-x} ${-y})`);
    o.open.setAttribute('opacity', h < .5 ? 1 : 0);
    o.blij.setAttribute('opacity', h < .5 ? 0 : 1);
    o.blij.setAttribute('transform', `translate(${x} ${y + 12}) scale(1 ${f(Math.max(.15, 1 - knijp))}) translate(${-x} ${-y - 12})`);
    o.kijk.setAttribute('transform', `translate(${f(p.lx * KIJK[0])} ${f(p.ly * KIJK[1])})`);
    const eigen = clamp(p.ool + (i === 0 ? Math.max(0, p.oolD) : Math.max(0, -p.oolD)), 0, 1);
    const a = eigen + (1 - eigen) * p.blink;
    o.kijk.setAttribute('opacity', f(a > .6 ? clamp(1 - (a - .6) / .25, 0, 1) : 1));
    if (a < .02 && Math.abs(p.tilt) < .2) { o.lid.setAttribute('d', 'M0 0'); o.lijn.setAttribute('d', 'M0 0'); return }
    const ye = y - r - 1 + (2 * r + 2) * a, ti = p.tilt;
    const kant = (yy, binnen) => (binnen ? yy + ti : yy - ti * .5);
    const yL = kant(ye, i === 1), yR = kant(ye, i === 0);
    const bol = 3.4 * (1 - a) + .6, mid = (yL + yR) / 2 + bol * 2;
    const xL = x - r - 3, xR = x + r + 3;
    o.lid.setAttribute('d', `M${xL} ${y - r - 3} H${xR} V${f(yR)} Q${x} ${f(mid)} ${xL} ${f(yL)} Z`);
    // de lijn volgt de rand van het ooglid; bij een dicht oog blijft hij als plooi op een derde staan
    const plooi = y + .3 * r, cL = Math.min(yL, kant(plooi, i === 1)), cR = Math.min(yR, kant(plooi, i === 0));
    const cb = ye > plooi ? 4.5 : bol;
    o.lijn.setAttribute('d', `M${xL + (ye > plooi ? 5 : 0)} ${f(cL)} Q${x} ${f((cL + cR) / 2 + cb * 2)} ${xR - (ye > plooi ? 5 : 0)} ${f(cR)}`);
  });
  const [sxL, sxR, sy] = F.schouder, [hxL, hxR, hpy] = F.heup;
  n.armen.forEach((g, i) => {
    const ang = i ? p.armR : p.armL, a = ang * Math.PI / 180, sx = i ? sxR : sxL;
    const dx = (i ? 1 : -1) * Math.sin(a), dy = Math.cos(a);
    const hx2 = sx + dx * 31, hy2 = sy + dy * 31, px = i ? dy : -dy, py = i ? -dx : dx;
    zet2(g, `M${f(sx)} ${f(sy)} Q${f(sx + dx * 15 + px * 8)} ${f(sy + dy * 15 + py * 8)} ${f(hx2)} ${f(hy2)}`);
    g.hand.setAttribute('transform', `translate(${f(hx2)} ${f(hy2)}) rotate(${f((i ? 1 : -1) * ang * .4)})`);
  });
  n.benen.forEach((g, i) => {
    const ang = i ? p.legR : p.legL, a = ang * Math.PI / 180, bx = i ? hxR : hxL;
    const fx = bx - Math.sin(a) * 19, fy = hpy + Math.cos(a) * 19;
    zet2(g, `M${bx} ${hpy} Q${f(bx + (i ? 3 : -3))} ${f(hpy + 10)} ${f(fx)} ${f(fy)}`);
    g.schoen.setAttribute('transform', `translate(${f(fx + (i ? 3 : -3))} ${f(fy + 3)}) rotate(${f(ang * -.5)})`);
  });
  if (F.klep) klepMondTeken(n, F, p); else gezichtMondTeken(n, F, p);
  if (F.teken) F.teken(it, p, n.fig);
}
function klepMondTeken(n, F, p) {
  const [hx, hy] = F.klep.hinge;
  if (p.lid < -.8) {
    const a = p.lid * Math.PI / 180, L = F.klep.L, x1 = hx + L * Math.cos(a), y1 = hy + L * Math.sin(a);
    const d = `M${hx + 3} ${hy} L${f(x1)} ${f(y1)} L${F.klep.eind} ${hy} Z`;
    n.mond.setAttribute('d', d); n.mondclip.setAttribute('d', d); n.tong.setAttribute('visibility', 'visible'); n.mondrand.setAttribute('d', `M${hx + 3} ${hy} L${f(x1)} ${f(y1)}`);
  } else { n.mond.setAttribute('d', 'M0 0'); n.mondclip.setAttribute('d', 'M0 0'); n.tong.setAttribute('visibility', 'hidden') }
}
/* Gezicht-mond: altijd een klein lachje (zichtbaar op een donker lijf). Open = -lid; lachen of treuren volgt uit
   happy en de oogleden (tilt, oolD), dus er is geen nieuw getal nodig en alle bewegingen werken zoals ze zijn. */
function gezichtMondTeken(n, F, p) {
  const [mx, my, mw, diep] = F.mond, open = clamp(-p.lid / 28, 0, 1.15);
  const c = clamp(.55 + .45 * p.happy + .17 * p.tilt - 1.6 * Math.abs(p.oolD), -.6, 1), hw = mw / 2 * (1 + .08 * open), sch = p.oolD * 9;
  const yL = my - 6 * c - sch, yR = my - 6 * c + sch, top = my + 12 * c - 4 * open - 1, bodem = my + 12 * c + 2 * (3 + open * diep);
  const d = `M${f(mx - hw)} ${f(yL)} Q${mx} ${f(top)} ${f(mx + hw)} ${f(yR)} Q${mx} ${f(bodem)} ${f(mx - hw)} ${f(yL)} Z`;
  n.mond.setAttribute('d', d); n.mondclip.setAttribute('d', d);
  const onder = my + 3 * c + 3 + open * diep;
  n.tong.setAttribute('cy', f(onder - 3)); n.tong.setAttribute('visibility', open > .25 ? 'visible' : 'hidden');
  n.mondrand?.setAttribute('d', `M${f(mx - hw * .55)} ${f(onder + 3.2)} Q${mx} ${f(onder + 4.6)} ${f(mx + hw * .55)} ${f(onder + 3.2)}`);
}
