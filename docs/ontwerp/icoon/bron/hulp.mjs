// Tekenhulpjes voor de icoonopties. Alles in een vak van 512 bij 512, net als tools/icoon/icoon.svg.
export const n = v => Math.round(v * 100) / 100;
export const pt = p => n(p[0]) + ' ' + n(p[1]);
export const poly = pts => 'M' + pts.map(pt).join('L') + 'Z';
/** Veelhoek met ronde hoeken; r = één straal of een straal per punt. */
export function rond(pts, r) {
  const N = pts.length; let d = '';
  for (let i = 0; i < N; i++) {
    const v = pts[i], a = pts[(i + N - 1) % N], b = pts[(i + 1) % N], q = Array.isArray(r) ? r[i] : r;
    const la = Math.hypot(a[0] - v[0], a[1] - v[1]), lb = Math.hypot(b[0] - v[0], b[1] - v[1]);
    const k = Math.min(q, la / 2, lb / 2);
    const p = [v[0] + (a[0] - v[0]) * k / la, v[1] + (a[1] - v[1]) * k / la], s = [v[0] + (b[0] - v[0]) * k / lb, v[1] + (b[1] - v[1]) * k / lb];
    d += (i ? 'L' : 'M') + pt(p) + 'Q' + pt(v) + ' ' + pt(s);
  }
  return d + 'Z';
}
export const sterPts = (cx, cy, R, r, rot = 0) => Array.from({ length: 10 }, (_, i) => {
  const a = (-90 + rot + i * 36) * Math.PI / 180, q = i % 2 ? r : R; return [cx + q * Math.cos(a), cy + q * Math.sin(a)];
});
/** Postzegel met tandjes: nx happen langs de boven- en onderkant, ny langs de zijkanten. */
export function zegel(x, y, w, h, nx, ny, r) {
  const px = w / nx, py = h / ny; let d = `M${x} ${y}`;
  for (let i = 0; i < nx; i++) { const c = x + px * (i + .5); d += `H${n(c - r)}A${r} ${r} 0 0 0 ${n(c + r)} ${y}` } d += `H${x + w}`;
  for (let i = 0; i < ny; i++) { const c = y + py * (i + .5); d += `V${n(c - r)}A${r} ${r} 0 0 0 ${x + w} ${n(c + r)}` } d += `V${y + h}`;
  for (let i = 0; i < nx; i++) { const c = x + w - px * (i + .5); d += `H${n(c + r)}A${r} ${r} 0 0 0 ${n(c - r)} ${y + h}` } d += `H${x}`;
  for (let i = 0; i < ny; i++) { const c = y + h - py * (i + .5); d += `V${n(c + r)}A${r} ${r} 0 0 0 ${x} ${n(c - r)}` }
  return d + 'Z';
}
export const P = (d, fill, x = '') => `<path d="${d}" fill="${fill}"${x ? ' ' + x : ''}/>`;
export const L = (d, stroke, w, x = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${x ? ' ' + x : ''}/>`;
export const C = (cx, cy, r, fill, x = '') => `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${fill}"${x ? ' ' + x : ''}/>`;
export const O = (cx, cy, rx, ry, fill, x = '') => `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}"${x ? ' ' + x : ''}/>`;
export const R = (x, y, w, h, rx, fill, e = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${rx ? ` rx="${n(rx)}"` : ''} fill="${fill}"${e ? ' ' + e : ''}/>`;
export const G = (tr, s) => `<g transform="${tr}">${s}</g>`;
export const svg = s => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${s}</svg>\n`;
