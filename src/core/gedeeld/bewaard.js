// Wat er van Vrienden en de chat op het toestel blijft, per account. Alleen dit bestand bewaart daar iets van; de rest staat alleen in het geheugen.
// 1. Je eigen berichten die nog niet verstuurd zijn (kb-post-<account>). Sluit je de app zonder internet, dan gaan ze de volgende keer alsnog weg. Elk bericht
//    heeft al een vast id, dus twee keer versturen geeft nooit een dubbel.
// 2. De laatst bekende lijsten: vrienden, gesprekken en activiteiten (kb-soc-<deel>-<account>). Zonder verbinding zie je die, met de melding dat bijwerken niet lukte.
//    Ze gelden nooit als vers: de app haalt ze altijd opnieuw op zodra dat kan.
// Allebei hooguit 30 dagen, en weg als je uitlogt of je account verwijdert (core/sessie.js). Raakte je alleen je sessie kwijt, dan blijven ze: je kunt zo weer inloggen.
import { cacheDel, cacheGet, cacheKeys, cacheSet } from '../cache.js';
import { onthoudenAccount } from '../auth/index.js';

export const BEWAAR_MS = 30 * 864e5;
const POST = 'kb-post-', SOC = 'kb-soc-', wie = () => onthoudenAccount()?.id || null;

// ---------- de laatst bekende lijsten ----------
/** deel: 'vrienden' | 'gesprekken' | 'activiteit' | 'naam' en 'heet' (je eigen gebruikersnaam en naam) | 'pas' (je filmpas, zolang die nog niet op de server staat:
 *  features/filmpas/maken.js). Zonder account gebeurt er niets. data = null: weg ermee. */
export function bewaar(deel, data, nu = Date.now()) { const a = wie(), k = `${SOC}${deel}-${a}`; if (a) { if (data == null) cacheDel(k); else cacheSet(k, { at: nu, data }) } }
/** Wat we het laatst wisten, of undefined. */
export function bewaard(deel, nu = Date.now()) {
  const a = wie(), k = `${SOC}${deel}-${a}`, v = a && cacheGet(k); if (!v) return undefined;
  if (!(Math.abs(nu - v.at) < BEWAAR_MS)) { cacheDel(k); return undefined }
  return v.data ?? undefined;
}

// ---------- berichten die nog weg moeten ----------
const lees = a => { const v = cacheGet(POST + a, {}); return v && typeof v === 'object' ? v : {} };
/** Eerst opnieuw lezen: een ander tabblad kan er intussen iets bij hebben gezet. */
function pas(fn) {
  const a = wie(); if (!a) return;
  const al = lees(a); if (fn(al) === false) return;
  if (Object.keys(al).length) cacheSet(POST + a, al); else cacheDel(POST + a);
}
/** b = {id, tekst, filmId, moment, fout, met, wil}, of {id, moment, weg: true}: weggehaald, maar misschien stond het al op de server. met = {gebruikersnaam, weergavenaam}
 *  van de ander (null bij een groep). wil = toen tikte je zelf op 'Opnieuw sturen'. */
export const bewaarPost = (gesprek, { id, tekst = '', filmId = null, moment, fout = null, met = null, wil = null, weg = false }) => pas(al => { al[id] = weg ? { gesprek, moment, weg } : { gesprek, tekst, filmId, moment, fout, ...(met && { met }), ...(wil && { wil }) } });
/** Het staat op de server, of hoeft niet meer. */
export const vergeetPost = id => pas(al => (id in al ? void delete al[id] : false));
/** Alles van dit account, oudste eerst: [{id, gesprek, …}]. Wat te oud is, gaat meteen weg. */
export function post(nu = Date.now()) {
  const a = wie(); if (!a) return [];
  const l = Object.entries(lees(a)).map(([id, b]) => ({ id, ...b })).filter(b => b.gesprek), oud = l.filter(b => !(nu - b.moment < BEWAAR_MS));
  oud.forEach(b => vergeetPost(b.id));
  return l.filter(b => !oud.includes(b)).sort((x, y) => x.moment - y.moment);
}

// ---------- weg ----------
/** Uitgelogd of account verwijderd: alles van dit account. */
export function wisBewaard(account) { if (account) for (const k of [...cacheKeys(SOC), POST + account]) if (k.endsWith('-' + account)) cacheDel(k) }
/** Er is iemand anders ingelogd: van anderen de lijsten weg. Berichten die nog niet verstuurd zijn, blijven net als niet-verstuurde films tot ze te oud zijn. */
export function wisBewaardVanAnderen(account, nu = Date.now()) {
  for (const k of cacheKeys(SOC)) if (!k.endsWith('-' + account)) cacheDel(k);
  for (const k of cacheKeys(POST)) if (k !== POST + account && !Object.values(cacheGet(k, {})).some(b => nu - b.moment < BEWAAR_MS)) cacheDel(k);
}
