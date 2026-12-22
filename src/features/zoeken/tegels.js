// De kleurvakken onder 'Waar heb je zin in?': welke kleur en welke poster elk vak krijgt.
// De posters komen uit de lijsten die Zoeken toch al ophaalt (logic.js, voorlaadSuggesties); geen extra vragen.
import { cacheSet } from '../../core/cache.js';
import { tmdbCacheGet } from '../../core/tmdb/bewaar.js';

const SLEUTEL = 'kb-t-zoek-tegels';
// Welke gewone kleur het meest op die van de feestdag lijkt: die doet dan niet mee, anders staan er twee bijna gelijke vakken.
const LIJKT_OP = { kerst: 2, halloween: 6, oudnieuw: 8, pasen: 1, valentijn: 3 };

/** Kleur per vak: 1 t/m 8 in vaste volgorde, of met een feestdag die kleur vooraan. */
export function kleuren(feest, n = 8) {
  const k = Array.from({ length: n }, (_, i) => i + 1);
  if (!feest) return k;
  const weg = LIJKT_OP[feest] || 1;
  return [feest, ...k.slice(1).map(x => (x === weg ? 1 : x))];
}

/**
 * Poster per vak: de eerste uit zijn lijst die nog op geen ander vak staat. lijsten = per vak de posterpaden (of niets);
 * alvast = wat er al stond, dat blijft staan (anders wisselen de posters tijdens de week).
 */
export function kiesPosters(lijsten, alvast = []) {
  const op = new Set(alvast.filter(Boolean));
  return lijsten.map((l, i) => {
    if (alvast[i]) return alvast[i];
    const p = (l || []).find(x => x && !op.has(x)) || '';
    if (p) op.add(p);
    return p;
  });
}

let nu = null;   // {s: welke vakken, p: posters}
/** De posters bij deze vakken (s = sleutel van de week); leeg als ze er nog niet zijn. */
export function posters(s) {
  if (nu && nu.s === s) return nu.p;
  const v = tmdbCacheGet(SLEUTEL);
  nu = { s, p: v && v.s === s && Array.isArray(v.p) ? v.p : [] };
  return nu.p;
}
/** Nieuwe lijsten binnen: kiezen en bewaren. Geeft true als er iets veranderde. */
export function zetPosters(s, lijsten) {
  const oud = posters(s), p = kiesPosters(lijsten, oud);
  if (p.every((x, i) => x === (oud[i] || ''))) return false;
  nu = { s, p }; cacheSet(SLEUTEL, { at: Date.now(), s, p });
  return true;
}
