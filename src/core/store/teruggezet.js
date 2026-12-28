// De database van de server is teruggezet naar een backup (docs/terugzetten.md). Hij is dan kwijt wat er tussen `van` (de backup) en `tot` (het
// terugzetten) bij kwam, terwijl dat hier als 'verstuurd' staat. Alles uit dat stuk gaat één keer opnieuw omhoog, ook wat je toen weghaalde.
// Alleen sync.js en onderhoud.js gebruiken dit.
import { VOLGORDE } from './servervorm.js';

/** De rij 'teruggezet' uit app_vlaggen ({waarde: tijd van de backup, at}) → {van, tot} in servertijd, of null. Is de tijd niet te lezen, dan telt
 *  alles tot `tot`: te veel opnieuw versturen kan geen kwaad, te weinig is voorgoed weg. */
export function stuk(rij) {
  if (!rij || rij.aan !== true || !rij.at) return null;
  const van = Date.parse(rij.waarde);
  return { van: Number.isNaN(van) ? '' : new Date(van).toISOString(), tot: rij.at };
}

/** Het stuk dat dit toestel van een account nog niet opnieuw verstuurde, of null. */
export function nogOpen(rij, cursors) {
  const g = stuk(rij);
  return g && g.tot > ((cursors.get('teruggezet') || {}).at || '') ? g : null;
}
/** o = server.overzicht(), als dat net gevraagd is. */
export const gat = async ({ server, cursors }, o) => (o ? nogOpen(o.teruggezet, cursors) : server.teruggezet ? nogOpen(await server.teruggezet(), cursors) : null);
/** Hoort dit record bij wat de server kwijt kan zijn? (servertijden zijn als tekst te vergelijken) */
export const inGat = (r, g) => !!g && !r.dirty && r.updated_at > g.van && r.updated_at <= g.tot;
/** Wanneer veranderde je een film of lijst voor het laatst, of haalde je iets weg (klok van het toestel)? Een kijkbeurt en een voorkeur weten dat niet: 0. */
const moment = r => Math.max(r.upd || 0, Date.parse(r.deleted_at) || 0);
/** Een ander toestel stuurde zijn versie (binnen) al opnieuw, dus die lijkt nieuwer. Is wat hier staat (l) van later, dan blijft dat en gaat het zelf omhoog. */
export const hierLater = (l, binnen, g) => inGat(l, g) && moment(l) > moment(binnen);

/** Na het ophalen: wat hier dan nog uit dat stuk is, heeft de server niet (meer). → hoeveel records opnieuw moeten */
export async function opnieuwVersturen({ lokaal, cursors }, g) {
  let n = 0;
  await lokaal.rij(async () => {
    const schrijf = {}; n = 0;
    for (const s of VOLGORDE) { schrijf[s] = (await lokaal.alle(s)).filter(r => inGat(r, g)).map(r => ({ ...r, dirty: 1 })); n += schrijf[s].length }
    if (n) await lokaal.wissel({ schrijf });
  });
  cursors.set('teruggezet', { at: g.tot });
  return n;
}
