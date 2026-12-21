// Het profiel van een ander (fase 2, blok S3, flags.vrienden): ophalen, omzetten naar dezelfde vorm als je eigen
// filmrecords, en rekenen met het rekenwerk van je eigen Profiel (features/profiel/reken.js), zodat de getallen hetzelfde
// betekenen.
// Alleen in het geheugen; na VERS_MS of na een wijziging in jullie relatie opnieuw ophalen.
import { onthoudenAccount } from '../../core/auth/index.js';
import { META } from '../../core/tmdb/meta.js';
import { haalProfiel, haalFilms, haalLijsten } from '../../core/gedeeld/anderen.js';
import { normaliseerNaam } from '../../core/gedeeld/naam.js';
import { statsVan as rekenStats, gesorteerd } from '../profiel/reken.js';

export const VERS_MS = 120_000;
/** Zoveel films tegelijk in het raster; 'Meer films' toont er MEER bij. */
export const EERST = 60, MEER = 120;

let cache = new Map();   // `${account}:${naam}` → {op, laadt, fout, profiel, docs, lijsten}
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

/** → {stand: 'laden' | 'fout' | 'weg' | 'ok', profiel?, fout?} ('weg' = bestaat voor jou niet) */
export function profielVanStand(naam) {
  const c = cache.get(sleutel(naam));
  if (!c || (!c.profiel && !c.fout && c.profiel !== null)) return { stand: 'laden' };
  if (c.fout && !c.profiel) return { stand: 'fout', fout: c.fout };
  if (c.profiel === null) return { stand: 'weg' };
  return { stand: 'ok', profiel: c.profiel, fout: c.fout, compleet: !!c.docs };
}

/** Ophalen als het er nog niet is of ouder is dan VERS_MS; klaar() als er iets binnen is. */
export function laadProfielVan(naam, klaar, { opnieuw = false } = {}) {
  const k = sleutel(naam), oud = cache.get(k);
  if (oud && (oud.laadt || (!opnieuw && Date.now() - oud.op < VERS_MS))) return;
  const c = { op: Date.now(), laadt: true, fout: null, profiel: oud?.profiel, docs: oud?.docs, lijsten: oud?.lijsten };
  cache.set(k, c);
  (async () => {
    const p = await haalProfiel(naam);
    if (p.fout) { Object.assign(c, { laadt: false, fout: p.fout }); return klaar() }
    c.profiel = p.profiel;
    if (!p.profiel || !p.profiel.films_zichtbaar) { Object.assign(c, { laadt: false, docs: null, lijsten: null }); return klaar() }
    klaar();   // kop en knoppen al tonen; films en lijsten volgen
    const [f, l] = await Promise.all([haalFilms(naam), haalLijsten(naam)]);
    Object.assign(c, { laadt: false, fout: f.fout || l.fout || null, docs: f.ok ? f.films.map(naarDoc) : c.docs, lijsten: l.ok ? l.lijsten : c.lijsten });
    klaar();
  })();
}
/** Na accepteren, ontvrienden of blokkeren: wat je mag zien verandert, dus de volgende keer opnieuw ophalen. */
export function vergeetProfielVan(naam) { cache.delete(sleutel(naam)) }

const gegevens = naam => cache.get(sleutel(naam)) || {};
/** Getallen zoals op je eigen Profiel (gezien, gemiddeld, dit jaar, kijklijst). null zolang de films er niet zijn. */
export function statsVan(naam) { const { docs } = gegevens(naam); return docs ? rekenStats(docs) : null }
/** De gekeken films in de gekozen sortering ('cijfer' of 'datum'), met titel. */
export function filmsVan(naam, sort = 'cijfer') {
  const { docs } = gegevens(naam); if (!docs) return [];
  return gesorteerd(docs.map(d => ({ ...d, t: titelVan(d) })), sort);
}
/** De openbare reviews (de server geeft alleen die tekst mee), nieuwste eerst: [{id, custom, titel, r, d, rev, kb}]. */
export function reviewsVan(naam) {
  const { docs } = gegevens(naam); if (!docs) return [];
  return docs.flatMap(d => d.logs.filter(l => l.rev).map(l => ({ id: d.id, custom: d.custom, titel: titelVan(d), r: l.r, d: l.d, at: l.at, rev: l.rev, kb: l.kb ?? null })))
    .sort((a, b) => (b.d || '').localeCompare(a.d || '') || (b.at || 0) - (a.at || 0));
}
/** De lijsten (nieuwste wijziging maakt niet uit: volgorde van de server). */
export const lijstenVan = naam => gegevens(naam).lijsten || [];
export const lijstVan = (naam, id) => lijstenVan(naam).find(l => l.id === id) || null;

/** Alleen voor tests. */
export function vergeetAlles() { cache = new Map() }
