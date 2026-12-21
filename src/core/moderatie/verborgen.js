// TMDB-reviews die je zelf verbergt ('Verberg', alleen voor jou, alleen op dit toestel). Alleen het id van de review
// en wanneer, onder kb-t-verborgen: zo valt het onder de 6-maandenregel van TMDB (core/tmdb/bewaar.js ruimt de sleutel
// op als hij te oud is; losse ids ouder dan 180 dagen vallen er hier al eerder uit).
import { cacheGet, cacheSet, cacheDel } from '../cache.js';
import { TMDB_PREFIX, MAX_DAGEN, DAG } from '../tmdb/bewaar.js';

const SLEUTEL = TMDB_PREFIX + 'verborgen';
const MAX = 2000;   // nooit eindeloos groeien

function lees(nu) {
  const v = cacheGet(SLEUTEL, null), ids = (v && typeof v.ids === 'object' && v.ids) || {};
  return Object.fromEntries(Object.entries(ids).filter(([, at]) => Number.isFinite(at) && nu - at <= MAX_DAGEN * DAG));
}

/** Heb je deze TMDB-review verborgen? */
export const isVerborgen = (id, nu = Date.now()) => !!id && Object.hasOwn(lees(nu), String(id));

/** Een TMDB-review verbergen (alleen voor jou). */
export function verberg(id, nu = Date.now()) {
  if (!id) return;
  const ids = lees(nu); ids[String(id)] = nu;
  const rest = Object.entries(ids).sort((a, b) => b[1] - a[1]).slice(0, MAX);
  cacheSet(SLEUTEL, { at: nu, ids: Object.fromEntries(rest) });
}

/** Bij uitloggen: wat je verborg hoort bij jou, niet bij het volgende account op dit toestel. */
export const wisVerborgen = () => cacheDel(SLEUTEL);

/** Hoeveel je er nu verborgen hebt. */
export const aantalVerborgen = (nu = Date.now()) => Object.keys(lees(nu)).length;
