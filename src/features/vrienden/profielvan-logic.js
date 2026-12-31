// Het profiel van een ander (fase 2, blok S3, flags.vrienden): ophalen en omzetten naar dezelfde vorm als je eigen filmrecords.
// Alleen in het geheugen. Zijn profiel (klein) na VERS_MS opnieuw; zijn films en lijsten (soms duizenden rijen) pas na FILMS_VERS_MS, of als
// er aan het profiel of jullie relatie iets veranderde.
import { onthoudenAccount } from '../../core/auth/index.js';
import { META } from '../../core/tmdb/meta.js';
import { haalProfiel, haalFilms, haalLijsten } from '../../core/gedeeld/anderen.js';
import { normaliseerNaam } from '../../core/gedeeld/naam.js';

export const VERS_MS = 120_000, FILMS_VERS_MS = 600_000;

let cache = new Map();   // `${account}:${naam}` → {op, laadt, fout, profiel, profielOp, docs, lijsten, filmsOp}
const sleutel = naam => `${onthoudenAccount()?.id || ''}:${normaliseerNaam(naam)}`;

/** Een rij van films_van → een filmrecord zoals in je eigen opslag (key, id, t, custom, rating, fav, watch, logs met rev). */
export function naarDoc(r) {
  return {
    key: r.key, id: Number(r.film_id), custom: !!r.custom, t: r.custom ? r.t || '' : '',
    rating: r.rating ?? null, fav: r.fav ?? null, watch: !!r.watch,
    logs: (r.kijkbeurten || []).map(k => ({ d: k.d || '', r: k.r ?? null, at: k.at ?? 0, ...(k.rev ? { rev: k.rev, kb: k.id ?? null } : {}) }))   // rev: alleen openbare reviews (S4); kb: id van de kijkbeurt, om te melden (S6)
  };
}
/** Titel van een film van een ander: eigen film → zijn titel, anders uit de TMDB-cache (kan nog leeg zijn). */
export const titelVan = d => (d.custom ? d.t : META.get(d.id)?.t || '');

/** → {stand: 'laden' | 'fout' | 'weg' | 'ok', profiel?, fout?, compleet?, laadt?} ('weg' = bestaat voor jou niet; laadt = er is al iets, en er komt een verse versie aan) */
export function profielVanStand(naam) {
  const c = cache.get(sleutel(naam));
  if (!c || (!c.profiel && !c.fout && c.profiel !== null)) return { stand: 'laden' };
  if (c.fout && !c.profiel) return { stand: 'fout', fout: c.fout };
  if (c.profiel === null) return { stand: 'weg' };
  return { stand: 'ok', profiel: c.profiel, fout: c.fout, compleet: !!c.docs, laadt: !!c.laadt };
}

/** Mag je nog precies hetzelfde van hem zien? */
const zelfde = (a, b) => !!a && !!b && ['gebruikersnaam', 'relatie', 'films_zichtbaar', 'kijklijst_zichtbaar'].every(k => a[k] === b[k]);

/** Ophalen als het er nog niet is of ouder is dan VERS_MS; klaar() als er iets binnen is. */
export function laadProfielVan(naam, klaar, { opnieuw = false } = {}) {
  const k = sleutel(naam), oud = cache.get(k);
  if (oud && (oud.laadt || (!opnieuw && Date.now() - oud.op < VERS_MS))) return;
  const c = { ...oud, op: Date.now(), laadt: true, fout: null };
  cache.set(k, c);
  (async () => {
    const p = await haalProfiel(naam);
    if (p.fout) { Object.assign(c, { laadt: false, fout: p.fout }); return klaar() }
    const nogGoed = !opnieuw && c.docs && Date.now() - (c.filmsOp || 0) < FILMS_VERS_MS && zelfde(c.profiel, p.profiel);
    c.profiel = p.profiel; c.profielOp = Date.now();
    if (nogGoed) { c.laadt = false; return klaar() }
    if (!p.profiel || !p.profiel.films_zichtbaar) { Object.assign(c, { laadt: false, docs: null, lijsten: null }); return klaar() }
    klaar();   // kop en knoppen al tonen; films en lijsten volgen
    const [f, l] = await Promise.all([haalFilms(naam), haalLijsten(naam)]);
    Object.assign(c, { laadt: false, fout: f.fout || l.fout || null, filmsOp: f.fout || l.fout ? 0 : Date.now(), docs: f.ok ? f.films.map(naarDoc) : c.docs, lijsten: l.ok ? l.lijsten : c.lijsten });
    klaar();
  })();
}
/** Na accepteren, ontvrienden of blokkeren: wat je mag zien verandert, dus de volgende keer opnieuw ophalen. */
export function vergeetProfielVan(naam) { cache.delete(sleutel(naam)) }
/** Het internet is terug: wat niet lukte, mag de volgende keer meteen opnieuw. */
export function naFout() { for (const c of cache.values()) if (c.fout && !c.laadt) c.op = 0 }

const gegevens = naam => cache.get(sleutel(naam)) || {};
/** Zijn filmrecords, of null zolang ze er niet zijn. */
export const docsVan = naam => gegevens(naam).docs || null;
/** De openbare reviews (de server geeft alleen die tekst mee), nieuwste eerst: [{id, custom, titel, r, d, rev, kb}]. */
export function reviewsVan(naam) {
  const { docs } = gegevens(naam); if (!docs) return [];
  return docs.flatMap(d => d.logs.filter(l => l.rev).map(l => ({ id: d.id, custom: d.custom, titel: titelVan(d), r: l.r, d: l.d, at: l.at, rev: l.rev, kb: l.kb ?? null })))
    .sort((a, b) => (b.d || '').localeCompare(a.d || '') || (b.at || 0) - (a.at || 0));
}
/** De lijsten (nieuwste wijziging maakt niet uit: volgorde van de server). */
export const lijstenVan = naam => gegevens(naam).lijsten || [];
/** Zijn films zijn er wel, maar zijn lijsten kwamen niet mee: 'mis', of 'laadt' als we het nog eens proberen. Anders ''. */
export function lijstenStand(naam) { const c = gegevens(naam); return !c.docs || c.lijsten ? '' : c.laadt ? 'laadt' : 'mis' }
/** Wanneer zijn profiel binnenkwam (ms), 0 = nog niet. */
export const profielOp = naam => gegevens(naam).profielOp || 0;

/** Alleen voor tests. */
export function vergeetAlles() { cache = new Map() }
