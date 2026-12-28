// De volgorde van de films in een lijst. Puur rekenwerk, zonder scherm (test/lijsten-volgorde.test.js).
// 'eerst' = eerst toegevoegd: een nieuwe film komt achteraan (als je niets koos), 'laatst' = laatst toegevoegd, 'cijfer' = jouw cijfer, 'jaar', 'titel', of
// 'eigen' = zoals je ze zelf sleepte: dan telt de volgorde van items. In items zelf staat de nieuwste film vooraan. Dat blijft zo: je vrienden zien de eerste vier.
import { norm, vgl } from '../../core/format.js';

export const VOLGORDES = ['eerst', 'laatst', 'cijfer', 'jaar', 'titel', 'eigen'];
/** De gekozen volgorde van een lijst. Koos je niets, of kent deze app hem niet, dan de gewone; die staat nooit in de lijst zelf (volgVeld). */
export const volgVan = L => (VOLGORDES.includes(L?.volg) ? L.volg : 'eerst');
export const volgVeld = volg => (volg === 'eerst' ? undefined : volg);

const LIDWOORD = /^(the|de|het|een|a|an|la|le|el)\s+/;
const opTitel = s => norm(s || '').replace(LIDWOORD, '');
const zonder = x => x == null || x === '' || x === 0;   // geen cijfer of jaar bekend: achteraan
const groot = f => (a, b) => { const x = f(a), y = f(b); return zonder(x) || zonder(y) ? zonder(x) - zonder(y) : vgl(y, x) };
/** items op volgorde, een nieuwe rij. weet(item) → {cijfer, jaar, titel}. Gelijk is gelijk: dan blijft staan wat er stond. */
export function opVolgorde(items, volg, weet) {
  if (volg === 'eigen') return [...items];
  if (volg === 'laatst' || volg === 'eerst') { const uit = [...items].sort((a, b) => (b.at || 0) - (a.at || 0)); return volg === 'eerst' ? uit.reverse() : uit }   // precies elkaars spiegelbeeld
  const w = new Map(items.map(it => [it, weet(it)])), op = k => it => w.get(it)[k];
  if (volg === 'titel') { const s = new Map(items.map(it => [it, opTitel(w.get(it).titel)])); return [...items].sort((a, b) => zonder(s.get(a)) - zonder(s.get(b)) || vgl(s.get(a), s.get(b))) }
  return [...items].sort(groot(op(volg)));
}

/** Heb je deze films ooit zelf versleept? Dan staan ze niet meer op het moment waarop je ze toevoegde. */
export const isVersleept = items => items.some((it, i) => i > 0 && (it.at || 0) > (items[i - 1].at || 0));
/** items met een nieuwe film erbij. Sleepte je de lijst zelf op volgorde, dan komt hij achteraan; anders vooraan, want daar staat de nieuwste. Zijn tijd is
 *  altijd later dan die van de rest, ook als de klok van een ander apparaat voorloopt: anders stond hij straks toch ergens tussenin. */
export function metErbij(items, volg, it) {
  const nieuw = { ...it, at: Math.max(it.at, ...items.map(x => (x.at || 0) + 1)) }; return volg === 'eigen' || isVersleept(items) ? [...items, nieuw] : [nieuw, ...items];
}

/** Een film van plek `van` naar plek `naar` (vanaf 0), een nieuwe rij. */
export function verplaats(rij, van, naar) {
  const uit = [...rij], [x] = uit.splice(van, 1); if (x !== undefined) uit.splice(Math.max(0, Math.min(uit.length, naar)), 0, x); return uit;
}
/** Boven welke plek je vinger is: y = hoe ver onder de bovenkant van de rijen, hoog = hoe hoog een rij is. */
export const plekBij = (y, hoog, n) => Math.max(0, Math.min(n - 1, Math.floor(y / hoog)));
/** Hoeveel rijen rij i opschuift zolang je de rij van plek `van` boven plek `naar` houdt: -1, 0 of 1. */
export const schuift = (i, van, naar) => (i > van && i <= naar ? -1 : i < van && i >= naar ? 1 : 0);
/** Hoe hard het scherm meerolt als je tegen de rand aan sleept (px per beeld). y = waar je vinger is, tussen boven en onder. */
export function rolt(y, boven, onder, rand = 90, hard = 14) {
  const bij = afstand => Math.min(1, (rand - afstand) / rand) * hard;
  return y - boven < rand ? -bij(y - boven) : onder - y < rand ? bij(onder - y) : 0;
}

/** Wat je net weghaalde blijft nog even op zijn plek staan: onder de film die er toen boven stond. films = [item], weg = [{it, na: id of null}] →
 *  de rijen: [{it, nr: zijn plek, of null als hij weg is}] */
export function metWeg(films, weg) {
  const uit = films.map((it, i) => ({ it, nr: i + 1 }));
  for (const w of weg) uit.splice(w.na == null ? 0 : uit.findIndex(r => String(r.it.id) === String(w.na)) + 1, 0, { it: w.it, nr: null });
  return uit;
}

/** Een film terug in de lijst: achter de laatste film die er toen voor stond en er nog is. toen = de ids van vóór het weghalen. */
export function terugIn(items, it, toen) {
  const zelfde = a => b => String(a) === String(b), voor = toen.slice(0, Math.max(0, toen.findIndex(zelfde(it.id)))).reverse().find(id => items.some(x => zelfde(x.id)(id)));
  const uit = [...items]; uit.splice(voor === undefined ? 0 : items.findIndex(x => zelfde(x.id)(voor)) + 1, 0, it); return uit;
}

/** Kies er een: het liefst een film die je nog niet zag, en niet twee keer dezelfde achter elkaar. films = [{id, gezien}] → een id, of null. */
export function kiesEen(films, vorige = null, toeval = Math.random) {
  const niet = films.filter(f => String(f.id) !== String(vorige)), nieuw = niet.filter(f => !f.gezien), uit = nieuw.length ? nieuw : niet.length ? niet : films;
  return uit.length ? uit[Math.floor(toeval() * uit.length)].id : null;
}
