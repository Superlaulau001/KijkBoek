// De tweede ronde: twintig iconen, getekend zoals grote apps het doen (één vorm, twee of drie kleuren).
import { n, poly, rond, sterPts, P, L, C, O, R, G } from './hulp.mjs';
const K = { inkt: '#0A1240', kobalt: '#3850D8', room: '#FFF1D8', wit: '#FFFFFF', geel: '#FFD45E', koraal: '#FF8A5C', rood: '#E4412F', bordeaux: '#7C1428', };
/** Achtergrond met een heel licht verloop van boven naar onder, zoals de meeste grote apps hebben. */
const bg = (id, a, b) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="512"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>` + R(0, 0, 512, 512, 0, `url(#${id})`);
const clip = (id, d, s) => `<clipPath id="${id}">${d}</clipPath><g clip-path="url(#${id})">${s}</g>`;
/** Ster: k = hoe dik, rot = draaiing, bui/bin = ronding van de punten en van de oksels. */
const ster = (x, y, r, k = .52, rot = 0, bui = .14, bin = .06) => rond(sterPts(x, y, r, r * k, rot), Array.from({ length: 10 }, (_, i) => r * (i % 2 ? bin : bui)));
const pt = (x, y, r, a) => [x + r * Math.cos(a * Math.PI / 180), y + r * Math.sin(a * Math.PI / 180)];
const spoelgaten = (x, y, d, r, k, start = -90) => [0, 72, 144, 216, 288].map(h => { const [X, Y] = pt(x, y, d, start + h); return C(X, Y, r, k) }).join('');

/** Schuift (en verkleint) een teken, zodat het voor het oog in het midden staat. */
const zet = (dx, dy, s, k = 1) => G(`translate(${n(dx + 256 * (1 - k))} ${n(dy + 256 * (1 - k))})` + (k === 1 ? '' : ` scale(${k})`), s);

/* A. Eén letter met een vondst */
function klapletter() {
  const W = 322, H = 100, boven = [72, 156, 240], onder = [36, 120, 204]; let s = ''; for (let i = 0; i < 3; i++) s += P(poly([[boven[i], -H], [boven[i] + 43, -H], [onder[i] + 43, 0], [onder[i], 0]]), K.room);
  const arm = clip('kla', `<rect x="0" y="${-H}" width="${W}" height="${H}" rx="18"/>`, R(0, -H, W, H, 0, K.inkt) + s), t = Math.tan(13 * Math.PI / 180);
  return bg('klb', '#8DE9C0', '#66D3A3') + zet(8, 5, G('translate(106 220) rotate(-13)', arm) + P(rond([[106, 234], [214, 234 - 108 * t], [214, 262], [380, 262], [380, 358], [214, 358], [214, 448], [106, 448]], [8, 8, 3, 18, 18, 5, 18, 18]), K.inkt));
}
function filmletter() {
  const F = rond([[100, 72], [416, 72], [416, 188], [250, 188], [250, 232], [378, 232], [378, 338], [250, 338], [250, 440], [100, 440]], [20, 20, 20, 5, 5, 20, 20, 5, 20, 20]);
  let g = ''; for (let i = 0; i < 6; i++) g += R(121, 93 + i * 58, 36, 36, 8, 'url(#fib)'); return bg('fib', '#9E1C36', '#771226') + zet(9, 0, P(F, K.room) + g);
}
function deKnip() {
  const b = [[118, 76], [404, 76], [404, 182], [232, 182], [118, 236]], o = [[118, 253], [232, 199], [232, 240], [382, 240], [382, 340], [232, 340], [232, 436], [118, 436]];
  return bg('knb', '#FBB6CA', '#F295B1') + G('translate(33 -10)', P(rond(b, [12, 12, 12, 2, 2]), K.bordeaux)) + G('translate(-19 10)', P(rond(o, [2, 2, 3, 12, 12, 4, 12, 12]), K.rood));
}
function strepen() {
  const t = 46, s = 54, x0 = 118, kl = [K.rood, K.koraal, '#FFC247', K.kobalt];
  const baan = (i, y, x2, r) => { const x = x0 + i * s; return `<path d="M${x} 450 V${y + r} A${r} ${r} 0 0 1 ${x + r} ${y} H${x2}" fill="none" stroke="${kl[i]}" stroke-width="${t}"/>` };
  return bg('stb', '#FFF6E6', '#FFEBCB') + zet(5, 0, baan(0, 85, 430, 112) + baan(1, 139, 430, 58) + baan(2, 252, 388, 90) + baan(3, 306, 388, 36));
}
function lampletter() {
  const v = [[98, 58], [400, 58], [400, 176], [216, 176], [216, 216], [346, 216], [346, 330], [216, 330], [216, 430], [98, 430]], r = [18, 18, 18, 4, 4, 18, 18, 4, 18, 18];
  const diep = Array.from({ length: 14 }, (_, i) => G(`translate(${(i + 1) * 2} ${(i + 1) * 2})`, P(rond(v, r), '#8E1626'))).join('');
  const bol = [[157, 117], [248, 117], [339, 117], [157, 195], [157, 273], [248, 273], [157, 351]].map(([x, y]) => C(x, y, 30, '#FFC247') + C(x, y, 21, '#FFF6D8')).join('');
  return bg('lab', '#17257E', '#0A1248') + zet(4, -1, diep + P(rond(v, r), K.rood) + bol);
}

/* B. Eén teken, twee dingen tegelijk */
function praatspoel() {
  const cx = 262, cy = 236, gat = 'url(#prb)';
  return bg('prb', '#4C66F0', '#2E43C4') + zet(-1, 4, P('M88 236 A174 174 0 1 1 262 410 C235 410 211 405 189 395 C166 417 128 436 80 438 C100 417 111 388 113 328 C97 301 88 269 88 236 Z', K.room) + spoelgaten(cx, cy, 106, 42, gat) + C(cx, cy, 20, gat));
}
function hartcamera() {
  const x = 216, d = 78, y0 = 198, r = 104, yb = 438, D = Math.hypot(d, yb - y0), al = Math.acos(r / D), be = Math.atan2(yb - y0, d), k = '#FFD3DE', gat = 'url(#hab)';
  const t = [x - d + r * Math.cos(be + al), y0 + r * Math.sin(be + al)], cusp = y0 - Math.sqrt(r * r - d * d);
  const h = `M${x} ${yb} L${n(t[0])} ${n(t[1])} A${r} ${r} 0 0 1 ${x} ${n(cusp)} A${r} ${r} 0 0 1 ${n(2 * x - t[0])} ${n(t[1])} Z`, spoel = X => C(X, y0, 56, gat) + C(X, y0, 19, k);
  return bg('hab', '#F25A44', '#D5321F') + zet(3, -4, P(h, k, `stroke="${k}" stroke-width="16" stroke-linejoin="round"`) + spoel(x - d) + spoel(x + d) + P(rond([[400, 274], [478, 216], [478, 378], [400, 320]], 14), k), .92);
}
function filmplaneet() {
  const rx = 224, ry = 68, h = 66, N = 26, p = (t, dy) => [rx * Math.cos(t), ry * Math.sin(t) + dy], schuin = s => G('translate(256 256) rotate(-20)', s);
  const band = (a, b, k) => { const S = 40, o = Array.from({ length: S + 1 }, (_, i) => a + (b - a) * i / S); return P(poly([...o.map(t => p(t, -h / 2)), ...o.reverse().map(t => p(t, h / 2))]), k) };
  const gaten = (a, b, k) => { let s = ''; const m = N / 2, st = (b - a) / m; for (let i = 1; i < m - 1; i++) { const t1 = a + st * (i + .24), t2 = a + st * (i + .76); s += P(poly([p(t1, -13), p(t2, -13), p(t2, 13), p(t1, 13)]), k) } return s };
  const bol = clip('plb', '<circle cx="256" cy="256" r="156"/>', R(90, 90, 332, 332, 0, K.koraal) + P('M440 60 A198 198 0 0 1 142 428 L440 446 Z', '#EE6B43'));
  return bg('plg', '#5E37B4', '#3B1F7A') + schuin(band(Math.PI, 2 * Math.PI, '#D6BFC0') + gaten(Math.PI, 2 * Math.PI, '#4A2A94')) + bol + schuin(band(0, Math.PI, K.room) + gaten(0, Math.PI, '#4A2A94'));
}
const pauze = (k = K.room) => bg('pab', '#17A189', '#0B7864') + zet(0, -9, R(150, 92, 72, 194, 16, k) + R(290, 92, 72, 194, 16, k) + L('M102 338 C146 446 366 446 410 338', k, 48));
function filmslak() {
  const x = 312, y = 224, gat = 'url(#slb)';
  return bg('slb', '#CDEBF7', '#A5D6EA') + zet(-9, 0, L('M100 236 L72 144 M124 236 L142 140', K.koraal, 22) + C(70, 134, 29, K.koraal) + C(144, 130, 29, K.koraal) + C(70, 134, 14, K.inkt) + C(144, 130, 14, K.inkt)
    + P('M58 268 C58 226 82 204 112 204 C144 204 168 226 176 262 L240 330 H400 C440 330 470 376 488 424 C491 433 486 440 477 440 H142 C90 440 58 408 58 356 Z', K.koraal) + C(x, y, 152, K.inkt) + spoelgaten(x, y, 86, 33, gat) + C(x, y, 17, gat) + L('M78 298 A20 20 0 0 0 116 298', K.inkt, 12), .95);
}

/* C. Een gezicht van heel dichtbij */
function bril() {
  const m = rond([[34, 134], [478, 134], [478, 322], [312, 322], [278, 260], [234, 260], [200, 322], [34, 322]], [30, 30, 46, 38, 20, 20, 38, 46]);
  const glas = (x, k, l, id) => clip(id, `<rect x="${x}" y="168" width="136" height="116" rx="22"/>`, R(x, 168, 136, 116, 0, k) + P(poly([[x + 20, 284], [x + 66, 168], [x + 102, 168], [x + 56, 284]]), l));
  return bg('b3', '#C6B3FF', '#A68DF0') + zet(0, -14, P(m, K.wit) + glas(66, K.rood, '#F2705F', 'br1') + glas(310, '#2388E0', '#63B1F2', 'br2') + L('M168 390 Q256 460 344 390', K.inkt, 30));
}
const lachTraan = () => bg('lta', '#FFDC73', '#FFC637') + P(poly([[330, 0], [512, 0], [512, 512], [182, 512]]), '#7F9FFF') + O(158, 176, 32, 46, K.inkt) + O(354, 176, 32, 46, K.inkt) + L('M92 322 C108 446 226 440 256 352 S404 258 420 382', K.inkt, 40) + P('M424 196 C442 226 454 240 454 260 A30 30 0 0 1 394 260 C394 240 406 226 424 196 Z', K.wit);
function sterrenogen() {
  const oog = (x, px, k) => O(x, 256, 116, 152, K.wit) + C(px, 262, 88, K.inkt) + P(ster(px, 266, 68, .55, k), K.geel);
  return bg('ogb', '#22339C', '#0B1450') + oog(136, 149, -8) + oog(376, 363, 8);
}
function klaplach() {
  const m = 'M62 222 H450 C460 222 466 228 466 238 C462 366 372 458 256 458 S50 366 46 238 C46 228 52 222 62 222 Z'; let s = ''; for (let i = 0; i < 6; i++) s += P(poly([[52 + i * 86, 222], [95 + i * 86, 222], [59 + i * 86, 310], [16 + i * 86, 310]]), K.room);
  const oog = x => C(x, 126, 70, K.wit) + C(x + 6, 134, 39, K.inkt) + C(x + 20, 118, 13, K.wit);
  return bg('klc', '#FF9A6E', '#F8764A') + clip('klm', `<path d="${m}"/>`, R(40, 216, 440, 250, 0, K.bordeaux) + O(256, 470, 124, 74, K.rood) + R(40, 216, 440, 94, 0, K.inkt) + s) + `<path d="${m}" fill="none" stroke="${K.inkt}" stroke-width="20"/>` + oog(178) + oog(334);
}
function filmster() {
  const glas = (x, f) => rond([[x - 78 * f, 186], [x + 74 * f, 192], [x + 60 * f, 290], [x - 62 * f, 290]], [12, 12, 44, 48]);
  return bg('fsc', '#FBB6CA', '#F0859F') + P(ster(256, 276, 232, .57, 0, .2, .2), K.geel) + P(glas(170, 1), K.inkt) + P(glas(342, -1), K.inkt) + R(232, 200, 48, 22, 6, K.inkt) + L('M138 254 L166 216 M312 254 L340 216', '#6E7BC4', 15) + L('M202 340 Q256 386 310 340', K.inkt, 22);
}

/* D. Eén ding, heel groot */
function popcornbak() {
  const v = [[40, 236, 72], [148, 218, 74], [364, 218, 74], [472, 236, 72], [256, 238, 78]], a = [[92, 158, 62], [420, 158, 62]];
  let s = ''; for (let i = 0; i < 5; i++) { const x = j => -34 + j * 116, z = j => 6 + j * 100; s += P(poly([[x(i), 276], [x(i + 1) + .5, 276], [z(i + 1) + .5, 520], [z(i), 520]]), i % 2 ? K.room : K.rood) }
  return bg('pob', '#4C66F0', '#2E43C4') + a.map(([x, y, r]) => C(x, y, r, '#FFE2AE')).join('') + P(ster(256, 128, 108, .53, 8, .16), K.geel) + v.map(([x, y, r]) => C(x, y, r, '#FFF9EE')).join('') + R(0, 236, 512, 42, 0, '#FFF9EE') + s;
}
function aftellen() {
  const [x, y] = pt(256, 256, 600, 36);
  return bg('afb', '#FFF6E6', '#FFEBCB') + P(`M256 256 V-344 A600 600 0 0 1 ${n(x)} ${n(y)} Z`, K.koraal) + R(0, 248, 512, 16, 0, K.inkt) + R(248, 0, 16, 512, 0, K.inkt) + C(256, 256, 186, '#FFF1D8', `stroke="${K.inkt}" stroke-width="22"`) + P(rond([[182, 142], [352, 142], [352, 202], [248, 202], [248, 234], [332, 234], [332, 292], [248, 292], [248, 374], [182, 374]], [8, 8, 8, 2, 2, 8, 8, 2, 8, 8]), K.inkt);
}
function achterste() {
  const mens = (x, y, r, w) => C(x, y, r, K.inkt) + P(`M${x - w} 620 V${y + r + 96} C${x - w} ${y + r + 34} ${n(x - w * .62)} ${y + r - 6} ${x} ${y + r - 6} S${x + w} ${y + r + 34} ${x + w} ${y + r + 96} V620 Z`, K.inkt);
  return bg('rib', '#2DB9DA', '#148FB2') + R(44, 60, 424, 282, 34, K.room) + G('rotate(4 170 512)', mens(168, 262, 78, 112)) + G('rotate(-9 350 512)', C(358, 158, 38, K.inkt) + mens(350, 262, 78, 112));
}
function vallend() {
  const cx = 548, cy = 612, r = 436, q = (R0, a) => pt(cx, cy, R0, a), [x1, y1] = q(r, 170), [x2, y2] = q(r, 247);
  let g = ''; for (let i = 0; i < 9; i++) for (const [m, k] of [[r - 52, 9], [r + 52, 8]]) if (i < k && (i || k === 9)) { const a = 178 + i * 6.1, b = a + 3.2; g += P(rond([q(m - 13, a), q(m + 13, a), q(m + 13, b), q(m - 13, b)], 4), 'url(#vab)') }
  return bg('vab', '#3F2896', '#1C0F52') + `<path d="M${n(x1)} ${n(y1)} A${r} ${r} 0 0 1 ${n(x2)} ${n(y2)}" fill="none" stroke="${K.koraal}" stroke-width="156"/>` + g + P(ster(336, 200, 182, .54, 14, .15), 'url(#vab)') + P(ster(336, 200, 152, .54, 14, .15), K.geel);
}
function kijkoog() {
  return bg('kob', '#FFB23E', '#F58A1F') + zet(0, 0, P('M28 246 C104 128 182 100 256 100 S408 128 484 246 Q490 256 484 266 C408 384 330 412 256 412 S104 384 28 266 Q22 256 28 246 Z', K.room) + C(256, 256, 134, K.inkt) + spoelgaten(256, 256, 79, 31, K.room) + C(256, 256, 14, K.room), .94);
}

export const iconen2 = [['klapletter', 'Klapletter', klapletter], ['filmletter', 'Filmletter', filmletter], ['de-knip', 'De knip', deKnip], ['strepen', 'Strepen', strepen], ['lampletter', 'Lampletter', lampletter],
  ['praatspoel', 'Praatspoel', praatspoel], ['hartcamera', 'Hartcamera', hartcamera], ['filmplaneet', 'Filmplaneet', filmplaneet], ['pauze', 'Pauze', () => pauze()], ['filmslak', 'Filmslak', filmslak],
  ['3d-bril', '3D-bril', bril], ['lach-en-traan', 'Lach en traan', lachTraan], ['sterrenogen', 'Sterretjes in je ogen', sterrenogen], ['klaplach', 'Klaplach', klaplach], ['filmster', 'Filmster', filmster],
  ['popcornbak', 'Popcornbak', popcornbak], ['aftellen', 'Aftellen', aftellen], ['achterste-rij', 'Achterste rij', achterste], ['vallende-ster', 'Vallende ster', vallend], ['kijkoog', 'Kijkoog', kijkoog]];
