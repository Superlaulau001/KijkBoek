import { n, poly, rond, sterPts, zegel, P, L, C, O, R, G } from './hulp.mjs';
import { klapperTek, spoelTek } from './mizo.mjs';

const nacht = '#050A2E', inkt = '#0A1240', room = '#FFF1D8', papier = '#EEF2FF', geel = '#FFD45E', koraal = '#FF8A5C', roze = '#F5A3BB';
const vol = f => R(0, 0, 512, 512, 0, f);

/* 1. Fil-lem: de naam in twee lettergrepen, geknipt uit papier */
function fillem() {
  return vol(koraal) + P(poly([[0, 292], [512, 270], [512, 512], [0, 512]]), '#C9303A')
    + [[[62, 58], [206, 53], [203, 111], [135, 115], [136, 140], [193, 137], [191, 191], [136, 194], [134, 262], [65, 266]],
       [[227, 55], [295, 58], [291, 259], [230, 261]],
       [[317, 60], [384, 54], [381, 200], [449, 196], [451, 253], [314, 260]]].map(p => P(poly(p), nacht)).join('')
    + [[[64, 306], [124, 302], [122, 403], [165, 400], [167, 451], [62, 456]],
       [[185, 304], [285, 299], [283, 339], [239, 341], [239, 360], [277, 358], [276, 393], [239, 395], [239, 413], [287, 410], [285, 450], [183, 454]],
       [[304, 300], [350, 301], [377, 354], [402, 299], [450, 303], [453, 449], [404, 451], [402, 383], [378, 424], [350, 384], [349, 452], [301, 450]]].map(p => P(poly(p), room)).join('');
}

/* 2. Lichtbundel: een F waarvan de armen licht uit een projector zijn, in stappen steeds zachter */
function bundel() {
  const id = 'bu', kl = ['#FFF6E3', '#C9D7FF', '#86A8FF', '#4F68E8', '#2B3FB0'];
  // een bundel: kegel vanuit de lens, in ringen verdeeld (de ringen hebben de lens als midden)
  const kegel = (k, x, y, h, hoek, stralen) => { const t = Math.tan(hoek * Math.PI / 180), v = 700;
    return `<clipPath id="${id}-${k}"><path d="M${x} ${n(y - h / 2)} L${x + v} ${n(y - h / 2 - v * t)} V${n(y + h / 2 + v * t)} L${x} ${n(y + h / 2)} Z"/></clipPath><g clip-path="url(#${id}-${k})">${stralen.map((q, i) => C(x - 40, y, q, kl[stralen.length - 1 - i])).join('')}</g>` };
  const lens = y => R(158, y - 38, 34, 76, 10, '#86A8FF') + O(192, y, 9, 31, '#FFFFFF');
  return vol(nacht) + kegel('a', 192, 128, 58, 11.5, [420, 330, 262, 194, 128]) + kegel('b', 192, 270, 58, 9, [252, 194, 128]) + R(84, 66, 88, 380, 16, '#566FF0') + R(84, 66, 38, 380, 16, '#6F87FA') + lens(128) + lens(270);
}

/* 3. Vier films: twee posters en twee brede beelden vormen samen een F */
function films() {
  const w = 132, id = 'fi';
  const cactus = R(0, 0, w, 198, 0, koraal) + C(66, 88, 46, '#FFB389') + P('M0 160 Q50 146 132 158 V198 H0 Z', '#D9512F')
    + L('M66 132 H36 V100', '#1E7D5B', 19) + L('M66 114 H98 V78', '#1E7D5B', 19) + R(51, 56, 30, 122, 15, '#1E7D5B') + P('M66 56 A15 15 0 0 1 81 71 V178 H66 Z', '#165F45') + L('M98 78 V108', '#165F45', 8, 'opacity=".55" transform="translate(5 0)"')
    + [[59, 78], [59, 100], [59, 122], [59, 144]].map(([x, y]) => L(`M${x} ${y} V${y + 7}`, '#8FE0B8', 3)).join('');
  const spook = R(0, 0, w, 198, 0, '#5A2F96') + C(66, 96, 54, '#7143B4')
    + P('M26 168 V98 A40 40 0 0 1 106 98 V168 L92.7 155 L79.3 168 L66 155 L52.7 168 L39.3 155 Z', '#F7F3FF', 'stroke="#F7F3FF" stroke-width="5" stroke-linejoin="round"')
    + P('M84 62 A40 40 0 0 1 106 98 V168 L92.7 155 L88 159.500 Z', '#D5C8F0', 'stroke="#D5C8F0" stroke-width="5" stroke-linejoin="round"')
    + O(53, 97, 6.5, 10, '#2A1255') + O(80, 97, 6.5, 10, '#2A1255') + O(66.5, 121, 7, 9, '#2A1255');
  const walvis = R(0, 0, 192, 112, 0, '#BCE0EF') + C(96, 62, 46, '#E2F3F8') + P('M0 82 Q24 74 48 82 T96 82 T144 82 T192 82 V112 H0 Z', '#2F62C9')
    + P('M84 96 C84 76 88 64 90 52 C70 53 50 40 42 17 C66 14 87 22 96 36 C105 22 126 14 150 17 C142 40 122 53 102 52 C104 64 108 76 108 96 Z', '#1C3F96') + P('M96 36 C105 22 126 14 150 17 C142 40 122 53 102 52 C104 64 108 76 108 96 H96 Z', '#132C70')
    + P('M0 96 Q24 88 48 96 T96 96 T144 96 T192 96 V112 H0 Z', '#4A80E8');
  const ufo = R(0, 0, 148, 100, 0, roze) + P('M58 50 H90 L118 100 H30 Z', '#FFF4DA') + `<path d="M54 42 A20 21 0 0 1 94 42 Z" fill="#8FD8EC"/>` + O(74, 46, 46, 13, '#2A1B63') + O(74, 42.500, 34, 6, '#43308C') + [38, 56, 74, 92, 110].map((x, i) => C(x, [47, 52, 53.500, 52, 47][i], 3.6, geel)).join('');
  const tegel = (x, y, b, h, s, k) => `<clipPath id="${id}-${k}"><rect x="${x}" y="${y}" width="${b}" height="${h}" rx="11"/></clipPath><g clip-path="url(#${id}-${k})">${G(`translate(${x} ${y})`, s)}</g>`;
  return vol('#0B1450') + G('translate(-15 -15.500) scale(1.06)', tegel(88, 52, w, 198, cactus, 1) + tegel(88, 262, w, 198, spook, 2) + tegel(232, 52, 192, 112, walvis, 3) + tegel(232, 200, 148, 100, ufo, 4));
}

/* 4. Mizo de klapper, dichtbij */
const klap = () => vol('#86A8FF') + C(256, 238, 216, '#A5BFFF') + G('translate(-87 12) scale(2.75)', klapperTek({ id: 'kl', lid: -24, lx: .1, ly: .1, lw: 3.4, klein: false }));

/* 5. Mizo de spoel, met zijn staartje film */
const rol = () => vol(roze) + C(264, 268, 214, '#FBC3D3') + G('translate(-104 -186) scale(3.1)', spoelTek({ id: 'sp', open: .6, lx: .05, ly: .05, lw: 3.2, klein: false }));

/* 6. Postzegel: een zegel van het vel, afgestempeld met jouw ster */
function postzegel() {
  const x = 98, y = 46, w = 304, h = 380;
  const beeld = R(x + 30, y + 30, w - 60, h - 60, 0, koraal) + C(256, 200, 108, '#FFAE85');
  const projector = P(poly([[222, 200], [128, 146], [128, 254]]), room) + C(262, 138, 38, inkt) + C(332, 152, 28, inkt) + C(262, 138, 12, '#FFAE85') + C(332, 152, 9, '#FFAE85') + R(234, 168, 122, 82, 10, inkt) + P(poly([[216, 182], [240, 190], [240, 222], [216, 230]]), inkt) + P(poly([[272, 246], [320, 246], [352, 346], [326, 346], [296, 268], [266, 346], [240, 346]]), inkt);
  const stempel = [0, 25, 50, 75].map(q => L(`M400 ${342 + q} q18 -17 36 0 t36 0 t36 0 t36 0`, inkt, 10)).join('') + C(356, 380, 78, inkt) + C(356, 380, 63, 'none', `stroke="${geel}" stroke-width="5"`) + P(rond(sterPts(356, 383, 46, 21), 5), geel);
  return vol('#3850D8') + G('rotate(-7 256 256)', P(zegel(x, y, w, h, 8, 10, 12), papier) + beeld + projector) + stempel;
}

/* 7. Trapgevel: een grachtenpand als filmhuis; de ramen die branden vormen een F */
function gevel() {
  const S = [[92, 190], [130, 148], [168, 106], [206, 64]], l = [], r = [];
  S.forEach(([x, y], i) => { l.push([x, i ? S[i - 1][1] : 520], [x, y]); r.push([512 - x, i ? S[i - 1][1] : 520], [512 - x, y]) });
  const dek = S.map(([x, y], i) => { const b = i < 3 ? 38 + 14 : 100 + 14; return R(x - 7, y - 9, b, 14, 3, '#86A8FF') + (i < 3 ? R(512 - x + 7 - b, y - 9, b, 14, 3, '#86A8FF') : '') }).join('');
  const F = ['111', '100', '110', '100'], x0 = 128, y0 = 206;
  const ramen = F.map((rij, j) => [...rij].map((v, i) => { const x = x0 + i * 92, y = y0 + j * 64; if (v === '0' && j === 3) return ''; return R(x, y, 72, 50, 5, v === '1' ? '#FFE08A' : '#141F66') + (v === '1' ? R(x + 34, y, 4, 50, 0, nacht, 'opacity=".5"') : '') }).join('')).join('');
  // de buren: een klokgevel links en een puntgevel rechts, in de kleur van de lucht
  const buur = '#F0734A', ruit = '#FFA47C';
  const buren = P('M-20 520 V300 H8 C8 262 20 262 26 236 C34 214 66 214 74 236 C80 262 92 262 92 300 V520 Z', buur) + P(poly([[420, 520], [420, 262], [470, 200], [540, 262], [540, 520]]), buur)
    + [[22, 330], [22, 402], [22, 474], [446, 296], [446, 368], [446, 440]].map(([x, y]) => R(x, y, 40, 46, 4, ruit)).join('');
  const ingang = R(222, 424, 164, 100, 0, '#141F66') + R(302, 424, 4, 100, 0, nacht) + C(292, 474, 5, '#86A8FF') + C(316, 474, 5, '#86A8FF') + R(208, 398, 192, 30, 6, '#E4412F') + [0, 1, 2, 3, 4, 5, 6].map(i => C(224 + i * 26.700, 413, 5.500, room)).join('');
  return vol(koraal) + C(256, 206, 190, '#FFB08A') + buren + P(poly([...l, ...r.reverse()]), nacht) + dek + P('M236 168 V132 A20 20 0 0 1 276 132 V168 Z', '#141F66') + ramen + ingang;
}

/* 8. De zaal: één stoel is van jou, en die staat al open */
function zaal() {
  const H = 300, basis = (cx, y, k) => R(cx - 75, y, 150, H, 44, k[0]) + R(cx - 61, y + 14, 122, 130, 32, k[1]);
  const dicht = (cx, y, k) => basis(cx, y, k) + R(cx - 67, y + 102, 134, 90, 22, k[2]) + R(cx - 67, y + 102, 134, 22, 11, k[3]);
  const open = (cx, y, k) => basis(cx, y, k) + P(rond([[cx - 58, y + 112], [cx + 58, y + 112], [cx + 72, y + 152], [cx - 72, y + 152]], 10), k[3]) + R(cx - 73, y + 142, 146, 44, 18, k[2]);
  const arm = (cx, y, k) => R(cx - 12, y + 84, 24, 190, 12, k);
  const rij = (y, off, k, jij) => { let s = ''; for (let i = -1; i < 4; i++) s += i === jij ? open(off + i * 172, y, ['#E9A52B', geel, '#FFBE3B', '#FFEBB0']) : dicht(off + i * 172, y, k); for (let i = -2; i < 4; i++) s += arm(off + 86 + i * 172, y, '#0B1450'); return s };
  return vol(nacht) + rij(-26, 170, ['#16267C', '#1C2F92', '#192A86', '#2438A2']) + rij(140, 84, ['#2235A0', '#2B41B8', '#263AAC', '#3650CC'], 1) + rij(340, 170, ['#2F47C4', '#3C57DC', '#354FD0', '#4D69EC']);
}

/* 9. De maan van Méliès, met een ster in zijn oog */
function maan() {
  let doek = ''; for (let i = 0; i < 8; i++) doek += R(i * 64, 0, 64, 512, 0, '#8A1830') + R(i * 64 + 40, 0, 24, 512, 0, '#6E1026') + R(i * 64 + 8, 0, 12, 512, 0, '#A3243F');
  const d = '#3A0A1C';
  return doek + L('M176 0 V160 M336 0 V160', '#F7D9A6', 4)
    + C(256, 278, 176, '#FFE9BF') + `<clipPath id="ma-c"><circle cx="256" cy="278" r="176"/></clipPath><g clip-path="url(#ma-c)">` + P('M425 230 A176 176 0 0 1 100 360 A212 212 0 0 0 425 230 Z', '#F2C988')
    + C(158, 186, 20, '#F6D39A') + C(196, 150, 10, '#F6D39A') + C(222, 440, 12, '#E6B873') + C(396, 372, 14, '#E6B873') + '</g>'
    + L('M150 262 Q182 232 214 262', d, 14) + C(330, 238, 62, d) + P(rond(sterPts(330, 241, 60, 27, 12), 6), geel)
    + L('M252 262 Q236 312 262 322 Q276 326 284 316', d, 11) + P('M178 346 Q256 384 336 340 Q322 420 262 422 Q200 424 178 346 Z', d) + `<clipPath id="ma-m"><path d="M178 346 Q256 384 336 340 Q322 420 262 422 Q200 424 178 346 Z"/></clipPath><g clip-path="url(#ma-m)">${O(268, 424, 44, 24, '#F0646E')}</g>` + C(150, 318, 22, '#F9B083', 'opacity=".8"') + C(380, 318, 22, '#F0A071', 'opacity=".8"');
}

/* 10. Vijf sterren in elkaar; de binnenste is die van jou */
function sterren() {
  const ring = [['#15226F', 452], ['#2B3FB0', 346], ['#566FF0', 250], ['#A9C1FF', 164], [geel, 88]];
  return vol(nacht) + ring.map(([k, q]) => P(rond(sterPts(256, 274, q, q * .5), q * .12), k)).join('');
}

export const iconen = [
  ['fil-lem', 'Fil-lem', fillem], ['lichtbundel', 'Lichtbundel', bundel], ['vier-films', 'Vier films', films], ['klapper', 'Mizo de klapper', klap], ['spoel', 'Mizo de spoel', rol],
  ['postzegel', 'Postzegel', postzegel], ['trapgevel', 'Trapgevel', gevel], ['jouw-stoel', 'Jouw stoel', zaal], ['maan', 'De maan', maan], ['vijf-sterren', 'Vijf sterren', sterren]
];
