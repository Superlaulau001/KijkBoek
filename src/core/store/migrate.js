// Eenmalige omzetting van de oude opslag (v2) naar records (v3). Pure functies, zonder opslag:
// local.js leest de oude gegevens, maakt eerst de snapshot en schrijft daarna wat hier uitkomt.
import {
  nieuwId, isUuid, filmRecord, logRecord, lijstRecord, voorkeurRecord,
  aangemaaktFilm, aangemaaktLog, meta
} from './records.js';
import { toStep } from '../format.js';

const isDoc = d => d && typeof d === 'object' && typeof d.key === 'string' && d.key && d.id != null;

/** Leest de v2-voorkeuren met `lees(sleutel)` (geeft de waarde of null). */
export function leesV2Prefs(lees, sleutels) {
  const out = {};
  for (const [naam, sleutel] of Object.entries(sleutels)) out[naam] = lees(sleutel);
  return out;
}

/** Zijn er v2-gegevens om om te zetten? */
export const heeftV2 = v2 => (v2.films || []).length > 0 || ['lijsten', 'mensen', 'diensten', 'swipeNee'].some(k => v2[k] != null);

/** De snapshot `kb-voor-v3`: alle v2-gegevens in de vorm van een backup (versie 2). */
export const snapshotVan = (v2, ts) => JSON.stringify({
  app: 'KijkBoek', versie: 2, gemaakt: ts, films: v2.films || [], lijsten: v2.lijsten ?? null,
  mensen: v2.mensen ?? null, diensten: v2.diensten ?? null, swipeNee: v2.swipeNee ?? null
});

/**
 * v2 → v3. `v2` = {films: [filmdocumenten], lijsten, mensen, diensten, swipeNee}.
 * → {films_v3, logs, lists, prefs}: arrays met records. Alles krijgt dirty = 1 (nog nooit gesynchroniseerd).
 * Dubbele films (zelfde key) kunnen alleen in de reserve-opslag voorkomen: dan wint de nieuwste (upd).
 */
export function migreerV2(v2, { user_id, ts }) {
  const ster = r => (r ? toStep(r) : null);   // heel oude gegevens: cijfers 1–100 → stappen van 2 (was de herstelactie starsOnce)
  const out = { films_v3: [], logs: [], lists: [], prefs: [] };

  const perKey = new Map();
  for (const d of v2.films || []) {
    if (!isDoc(d)) continue;
    const ex = perKey.get(d.key);
    if (!ex || (d.upd || 0) > (ex.upd || 0)) perKey.set(d.key, d);
  }
  const logIds = new Set();
  for (let d of perKey.values()) {
    const logs = (Array.isArray(d.logs) ? d.logs : []).filter(l => l && typeof l === 'object').map(l => ({ ...l, r: ster(l.r) }));
    d = { ...d, rating: ster(d.rating) };
    out.films_v3.push(filmRecord({ ...d, logs }, nieuwId(), meta(user_id, aangemaaktFilm({ ...d, logs }, ts), ts)));
    for (const l of logs) {
      const id = isUuid(l.id) && !logIds.has(l.id) ? l.id : nieuwId(); logIds.add(id);
      out.logs.push(logRecord({ ...l, id }, d.key, meta(user_id, aangemaaktLog(l, ts), ts)));
    }
  }

  for (const L of Array.isArray(v2.lijsten) ? v2.lijsten : []) {
    if (!L || typeof L !== 'object' || !L.name || !Array.isArray(L.items)) continue;
    out.lists.push(lijstRecord({ ...L }, null, user_id, ts));
  }

  for (const naam of ['mensen', 'diensten', 'swipeNee']) {
    if (v2[naam] != null) out.prefs.push(voorkeurRecord(naam, v2[naam], null, user_id, ts));
  }
  return out;
}

/** Aantal records dat het omzetten opleverde (of zou opleveren): {films, logs, lists}. */
export const aantallenVan = recs => ({ films: recs.films_v3.length, logs: recs.logs.length, lists: recs.lists.length });
