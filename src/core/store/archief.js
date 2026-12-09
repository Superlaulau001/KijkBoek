// Het v2-archief (oude store 'films' en de oude kb-*-sleutels) blijft na het omzetten nog 30 dagen staan,
// als vangnet voor het geval het omzetten bij iemand fout ging. Daarna ruimt local.onderhoudArchief() het op,
// maar alleen als v3 minstens zoveel records heeft als het omzetten opleverde (kb-v3-sinds). Pure functie.
import { ARCHIEF_DAGEN } from './schema.js';

const getal = x => (Number.isFinite(x) && x >= 0 ? x : null);

/**
 * sinds: {at, films, logs, lists} uit kb-v3-sinds; nu: aantallen in v3 (zacht verwijderde meegeteld).
 * → 'wachten' (nog geen 30 dagen) | 'opruimen' | 'te-weinig' (v3 heeft minder records: niet opruimen) | 'onbekend' (kapotte gegevens)
 */
export function archiefBesluit(sinds, nuAantal, nu = Date.now()) {
  if (!sinds || !getal(sinds.at)) return 'onbekend';
  if (nu - sinds.at < ARCHIEF_DAGEN * 864e5) return 'wachten';
  for (const k of ['films', 'logs', 'lists']) {
    if (getal(sinds[k]) === null) return 'onbekend';
    if ((nuAantal[k] || 0) < sinds[k]) return 'te-weinig';
  }
  return 'opruimen';
}
