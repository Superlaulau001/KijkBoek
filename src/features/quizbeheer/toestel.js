// Wat Laurens klaarzette en nog niet op de server staat: vragen (vragen.js) en films (films.js), per account en week. Het blijft op dit toestel tot het daar
// is, ook als iOS de app afsluit. index.js laadt dit altijd mee: ook zonder de rest van het beheer moet de app weten of er nog iets wacht.
import { cacheDel, cacheGet, cacheSet } from '../../core/cache.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { store } from '../../core/store/index.js';

const LADE = { vragen: 'kb-quizvragen', films: 'kb-quizfilms' }, LADES = Object.keys(LADE), BEWAAR = 60 * 864e5;
const lees = lade => cacheGet(LADE[lade], {}), leg = (lade, m) => (Object.keys(m).length ? cacheSet(LADE[lade], m) : cacheDel(LADE[lade]));

/** 'account:week'. Zonder week: waar alles van wie nu is ingelogd mee begint. */
export const sleutel = (quiz = '') => `${onthoudenAccount()?.id || ''}:${quiz}`;
export const vanToestel = (lade, k) => lees(lade)[k] || null;
/** rij = [[sleutel, wat er moet blijven staan, of niets]]. In dat 'wat': n = zoveel wijzigingen heeft de server nog niet, en mee = er zit iets bij wat er nu heen
 *  kan (een halve vraag moet eerst af). Na twee maanden gaat het hoe dan ook weg. */
export function naarToestel(lade, rij) {
  const m = lees(lade), jong = Date.now() - BEWAAR; for (const k of Object.keys(m)) if (!(m[k].op > jong)) delete m[k];
  for (const [k, wat] of rij) if (wat) m[k] = { ...wat, op: Date.now() }; else delete m[k];
  leg(lade, m);
}
const vanMij = lade => Object.entries(lees(lade)).filter(([k]) => k.startsWith(sleutel()));
/** Zoveel wijzigingen staan alleen op dit toestel. Log je uit, dan ben je die kwijt. */
export const nogHier = () => LADES.flatMap(vanMij).reduce((n, [, wat]) => n + (wat.n ?? 1), 0);
export const kanMee = () => LADES.flatMap(vanMij).some(([, wat]) => wat.mee ?? true);
/** Alle weken waar hier nog iets van staat: op het toestel, of in het geheugen (een Map met dezelfde sleutels). */
export function wekenHier(lade, geheugen = new Map()) {
  const mijn = sleutel(), alle = new Set([...geheugen.keys(), ...Object.keys(lees(lade))]);
  return [...alle].filter(k => k.startsWith(mijn)).map(k => k.slice(mijn.length));
}
/** Een account gaat van dit toestel: alleen wat van dat account is gaat weg. Is er geen account bij, dan is echt alles gewist. */
store.subscribe(e => {
  if (e.type === 'wis' && !e.account) LADES.forEach(lade => leg(lade, {}));
  const weg = e.type === 'wis' ? [e.account] : e.type === 'weg' ? e.accounts : []; if (!weg.length) return;
  for (const lade of LADES) { const m = lees(lade); for (const k of Object.keys(m)) if (weg.includes(k.split(':')[0])) delete m[k]; leg(lade, m) }
});
