// Wat je op het kaartje invult, tot je het verstuurt. Per gesprek en alleen in het geheugen: sluit je het venster, dan staat het er nog. Bij uitloggen
// is het weg. De velden heten hetzelfde als die van de prijs, dus het kaartje in het gesprek tekent ze allebei.
import { bron } from '../quiz/bron.js';
import { houdBij, perAccount } from './logic.js';

export const MAX_BIOSCOOP = 80, DAGDELEN = ['middag', 'avond', 'maakt-niet-uit'];
const LEEG = { filmId: null, film2Id: null, bioscoop: '', dag: '', dagdeel: '' };
const concepten = perAccount(() => new Map());   // gesprek → {filmId, film2Id, bioscoop, dag, dagdeel}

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
export const zetIn = (gesprek, wat) => Object.assign(conceptVan(gesprek), wat);
/** welke: 1 of 2. Twee keer dezelfde film kan niet: kies je de tweede als eerste, dan is er geen tweede meer. id null haalt hem weg. */
export function kiesFilm(gesprek, welke, id) {
  const c = conceptVan(gesprek); if (welke === 2) { if (id !== c.filmId) c.film2Id = id; return }
  c.filmId = id; if (c.film2Id === id) c.film2Id = null;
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

/** Versturen. → {ok} of {fout}. Wat je invulde blijft staan tot het gelukt is. */
export async function verstuur(gesprek) {
  const alle = concepten(), c = conceptVan(gesprek);
  const r = await bron().vulIn(gesprek, { filmId: c.filmId, film2Id: c.film2Id, bioscoop: netjes(c.bioscoop), dag: c.dag, dagdeel: c.dagdeel });
  if (r.ok) alle.delete(gesprek); else if (r.fout === 'dag') houdBij(gesprek, { getikt: true });   // het is intussen een dag later: vraag welke dagen nu kunnen
  return r;
}
export const vergeetConcepten = () => concepten.weg();
