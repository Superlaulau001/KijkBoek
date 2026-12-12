// Het profiel van een ander (fase 2, blok S3): via de serverfuncties van migratie 10. Online-first: niets op het toestel
// bewaard. De server beslist wat je mag zien (keuze 1 en 2); hier komt alleen terug wat hij geeft.
// Alle functies geven {ok:true, ...} of {fout:'<soort>'} (niet-beschikbaar, offline, server, onbekend).
import { normaliseerNaam } from './naam.js';
import { of, veilig as veiligMet } from './rpc.js';

const veilig = (fn, bron) => veiligMet(fn, new Set(), bron);
/** Nooit meer pagina's dan dit (60.000 films; de server staat er 50.000 per account toe). */
const MAX_PAGINAS = 60;

/**
 * Het profiel: {gebruikersnaam, weergavenaam, bio, openbaar, relatie, films_zichtbaar, kijklijst_zichtbaar}, of null
 * als het voor jou niet bestaat (onbekend of geblokkeerd, in welke richting ook). → {ok, profiel} of {fout}
 */
export const haalProfiel = naam => veilig(async c =>
  ({ ok: true, profiel: (of(await c.rpc('profiel_van', { naam: normaliseerNaam(naam) })) || [])[0] || null }));

/**
 * Alle films die je van deze persoon mag zien, per pagina tot een lege pagina (de API geeft hooguit 1.000 rijen per keer).
 * Rij: {key, film_id, custom, t, rating, fav, watch, watch_at, kijkbeurten: [{d, r, at}]}. → {ok, films} of {fout}
 */
export const haalFilms = naam => veilig(async c => {
  const n = normaliseerNaam(naam), films = [];
  let na = null;
  for (let i = 0; i < MAX_PAGINAS; i++) {
    const rijen = of(await c.rpc('films_van', { naam: n, na })) || [];
    if (!rijen.length) break;
    films.push(...rijen); na = rijen[rijen.length - 1].key;
  }
  return { ok: true, films };
});

/** De lijsten: [{id, name, items: [{id, at, t?}], at, upd}]. → {ok, lijsten} of {fout} */
export const haalLijsten = naam => veilig(async c =>
  ({ ok: true, lijsten: of(await c.rpc('lijsten_van', { naam: normaliseerNaam(naam) })) || [] }));
