// Jij en een vriend naast elkaar: wat jullie allebei zagen, waar jullie botsen en wat je samen kunt kijken, en de twee cirkels.
// Puur rekenwerk. Een cijfer is 10 tot 100; 20 is een hele ster.

const BOTST = 20, EENS = 4, AANRADER = 80, PAREN = 2, SAMEN = 3, RAADT = 12;

/**
 * mijn en ander = [{id, r, custom}] (geziene films; custom = zelf toegevoegd, die raadt niemand aan); kijk = {mijn: [id], ander: [id] of null}.
 * → {jij, allebei, ander} (aantallen, jij en ander = alleen die) en botsen, eens: [{id, jij, ander}], kijken: [id], raadt: [{id, r}]
 */
export function samenVan(mijn, ander, kijk = {}) {
  const m = new Map(mijn.map(f => [f.id, f.r])), a = new Map(ander.map(f => [f.id, f.r]));
  const beide = [...m.keys()].filter(id => a.has(id)), paren = beide.filter(id => m.get(id) && a.get(id)).map(id => ({ id, jij: m.get(id), ander: a.get(id) }));
  const verschil = p => Math.abs(p.jij - p.ander), hoog = p => p.jij + p.ander, van = new Set(kijk.ander || []);
  return {
    jij: m.size - beide.length, allebei: beide.length, ander: a.size - beide.length,
    botsen: paren.filter(p => verschil(p) >= BOTST).sort((x, y) => verschil(y) - verschil(x) || hoog(y) - hoog(x)).slice(0, PAREN),
    eens: paren.filter(p => verschil(p) <= EENS).sort((x, y) => hoog(y) - hoog(x)).slice(0, PAREN),
    kijken: (kijk.mijn || []).filter(id => van.has(id) && !m.has(id) && !a.has(id)).slice(0, SAMEN),
    raadt: ander.filter(f => !f.custom && f.r >= AANRADER && !m.has(f.id)).sort((x, y) => y.r - x.r).slice(0, RAADT).map(f => ({ id: f.id, r: f.r }))
  };
}

/** Plek van een cijfer op de lijn van 0,5 tot 5 sterren, in procenten. */
export const opLijn = r => Math.max(0, Math.min(100, (r - 10) / .9));

// ---------- de twee cirkels ----------
export const BREED = 390;
const TEKENING = 366, MAX_STRAAL = 134, RAND = 4, SMAL = 84;
/** Oppervlak dat twee cirkels delen als hun middelpunten d uit elkaar liggen. */
function gedeeld(r, s, d) {
  if (d >= r + s) return 0;
  if (d <= Math.abs(r - s)) return Math.PI * Math.min(r, s) ** 2;
  const a = Math.acos((d * d + r * r - s * s) / (2 * d * r)), b = Math.acos((d * d + s * s - r * r) / (2 * d * s));
  return r * r * (a - Math.sin(2 * a) / 2) + s * s * (b - Math.sin(2 * b) / 2);
}
/**
 * De maten van de tekening: het oppervlak van elk deel klopt met het aantal films. {jij, allebei, ander} zoals uit samenVan.
 * → null als een van beiden nog niets zag, anders {hoog, y, a: {x, r}, b: {x, r}, lens: {x, y1, y2} | 'a' | 'b' | null (raken elkaar
 *   net; 'a' en 'b' = die cirkel ligt helemaal in de andere), delen: {jij, allebei, ander}: {n, x, breed, binnen}}
 */
export function cirkels({ jij, allebei, ander }) {
  const r0 = Math.sqrt(jij + allebei), s0 = Math.sqrt(ander + allebei);
  if (!r0 || !s0) return null;
  let d0 = r0 + s0;
  if (allebei) {
    let laag = Math.abs(r0 - s0), hoog = d0;
    for (let i = 0; i < 50; i++) { d0 = (laag + hoog) / 2; if (gedeeld(r0, s0, d0) > Math.PI * allebei) laag = d0; else hoog = d0 }
    if (!jij || !ander) d0 = Math.abs(r0 - s0);
  }
  const links = Math.min(-r0, d0 - s0), rechts = Math.max(r0, d0 + s0), k = Math.min(TEKENING / (rechts - links), MAX_STRAAL / Math.max(r0, s0));
  const r = r0 * k, s = s0 * k, d = d0 * k, x0 = (BREED - (rechts - links) * k) / 2 - links * k, hoog = Math.round(2 * Math.max(r, s) + 2 * RAND), y = hoog / 2;
  const a = { x: x0, r }, b = { x: x0 + d, r: s };
  let lens = null;
  if (allebei && !ander) lens = 'b'; else if (allebei && !jij) lens = 'a';
  else if (allebei) { const h = (d * d + r * r - s * s) / (2 * d), v = Math.sqrt(Math.max(0, r * r - h * h)); lens = { x: a.x + h, y1: y - v, y2: y + v } }
  const van = Math.max(a.x - r, b.x - s), tot = Math.min(a.x + r, b.x + s);   // het gedeelde stuk op de middellijn
  const deel = (n, x1, x2) => ({ n, x: (x1 + x2) / 2, breed: x2 - x1, binnen: n > 0 && x2 - x1 >= Math.max(SMAL, String(n).length * 26) });
  return { hoog, y, a, b, lens, delen: {
    jij: deel(jij, a.x - r, allebei ? van : a.x + r), allebei: deel(allebei, van, tot), ander: deel(ander, allebei ? tot : b.x - s, b.x + s) } };
}
