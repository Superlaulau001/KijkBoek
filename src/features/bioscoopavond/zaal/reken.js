// Kleine rekenhulpjes voor beweging en licht.
export const klem = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** Van a naar b, met t van 0 tot 1. */
export const meng = (a, b, t) => a + (b - a) * t;
/** Van 0 naar 1, met een zacht begin en einde. */
export const zacht = x => { x = klem(x); return x * x * (3 - 2 * x) };
/** Idem, maar met een langere aanloop: voor de camera. */
export const vloeiend = x => { x = klem(x); return x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2 };
