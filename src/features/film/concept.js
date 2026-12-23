// Een nieuwe kijkbeurt die je half invulde. Ging het filmscherm dicht (veeg, tabbalk, terug) of sloot iOS de app af, dan staat hij er
// de volgende keer nog. Opslaan en Annuleren ruimen hem op, uitloggen en 'Alles wissen' ook. Hij blijft op dit toestel: de sync stuurt
// hem niet mee.
import { cacheGet, cacheSet, cacheDel } from '../../core/cache.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { store } from '../../core/store/index.js';
import { opAchtergrond } from '../../core/levensloop.js';

const SLEUTEL = 'kb-concept', HOOGUIT = 20;
const open = new Map();   // film → wat er ingevuld wordt: het filmscherm zelf, dus altijd de laatste stand
const sleutel = id => `${onthoudenAccount()?.id || ''}:${id}`;   // per account: wie hierna inlogt, krijgt hem nooit te zien
/** Alleen de invoer (ook om hem opzij te zetten terwijl je een andere kijkbeurt aanpast). */
const kopie = ({ rt, date, rev, openbaar, begin }) => ({ rt, date, rev, openbaar, begin });
/** Is er iets ingevuld? Een cijfer en een datum staan er al bij het openen (begin). */
const gevuld = h => !!(h.rev.trim() || h.rt !== h.begin?.rt || h.date !== h.begin?.date);
const lees = () => { const v = cacheGet(SLEUTEL, []); return new Map(Array.isArray(v) ? v.filter(x => Array.isArray(x) && typeof x[1]?.rev === 'string') : []) };
const schrijf = m => (m.size ? cacheSet(SLEUTEL, [...m].slice(-HOOGUIT)) : cacheDel(SLEUTEL));

/** Op filmscherm c vul je nu een nieuwe kijkbeurt in. */
export function volgConcept(c) { open.set(sleutel(c.f.id), c) }
/** Je gaat op dit scherm iets anders doen (een andere kijkbeurt aanpassen): wat je al invulde even apart. */
export function parkeerConcept(c) { const k = sleutel(c.f.id); if (open.get(k) !== c) return; if (gevuld(c)) open.set(k, kopie(c)); else open.delete(k) }
/** Opgeslagen of geannuleerd: weg ermee. */
export function vergeetConcept(c) {
  const k = sleutel(c.f.id); if (open.get(k) !== c) return;
  open.delete(k); const m = lees(); if (m.delete(k)) schrijf(m);
}
/** Wat je eerder half invulde voor de film van scherm c, of null. */
export function conceptVan(c) {
  const k = sleutel(c.f.id), h = open.get(k) || lees().get(k);
  return h && h !== c && !h.bezig && gevuld(h) ? h : null;
}

/** De app gaat naar de achtergrond: iOS kan hem daar afsluiten, dus nu op het toestel zetten. */
export function bewaarConcepten() {
  if (!open.size) return;
  const m = lees(); for (const [k, h] of open) { m.delete(k); if (gevuld(h)) m.set(k, kopie(h)) }
  schrijf(m);
}
opAchtergrond(bewaarConcepten);
store.subscribe(e => {
  if (e.type === 'wis') { open.clear(); cacheDel(SLEUTEL) }
  if (e.type === 'weg') schrijf(new Map([...lees()].filter(([k]) => !e.accounts.includes(k.split(':')[0]))));   // hun films zijn van dit toestel gehaald
});
