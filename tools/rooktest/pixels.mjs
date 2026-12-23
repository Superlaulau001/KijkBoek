// pixels.mjs <map oud> <map nieuw> [deel van de naam]: per foto hoeveel beeldpunten er verschillen, en waar (kleine png-lezer, geen extra pakket)
import { readdirSync, readFileSync } from 'node:fs'; import { inflateSync } from 'node:zlib';
const lees = p => {
  const b = readFileSync(p); let i = 8, w, h, t, stuk = [];
  while (i < b.length) { const n = b.readUInt32BE(i), s = b.toString('latin1', i + 4, i + 8), d = b.subarray(i + 8, i + 8 + n); if (s === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); t = d[9] } if (s === 'IDAT') stuk.push(d); i += 12 + n }
  const c = t === 6 ? 4 : 3, ruw = inflateSync(Buffer.concat(stuk)), rij = w * c, uit = Buffer.alloc(rij * h);
  for (let y = 0; y < h; y++) {
    const f = ruw[y * (rij + 1)], o = y * rij;
    for (let x = 0; x < rij; x++) {
      const a = x >= c ? uit[o + x - c] : 0, u = y ? uit[o + x - rij] : 0, l = x >= c && y ? uit[o + x - rij - c] : 0; let v = ruw[y * (rij + 1) + 1 + x];
      if (f === 1) v += a; else if (f === 2) v += u; else if (f === 3) v += (a + u) >> 1; else if (f === 4) { const p = a + u - l, pa = Math.abs(p - a), pu = Math.abs(p - u), pl = Math.abs(p - l); v += pa <= pu && pa <= pl ? a : pu <= pl ? u : l }
      uit[o + x] = v;
    }
  }
  return { w, h, c, uit };
};
const [A, B, deel = ''] = process.argv.slice(2), n = readdirSync(B).filter(f => f.endsWith('.png') && f.includes(deel)); let gelijk = 0;
for (const f of n) {
  let a, b; try { a = lees(`${A}/${f}`) } catch (e) { console.log(f, 'alleen nieuw'); continue } b = lees(`${B}/${f}`);
  if (a.w !== b.w || a.h !== b.h) { console.log(f, 'andere maat', a.w, a.h, b.w, b.h); continue }
  let anders = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, max = 0;
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { let d = 0; for (let k = 0; k < 3; k++) d = Math.max(d, Math.abs(a.uit[(y * a.w + x) * a.c + k] - b.uit[(y * b.w + x) * b.c + k])); if (d > 6) { anders++; max = Math.max(max, d); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) } }
  if (anders) console.log(f, `${anders} punten anders (${(anders / a.w / a.h * 100).toFixed(2)}%), vak x ${x0 / 2}-${x1 / 2}, y ${y0 / 2}-${y1 / 2}, grootste verschil ${max}`); else gelijk++;
}
console.log(gelijk, 'van', n.length, 'precies gelijk');
