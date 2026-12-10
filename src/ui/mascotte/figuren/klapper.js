// Maatje 'klapper' (concept A3 'rond en kort'): de klep is zijn mond, de ogen staan bovenop en draaien mee.
// Zie docs/mascotte.md ('Bouw'). Maten in de viewBox 240×240, voeten op y 222.
import { f, U, kl } from '../hulp.js';

const M = { Y0: 104, h: 20, b: { x: 50, y: 124, w: 140, h: 80, r: 24 }, latRx: 8, ogen: [[98, 69], [142, 69]] };
M.klepY = M.Y0 - M.h; M.latX = M.b.x - 4; M.wOnder = M.b.w + 8; M.wBoven = M.b.w + 10; M.hinge = [M.latX + 6, M.Y0];

const lat = (y, w, pat, lw, klein) => `<rect x="${M.latX}" y="${y}" width="${w}" height="${M.h}" rx="${M.latRx}" ${kl(U(pat))}/>`
  + (klein ? '' : `<rect x="${M.latX}" y="${y}" width="${w}" height="${M.h}" rx="${M.latRx}" ${kl(U('glans'))}/><path d="M${M.latX + 5} ${y + 1.7} H${M.latX + w - 5}" ${kl('none', 'randlicht')} stroke-opacity=".55" stroke-width="1.4" stroke-linecap="round"/>`)
  + `<rect x="${M.latX}" y="${y}" width="${w}" height="${M.h}" rx="${M.latRx}" ${kl('none', 'lijn')} stroke-width="${lw}"/>`;

function bord(lw, klein) {
  const { x, y, w, h, r } = M.b, rij = [.27, .52, .77].map(q => f(y + q * h));
  const s = `<rect x="${x + 5}" y="${y + 4}" width="${w}" height="${h}" rx="${r}" ${kl('bord-diep', 'lijn')} stroke-width="${lw}"/>`
    + `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${kl(U('bord'), 'lijn')} stroke-width="${lw}"/>`;
  if (klein) return s + `<path d="M${x + 4.5} ${y + h - r} V${y + 18}" ${kl('none', 'randlicht')} stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>`;
  return s + `<rect x="${x + 1.4}" y="${y + 1}" width="${w - 3}" height="${h - 2}" rx="${r - 1}" ${kl(U('zijkant'))}/>`
    + `<rect x="${x + 1.4}" y="${y}" width="${w - 3}" height="13" ${kl(U('contact'))}/>`
    + `<path d="M${x + 3.6} ${y + h - r - 2} V${y + 16}" ${kl('none', 'randlicht')} stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/>`
    + `<g ${kl('none', 'strepen-licht')} stroke-opacity=".26" stroke-width="1.6"><path d="M${x + 8} ${rij[0]} H${x + w - 8} M${x + 8} ${rij[1]} H${x + w - 8} M${x + 8} ${rij[2]} H${x + w - 8} M${f(x + w * .35)} ${rij[0]} V${rij[1]} M${f(x + w * .65)} ${rij[0]} V${rij[1]} M${x + w / 2} ${rij[2]} V${f(y + h - 7)}"/></g>`
    + `<g ${kl('strepen-licht')} fill-opacity=".34">` + [[12, y + h * .145, 26, 4], [12, rij[0] + 5, 15, 3.5], [w * .35 + 4, rij[0] + 5, 15, 3.5], [w * .65 + 4, rij[0] + 5, 15, 3.5], [12, rij[1] + 5, 22, 3.5], [12, rij[2] + 5, 18, 3.5], [w / 2 + 4, rij[2] + 5, 18, 3.5]]
      .map(([dx, yy, ww, hh]) => `<rect x="${f(x + dx)}" y="${f(yy)}" width="${ww}" height="${hh}" rx="${hh / 2}"/>`).join('') + `</g>`;
}

export const klapper = {
  ogen: M.ogen,
  schouder: [M.b.x + 2, M.b.x + M.b.w - 2, M.b.y + .45 * M.b.h],
  heup: [M.b.x + M.b.w / 2 - 17, M.b.x + M.b.w / 2 + 17, M.b.y + M.b.h - 6],
  schaduw: f(M.b.w * .47), klapPunt: [M.latX + M.wOnder + 7, M.Y0], top: M.klepY - 6,
  // kaders [x, y, maat]: strak in de app (sprong en confetti mogen even over de rand), klein onder 64 px, ruim op een afgesloten podium
  vb: { ruim: [-16, -36, 272], strak: [10, 20, 220], klein: [14, 24, 212] },
  klep: { hinge: M.hinge, L: M.wBoven - 6, eind: M.latX + M.wOnder + 1, tong: M.latX + M.wOnder * .83 },
  lijf: (lw, klein) => bord(lw, klein) + lat(M.Y0, M.wOnder, 'onder', lw, klein),
  klepDeel: (lw, klein) => lat(M.klepY, M.wBoven, 'boven', lw, klein),
  voor: () => `<circle cx="${M.hinge[0]}" cy="${M.hinge[1]}" r="6" ${kl(U('metaal'), 'lijn')} stroke-width="2.2"/><circle cx="${M.hinge[0]}" cy="${M.hinge[1]}" r="1.8" ${kl('lijn')} opacity=".6"/>`
};
