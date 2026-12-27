// Rekenwerk voor het uitsnijden van je profielfoto, zonder scherm. Het rondje staat stil en de foto schuift eronder.
// De stand is {x, y, z}. x en y: welk punt van de foto in het midden van het rondje ligt, als deel (0–1) van de foto. z: hoeveel keer hij vergroot is. Bij
// z = 1 past de korte kant van de foto precies in het rondje. f is steeds de foto: {b, h} in beeldpunten.

/** Zo groot bewaren we hem, in beeldpunten: scherp op elk scherm, en klein genoeg om bij je gegevens te bewaren. */
export const MAAT = 360;
const MEEST = 6, klem = (n, min, max) => Math.min(max, Math.max(min, n)), kort = f => Math.min(f.b, f.h), pc = n => (n * 100).toFixed(3) + '%';

/** Zo ver kun je inzoomen. Een kleine foto minder ver: die wordt anders vaag. */
export const verst = f => klem(kort(f) / (MAAT / 2), 1, MEEST);
/** Hoe breed en hoog het rondje is, als deel van de foto. */
const rond = (z, f) => ({ b: kort(f) / z / f.b, h: kort(f) / z / f.h });
/** Het rondje blijft binnen de foto: er komt nooit een lege rand in. */
export function binnen({ x, y, z }, f) {
  const n = klem(z, 1, verst(f)), r = rond(n, f);
  return { x: klem(x, r.b / 2, 1 - r.b / 2), y: klem(y, r.h / 2, 1 - r.h / 2), z: n };
}
/** Waar je begint: in het midden, en bij een staande foto wat hoger. Daar zit een gezicht meestal. */
export const begin = f => binnen({ x: .5, y: f.h > f.b ? .4 : .5, z: 1 }, f);
/** De foto verschuiven. dx en dy: 1 is zo ver als het rondje breed is. */
export const schuif = (s, dx, dy, f) => { const r = rond(s.z, f); return binnen({ x: s.x - dx * r.b, y: s.y - dy * r.h, z: s.z }, f) };
/** Groter of kleiner. Het punt onder je vingers blijft daar: px en py zeggen waar dat is, vanaf het midden van het rondje, met dezelfde maat als dx en dy. */
export function zoom(s, z, f, px = 0, py = 0) {
  const n = klem(z, 1, verst(f)), was = rond(s.z, f), nu = rond(n, f);
  return binnen({ x: s.x + px * (was.b - nu.b), y: s.y + py * (was.h - nu.h), z: n }, f);
}
/** De schuif eronder loopt van 0 tot 1. Elk stukje maakt de foto evenveel keer groter, dus hij voelt overal hetzelfde. */
export const vanSchuif = (v, f) => verst(f) ** klem(v, 0, 1);
export const naarSchuif = (z, f) => (verst(f) > 1 ? Math.log(z) / Math.log(verst(f)) : 0);

/** Het vierkant om het rondje, in beeldpunten van de foto. */
export function stuk(s, f) {
  const b = Math.round(kort(f) / s.z);
  return { x: klem(Math.round(s.x * f.b - b / 2), 0, f.b - b), y: klem(Math.round(s.y * f.h - b / 2), 0, f.h - b), b, h: b };
}
/** Hoe de foto in het vak van het rondje ligt, als stijl. Alles in procenten, dus het maakt niet uit hoe groot het scherm is. */
export function ligging(s, f) {
  const breed = f.b / kort(f), hoog = f.h / kort(f);
  return { width: pc(breed), height: pc(hoog), transform: `translate(${pc(.5 / breed - s.x * s.z)}, ${pc(.5 / hoog - s.y * s.z)}) scale(${s.z.toFixed(4)})` };
}
