// De maten van de bioscoopzaal (De loges), in meters: x = opzij met 0 in het midden, y = omhoog, z = naar achteren. Het doek hangt op z = 0.
// De plaatjes in beelden/ zijn met precies deze maten berekend. Verander je hier iets, dan past het niet meer op elkaar.

/** half = halve breedte, hoog = tot het plafond, toneel = hoogte van het toneel, lijst = de voorwand, rand = tot waar het toneel loopt, achter = de achterwand. */
export const ZAAL = { half: 5.9, hoog: 8.5, toneel: .95, lijst: .9, rand: 1.96, achter: 18.3 };

/** De vloer loopt vanaf hier omhoog, zodat iedereen over de rij voor zich heen kijkt. */
export const HELLING = 3.6;
export const vloer = z => Math.max(0, (z - HELLING) * .115);

export const RIJEN = 9;
/** Rij r, met 0 vooraan. */
export const rij = r => { const z = 4.5 + r * .98; return { z, y: vloer(z), stoelen: r % 2 ? 18 : 17 } };
/** De rijen lopen een beetje rond: aan de zijkant staat een stoel iets naar voren. */
export const bocht = x => .013 * x * x;
/** Waar stoel i van rij r staat, en hoe ver hij naar het midden gedraaid is. */
export function stoelplek(r, i) {
  const R = rij(r), x = (i - (R.stoelen - 1) / 2) * .57;
  return { x, y: R.y, z: R.z - bocht(x), draai: Math.atan(.026 * x) };
}

/** Eén helft van het gordijn: half = breedte, y0 en y1 = onder en boven, stapel = hoe breed hij opgeschoven is. Zie gordijn.js. */
export const GORDIJN = { half: 5.05, y0: ZAAL.toneel + .05, y1: 6.5, z: .2, plooien: 21, stapel: .98, diepte: .078 };
/** Zoveel seconden duurt het openschuiven. */
export const DUUR = 6.2;

/** Het doek (16:9), y = de hoogte van het midden. */
export const DOEK = { b: 7.8, h: 7.8 * 9 / 16, y: 3.42, z: -.12 };
/** Waar de tekst op het dichte gordijn valt: links, rechts, boven, onder. */
export const TEKSTVLAK = [-3.5, 3.5, 5, 2];

/** Hoe sterk het zaallicht, het voetlicht en het licht van het doek meetellen, de belichting van het hele beeld, en hoe donker de plooien zijn. */
export const LICHT = { zaal: 1, voet: 4.2, doek: 1.1, belichting: 1.2, tint: [1.02, 1, .95], plooien: .4, waas: .8, rand: .34 };
