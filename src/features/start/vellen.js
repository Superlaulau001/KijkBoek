// De vellen van Fillem favorites: elke week negen goede, maar minder bekende films van TMDB, als postzegels (kies.js: welke).
// `week` is steeds het doorlopende nummer van weekNr() (core/tijd.js). Elk vel heeft zijn eigen lijst in 'kb-t-vel-<week>', met
// ophaaldatum `at` (6-maandenregel, core/tmdb/bewaar.js). Er hoeft niets in je account: elk toestel rekent hetzelfde vel uit.
import { T, tmdb, kanTmdb } from '../../core/tmdb/client.js';
import { META, wantMetLand, keyBad } from '../../core/tmdb/meta.js';
import { BIG_CO } from '../../core/tmdb/studios.js';
import { cacheSet } from '../../core/cache.js';
import { tmdbCacheGet } from '../../core/tmdb/bewaar.js';
import { docOf } from '../../core/films.js';
import { opOnline } from '../../core/levensloop.js';
import { maakGeduld } from '../../core/geduld.js';
import { weekNr } from '../../core/tijd.js';
import { landKort, lang } from '../../core/i18n/index.js';
import { overOf } from '../film/logic.js';
import { OP_VEL, beginPagina, volgendePagina, voegToe, velFilms, standVan } from './kies.js';
import { bekend, filmsUit, opgehaald, laterWeer, bijTerugkomst } from './logic.js';
import { eersteZin, regelVan } from './zegel-logic.js';

/** Zoveel weken terug bestaan er vellen. */
export const TERUG = 8;
const sleutel = week => 'kb-t-vel-' + week;
const lijsten = new Map(), bezig = new Set();   // week → {at, begin, pag, pags, items}; de weken die nu worden opgehaald
const geduld = maakGeduld(); let straks = 0;   // mislukt: dat ligt aan de verbinding en niet aan dat ene vel, dus dan wachten ze allemaal even
const lijst = week => { if (!lijsten.has(week)) lijsten.set(week, tmdbCacheGet(sleutel(week))); return lijsten.get(week) };
const films = week => velFilms(T.key && lijst(week)?.items || [], week, id => docOf(id)?.logs || [], weekNr);

/** Klein maar goed: hoog gewaardeerd, weinig stemmen, geen grote studio, geen muziekfilm, documentaire of tv-film. De score zelf tonen we nooit. */
const vraag = page => tmdb('/discover/movie', { include_adult: 'false', sort_by: 'vote_average.desc', 'vote_average.gte': '7', 'vote_count.gte': '150', 'vote_count.lte': '1500', without_companies: BIG_CO, without_genres: '10402,99,10770', page });
/** Welke pagina is er nu aan de beurt? 0 = alles al gehad. */
const pagina = week => { const l = lijst(week); return l ? volgendePagina(l.pag, l.pags, l.begin) : beginPagina(week) };
/** Er ontbreken nog zegels, en ze zijn nog op te halen. */
const mist = week => films(week).length < OP_VEL && kanTmdb() && navigator.onLine && pagina(week) > 0;
/** Er komen nog zegels bij. Na een misser beloven we dat pas weer als het gelukt is: dan staan er niet steeds even lege plekken. */
const laadt = week => !geduld.stuk() && mist(week);
/** Na een misser meteen weer proberen in plaats van straks. */
export const probeerWeer = () => geduld.goed();
opOnline(() => { probeerWeer(); opgehaald() }); bijTerugkomst(geduld);

/** Het vel van die week ophalen als het er nog niet (helemaal) is: zijn eigen pagina, en de volgende erbij zolang er geen negen films op staan. */
export async function haalVel(week) {
  if (bezig.has(week) || geduld.nog() || !mist(week)) return;
  bezig.add(week);
  try {
    while (mist(week)) {
      const l = lijst(week); let pag = pagina(week), j = await vraag(pag);
      if (!l && pag > (j.total_pages || 1)) j = await vraag(pag = 1);   // zo veel pagina's zijn er niet: bij 1 beginnen
      const erbij = filmsUit(j); if (!l && !erbij.length) throw new Error('geen films');
      const nieuw = { at: l?.at || Date.now(), begin: l?.begin || pag, pag, pags: j.total_pages || 1, items: voegToe(l?.items || [], erbij) };
      lijsten.set(week, nieuw); cacheSet(sleutel(week), nieuw);
    }
    geduld.goed();
  } catch (e) { straks = laterWeer(straks, geduld.mis()); if (e.auth) keyBad() }   // dan nog eens
  finally { bezig.delete(week) }
  opgehaald();
}

/** Een film als zegel: {id, t, y, p, land, stand, r}. Vraagt meteen de rest van de film op (land, regisseur, beschrijving). */
function zegel(x) {
  bekend(x); wantMetLand(x.id);
  const d = docOf(x.id), stand = standVan(d);
  return { ...x, land: landKort(META.get(x.id)?.land), stand, r: stand === 'gezien' ? d.rating : null };
}
/** De zegel van film id los van het vel: hetzelfde, met de eerste zin, de regel eronder en of hij op je kijklijst staat. null = staat op geen vel. */
export function losse(id) {
  let x; for (const l of lijsten.values()) x ??= l?.items.find(f => f.id === id);
  if (!x) return null;
  const m = META.get(id); return { ...zegel(x), watch: !!docOf(id)?.watch, zin: eersteZin(overOf(m), lang()), regel: regelVan(m) };
}
/** Valt er van dat vel iets te laten zien: staat er al iets, of kan het nog komen? */
export const velKan = week => films(week).length > 0 || laadt(week);
/** Het vel van één week: {week, films, laadt}. laadt = er komen nog zegels bij. */
export const velVan = week => ({ week, films: films(week).map(zegel), laadt: laadt(week) });
/** Het vel op Start: dat van deze week. Lukt dat niet (geen verbinding), dan het laatste dat er al was. null = niets te laten zien. */
export function velNu() {
  const nu = weekNr(); if (velKan(nu)) return velVan(nu);
  for (let w = nu - 1; w >= nu - TERUG; w--) if (films(w).length) return velVan(w);
  return null;
}
