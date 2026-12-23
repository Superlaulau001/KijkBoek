// Bij de start, als IndexedDB het doet (store/index.js, init). Twee dingen die maar zelden nodig zijn:
// - De vorige keer deed hij het niet, en bewaarde de app in de reserve (localStorage, zie local.js). Wat daar nog niet verstuurd was, gaat
//   nu alsnog mee; daarna is de reserve weer leeg. Wat al verstuurd was, komt van de server (eigen cursors, zie accountopslag.js).
// - De database is net opnieuw gemaakt (WebKit gooide hem weg), maar de cursors van de sync staan er nog. Die kloppen dan niet meer: zonder
//   dit haalde de sync alleen op wat nieuwer is, en bleven je andere films weg.
import { VOLGORDE, SLEUTEL } from './servervorm.js';
import { voorkeurSamen } from './samenvoegen.js';
import { vergeetCursors, heeftReserveCursors, wisReserveCursors } from './accountopslag.js';
import { nu } from './records.js';

const nieuwste = (a, b) => ((a.updated_at || '') > (b.updated_at || '') ? a : b);
const zelfdeKijkbeurt = (a, b) => a.film_key === b.film_key && !!a.d && a.d === b.d && (a.r ?? null) === (b.r ?? null) && (!a.rev || a.rev === b.rev);

/** Dezelfde film of voorkeur, maar los van elkaar gemaakt: in de reserve begon je met een lege app. Alleen wat je daar invulde telt, dus
 *  'geen cijfer' of 'niet op de kijklijst' haalt hier niets weg. Het id van het toestel blijft (dat kent de server misschien al). */
function losSamen(store, r, t, ts) {
  if (r.deleted_at) return null;
  if (t.deleted_at) return { ...r, id: t.id, created_at: t.created_at, updated_at: ts };
  if (store === 'prefs') return { ...voorkeurSamen(r, t), updated_at: ts, dirty: 1 };
  const gevuld = Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null && v !== undefined && v !== false && v !== ''));
  return { ...t, ...gevuld, id: t.id, created_at: t.created_at, updated_at: ts, dirty: 1 };
}

/** Wat er van de reserve op het toestel moet komen. Puur. reserve en toestel: {store: [records]} → {store: [records]} */
export function uitReserve(reserve, toestel, ts = nu()) {
  const uit = {};
  for (const s of VOLGORDE) {
    const hier = toestel[s] || [], opId = new Map(hier.map(x => [x.id, x])), k = SLEUTEL[s];
    uit[s] = (reserve[s] || []).filter(r => r.dirty).map(r => {
      const zelfde = opId.get(r.id); if (zelfde) return nieuwste(r, zelfde) === r ? r : null;
      const ander = k && hier.find(x => x.user_id === r.user_id && x[k] === r[k]); if (ander) return losSamen(s, r, ander, ts);
      return s === 'logs' && hier.some(x => !x.deleted_at && x.user_id === r.user_id && zelfdeKijkbeurt(r, x)) ? null : r;
    }).filter(Boolean);
  }
  return uit;
}

/** Aanroepen na het openen, vóór het laden. local = store/local.js. */
export async function naOpenen(local) {
  if (local.isNieuw()) vergeetCursors();
  const reserve = local.leesReserve(); if (!reserve) return;
  // Een reserve van versie 13.18 of ouder schoof de cursor van IndexedDB mee op: wat daar toen binnenkwam, mist hier. Dan één keer alles ophalen.
  if (!heeftReserveCursors()) vergeetCursors();
  if (VOLGORDE.some(s => reserve[s].some(r => r.dirty))) {
    const toestel = {}; for (const s of VOLGORDE) toestel[s] = await local.alleRecords(s);
    await local.schrijf(uitReserve(reserve, toestel));
  }
  local.wisReserve(); wisReserveCursors();   // pas als alles op het toestel staat
}
