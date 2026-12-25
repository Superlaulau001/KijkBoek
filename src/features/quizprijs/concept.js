// Wat je op het kaartje invult, tot je het verstuurt, en hoe het met versturen staat. Per gesprek en alleen in het geheugen: sluit je het venster, dan staat
// het er nog. Bij uitloggen is het weg. De velden heten hetzelfde als die van de prijs, dus het kaartje in het gesprek tekent ze allebei.
import { isOnline } from '../../core/levensloop.js';
import { prijsBron as bron } from '../quiz/bron.js';
import { KLAAR } from './fouten.js';
import { houdBij, naVersturen, perAccount } from './logic.js';

export const MAX_BIOSCOOP = 80, DAGDELEN = ['middag', 'avond', 'maakt-niet-uit'];
const LEEG = { filmId: null, film2Id: null, bioscoop: '', dag: '', dagdeel: '' };
const concepten = perAccount(() => new Map());   // gesprek → {filmId, film2Id, bioscoop, dag, dagdeel}
const onderweg = perAccount(() => new Map()), BEZIG = 'bezig';   // gesprek → BEZIG, of waarom versturen de laatste keer niet lukte

const prijsVan = gesprek => bron().prijs(gesprek).prijs;
/** Buiten het bereik? → 'vroeg' of 'ver', of '' als de dag kan. Een iPhone laat bij een datumveld soms toch andere dagen toe. */
export const dagMis = (dag, p) => (!dag ? '' : dag < p.eersteDag ? 'vroeg' : dag > p.laatsteDag ? 'ver' : '');

/** Mag je opnieuw invullen, dan begint het met wat er al stond. Een dag die intussen niet meer kan, kies je opnieuw. */
const begin = p => ({ ...LEEG, ...(p && { filmId: p.filmId, film2Id: p.film2Id, bioscoop: p.bioscoop, dagdeel: p.dagdeel || '', dag: p.dag && !dagMis(p.dag, p) ? p.dag : '' }) });
/** Staat er al iets op? */
export const isBegonnen = c => !!(c.filmId || c.film2Id || c.bioscoop.trim() || c.dag || c.dagdeel);
export function conceptVan(gesprek) {
  const m = concepten(), p = prijsVan(gesprek), c = m.get(gesprek); if (c && isBegonnen(c)) return c;
  const nieuw = begin(p); if (p) m.set(gesprek, nieuw); return nieuw;
}
/** Iets invullen. Wat er misging bij het versturen, geldt dan niet meer. */
export function zetIn(gesprek, wat) { Object.assign(conceptVan(gesprek), wat); if (!verzending(gesprek).bezig) onderweg().delete(gesprek) }
/** welke: 1 of 2. Twee keer dezelfde film kan niet: kies je de tweede als eerste, dan is er geen tweede meer. id null haalt hem weg. */
export function kiesFilm(gesprek, welke, id) {
  const c = conceptVan(gesprek); if (welke === 2) { if (id !== c.filmId) zetIn(gesprek, { film2Id: id }); return }
  zetIn(gesprek, { filmId: id, film2Id: c.film2Id === id ? null : c.film2Id });
}

/** Zoals de server hem bewaart: geen lege plekken te veel, en geen onzichtbare tekens (die weigert hij). */
export const netjes = tekst => tekst.replace(/[\p{Cc}\s]+/gu, ' ').trim();
/** Het eerste wat er nog mist, in de volgorde van het kaartje: 'film', 'bioscoop', 'dag', 'vroeg', 'ver' of 'dagdeel'. '' = klaar om te versturen. */
export function mist(c, p) {
  if (!c.filmId) return 'film';
  if (netjes(c.bioscoop).length < 2) return 'bioscoop';
  if (!c.dag) return 'dag';
  return dagMis(c.dag, p) || (DAGDELEN.includes(c.dagdeel) ? '' : 'dagdeel');
}

/** Hoe het met versturen staat. Dat hoort bij het gesprek en niet bij het venster: ga je terug, dan loopt het gewoon door. → {bezig, fout} */
export function verzending(gesprek) {
  const alle = onderweg(), hoe = alle.get(gesprek); if (hoe === BEZIG) return { bezig: true, fout: null };
  // die fout is voorbij als er weer internet is, of als het toch aankwam (dan raakte alleen het antwoord zoek)
  if (hoe && ((hoe === 'offline' && isOnline()) || prijsVan(gesprek)?.stand !== 'invullen')) alle.delete(gesprek);
  return { bezig: false, fout: alle.get(gesprek) || null };
}
/** Hierna weten we hoe het staat (na de laatste twee vraagt de bron het zelf). Na iets anders niet: misschien kwam alleen het antwoord niet aan, is het een dag
 *  later en kunnen er andere dagen, of is de prijs er niet meer. */
const DUIDELIJK = ['ongeldig', 'offline', 'te-laat', 'al-ingevuld'];
/** Versturen. → {ok} of {fout}, of null als er al een loopt of als er intussen iemand anders is ingelogd. Wat je invulde blijft staan tot het gelukt is. */
export async function verstuur(gesprek) {
  const alle = concepten(), hoe = onderweg(), c = conceptVan(gesprek); if (hoe.get(gesprek) === BEZIG) return null;
  hoe.set(gesprek, BEZIG);
  const r = await bron().vulIn(gesprek, { filmId: c.filmId, film2Id: c.film2Id, bioscoop: netjes(c.bioscoop), dag: c.dag, dagdeel: c.dagdeel })
    .catch(e => { console.error('Kaartje versturen:', e); return { fout: 'onbekend' } });
  if (r.ok) alle.delete(gesprek); if (r.ok || KLAAR.includes(r.fout)) hoe.delete(gesprek); else hoe.set(gesprek, r.fout);
  if (onderweg() !== hoe) return null;
  if (r.ok) naVersturen(gesprek); else if (!DUIDELIJK.includes(r.fout)) houdBij(gesprek, { getikt: true });
  return r;
}
export const vergeetConcepten = () => { concepten.weg(); onderweg.weg() };
