// Waar je ogen zijn, en welk stuk van de zaal je dan ziet. Puur rekenwerk (test/bioscoopavond-zaal.test.js).
import { DOEK, stoelplek } from './maten.js';
import { klem, meng } from './reken.js';

/** Voor een staand scherm (een tablet rechtop) zijn er andere plaatjes dan voor een liggend scherm. */
export const schermvorm = (breed, hoog) => (breed / hoog < 1.25 ? 'hoog' : 'breed');

// Drie plekken: bij de deur, op je stoel, en iets dichter bij het doek als de film draait.
// oog = waar je ogen zijn. b en h = zo breed, en minstens zo hoog, is wat je ziet, in meters op het vlak van het doek. m = de hoogte waar je naar kijkt, en
// op = welk deel van het beeld daarboven ligt. Twee waarden bij b: voor een smal en voor een bijna vierkant staand scherm. Twee waarden bij m: voor een
// gewoon en voor een breed venster. Daar kijk je iets lager, anders vallen de namen op de stoelen onder de rand.
const STAND = {
  breed: {
    deur: { oog: [0, 3.3, 12.6], b: 24.4, h: 13, m: 4.2, op: .5 },
    stoel: { oog: [0, 2.72, 10.35], b: 21, h: 12.2, m: [3.12, 2.76], op: .5 },
    film: { oog: [0, 2.74, 9.7], b: 14.8, h: 8.8, m: 3.3, op: .5 }
  },
  hoog: {
    deur: { oog: [0, 3.9, 13.6], b: [15.6, 19.4], h: 0, m: 4.9, op: .42 },
    stoel: { oog: [0, 3.42, 11.55], b: [14.4, 17.6], h: 0, m: 4.6, op: .4 },
    film: { oog: [0, 3.42, 11.1], b: [9.4, 12.6], h: 0, m: 3.9, op: .38 }
  }
};
export function stand(vorm, plek, verhouding) {
  const { oog, b, m, ...rest } = STAND[vorm][plek], kies = (w, van, tot) => (Array.isArray(w) ? meng(...w, klem((verhouding - van) / (tot - van))) : w);
  return { oog: [...oog], b: kies(b, .53, .83), m: kies(m, 1.87, 2.02), ...rest };
}
/** Onderweg van de ene naar de andere plek: e van 0 tot 1. */
export function tussen(van, naar, e) {
  const uit = { oog: van.oog.map((v, i) => meng(v, naar.oog[i], e)) };
  for (const k of ['b', 'h', 'm', 'op']) uit[k] = meng(van[k], naar[k], e);
  return uit;
}

/**
 * De randen van het beeld in meters op het vlak van het doek: [links, rechts, boven, onder]. Nooit buiten het berekende plaatje (vak, ook zo'n rij van vier).
 * breed en hoog = het venster in beeldpunten; links = zoveel daarvan ligt onder het menu. Wat je ziet staat midden in de rest.
 */
export function randen(cam, vak, breed, hoog, links = 0) {
  const a = (breed - links) / hoog, [L, R, T, O] = vak;
  const half = Math.min(Math.max(cam.b / 2 / a, cam.h / 2), (R - L) / 2 / a * .985, (T - O) / 2 * .985);
  let boven = Math.min(cam.m + 2 * half * cam.op, T);
  if (boven - 2 * half < O) boven = O + 2 * half;
  return [-half * a - links * 2 * half / hoog, half * a, boven, boven - 2 * half];
}

/** Een punt in de zaal naar beeldpunten op het scherm. */
export function opScherm([x, y, z], oog, beeld, breed, hoog) {
  const k = oog[2] / (oog[2] - z), [L, R, T, O] = beeld;
  return [(oog[0] + (x - oog[0]) * k - L) / (R - L) * breed, (T - oog[1] - (y - oog[1]) * k) / (T - O) * hoog];
}
/** Kun je de naamplaatjes op deze stoelen ([rij, stoel]) lezen? Op een tablet rechtop zijn ze te klein, en in een heel breed venster vallen ze onder de rand. */
export function leesbaar(plekken, oog, beeld, breed, hoog) {
  return plekken.every(plek => {
    const p = stoelplek(...plek), [[x0, y0], [x1, y1]] = [-.13, .13].map(dx => opScherm([p.x + dx, p.y + .745, p.z], oog, beeld, breed, hoog));   // zo'n plaatje is 26 centimeter breed
    return x1 - x0 > 40 && Math.max(y0, y1) < hoog - 4;
  });
}
/** De plek van het doek op het scherm: [links, boven, breed, hoog]. Je kijkt er recht op, dus het blijft een rechthoek. Precies daar komt de film. */
export function doekplek(oog, beeld, breed, hoog) {
  const [x0, y0] = opScherm([-DOEK.b / 2, DOEK.y + DOEK.h / 2, DOEK.z], oog, beeld, breed, hoog);
  const [x1, y1] = opScherm([DOEK.b / 2, DOEK.y - DOEK.h / 2, DOEK.z], oog, beeld, breed, hoog);
  return [x0, y0, x1 - x0, y1 - y0];
}
