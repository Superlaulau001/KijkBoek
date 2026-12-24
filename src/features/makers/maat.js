// Rekenwerk voor de foto's van een maker, zonder scherm. Welk stuk van de foto gebruiken we, en hoe groot wordt het?
// Een vak om te schuiven is {x, y, b}: links, boven en breedte als deel (0–1) van de foto. De hoogte volgt uit de vorm.

/** Wat Ontdek nodig heeft, in beeldpunten. foto: de hele foto bovenaan (minstens zo groot). klein: het gezicht in de lijst. film: een beeld uit de film. */
export const MAAT = { foto: { b: 1170, h: 1740 }, klein: { b: 360, h: 459 }, film: { b: 1200, h: 675 } };
const VORM = MAAT.klein.b / MAAT.klein.h, BREEDST = 3 / 4;   // BREEDST: de hele foto wordt nooit breder dan zo, want Ontdek toont hem staand
const klem = (n, min, max) => Math.min(max, Math.max(min, n));

/** Het grootste en het kleinste vak dat in deze foto past. Kleiner dan 360 beeldpunten wordt vaag, dus dat kan alleen als de foto zelf zo klein is. */
export const grootste = f => Math.min(1, f.h * VORM / f.b);
export const kleinste = f => Math.min(grootste(f), Math.max(grootste(f) * .2, MAAT.klein.b / f.b));
export const vakHoog = (vak, f) => vak.b * f.b / VORM / f.h;
/** Een vak binnen de foto houden. */
export function binnen(vak, f) {
  const b = klem(vak.b, kleinste(f), grootste(f));
  return { b, x: klem(vak.x, 0, 1 - b), y: klem(vak.y, 0, Math.max(0, 1 - vakHoog({ b }, f))) };
}
/** Waar het vak begint: in het midden, bijna bovenaan. Daar zit een gezicht meestal. */
export const beginVak = f => { const b = Math.max(kleinste(f), grootste(f) * .7); return binnen({ b, x: (1 - b) / 2, y: .08 }, f) };
/** Groter of kleiner, met het midden op dezelfde plek. */
export const maakGroot = (vak, b, f) => { const n = klem(b, kleinste(f), grootste(f)); return binnen({ b: n, x: vak.x + (vak.b - n) / 2, y: vak.y + (vakHoog(vak, f) - vakHoog({ b: n }, f)) / 2 }, f) };

const heel = v => Object.fromEntries(Object.entries(v).map(([k, n]) => [k, Math.round(n)]));
/** Het gezicht, in beeldpunten van de foto. */
export const gezichtStuk = (vak, f) => heel({ x: vak.x * f.b, y: vak.y * f.h, b: vak.b * f.b, h: vakHoog(vak, f) * f.h });
/** De hele foto. Ligt hij, dan een staand stuk met het gezicht in het midden. → {stuk, maat}: nooit groter dan nodig, en nooit opgeblazen. */
export function fotoStuk(vak, f) {
  const b = Math.min(f.b, f.h * BREEDST), x = klem((vak.x + vak.b / 2) * f.b - b / 2, 0, f.b - b), schaal = Math.min(1, Math.max(MAAT.foto.b / b, MAAT.foto.h / f.h));
  return { stuk: heel({ x, y: 0, b, h: f.h }), maat: heel({ b: b * schaal, h: f.h * schaal }) };
}
/** Het midden van een beeld uit de film, in 16:9. Een klein beeld blijft klein. */
export function filmStuk(f) {
  const vorm = MAAT.film.b / MAAT.film.h, b = Math.min(f.b, f.h * vorm), h = b / vorm, schaal = Math.min(1, MAAT.film.b / b);
  return { stuk: heel({ x: (f.b - b) / 2, y: (f.h - h) / 2, b, h }), maat: heel({ b: b * schaal, h: h * schaal }) };
}
/** Is de foto kleiner dan Ontdek hem laat zien? Dan wordt hij op een groot scherm vaag. */
export const teKlein = (soort, f) => { const { maat } = soort === 'film' ? filmStuk(f) : fotoStuk(beginVak(f), f), wil = MAAT[soort]; return maat.b < wil.b * .8 || maat.h < wil.h * .8 };
