// Ontdek met bekende regisseurs (flags.ontdekBekend): een voorbeeld met echte foto's en films, tot er eigen makers zijn. Alleen voor de testversie: in de App
// Store lijkt het dan alsof deze mensen meedoen met Fillem (RELEASE=1 bewaakt dat). Dezelfde vorm als demo/bron.js en echt-bron.js.
// We verzinnen niets over echte mensen, dus geen citaat, geen antwoorden en geen crewfoto. De foto en de films komen van TMDB en krijgen een ophaaldatum.
import { flags } from '../../../flags.js';
import { T, tmdb, kanTmdb } from '../../../core/tmdb/client.js';
import { META, keyBad } from '../../../core/tmdb/meta.js';
import { metaOf } from '../../../core/tmdb/map.js';
import { tmdbCacheGet, LOS_DAGEN, DAG } from '../../../core/tmdb/bewaar.js';
import { cacheSet } from '../../../core/cache.js';
import { maakGeduld } from '../../../core/geduld.js';
import { appDay, weekNr } from '../../../core/tijd.js';
import { BEKEND } from './lijst.js';

export const SLEUTEL = 'kb-t-ontdek-bekend';
/** Zoveel films per maker, en zoveel stemmen moet een film bij TMDB hebben: anders staat er ook werk tussen dat niemand kent. */
export const FILMS = 6, STEMMEN = 50;
/** Minder makers dan dit is geen pagina (zoals MIN_MAKERS in echt-bron.js). */
export const MIN_BEKEND = 4;
/** Na zo lang (ms) opnieuw ophalen; na een fout na zo lang nog eens (core/geduld.js); en nooit vaker dan eens per uur, ook niet als de klok van het toestel fout staat. */
export const VERS_MS = LOS_DAGEN * DAG, FOUT_MS = 30e3, RUST_MS = 60 * 60e3;

/** Wat er bewaard is: per nummer {at, foto, films: [{id, t, y, p, b}]}. Iets wat niet klopt telt niet mee, dan haalt de app het opnieuw op. */
const lees = () => Object.fromEntries(Object.entries(tmdbCacheGet(SLEUTEL)?.makers || {}).filter(([, m]) => m?.at > 0 && Array.isArray(m.films)));
let stand = lees(), bezig = null, laatst = 0;
const geduld = maakGeduld(FOUT_MS);

export const bekendAan = () => !!(flags.ontdekBekend && T.key);
const compleet = ([nr]) => !!stand[nr]?.foto && !!stand[nr].films.length;
export const klaar = () => bekendAan() && BEKEND.filter(compleet).length >= MIN_BEKEND;
/** Komt er nog iets? Is iedereen opgehaald en blijven er te weinig over, dan niet: dan staat er gewoon de uitleg (insturen.js). */
export const komtNog = () => bekendAan() && BEKEND.some(([nr]) => !stand[nr]);
/** Nog niets om te laten zien, en het komt er ook niet vanzelf aan: geen internet, een storing of niet ingelogd. */
export const lukteNiet = () => !kanTmdb() || !navigator.onLine || geduld.stuk();

function filmVorm(f) {
  if (!META.has(f.id)) META.set(f.id, { id: f.id, t: f.t, ot: '', y: f.y, p: f.p, b: f.b });   // zo laat het filmscherm meteen iets zien
  return { id: String(f.id), open: f.id, titel: f.t, jaar: f.y, beeld: { pad: f.b } };
}
function makerVorm([nr, voornaam, achternaam]) {
  const films = stand[nr].films.map(filmVorm);
  return { id: String(nr), persoon: nr, voornaam, achternaam, naam: `${voornaam} ${achternaam}`, zegt: '', foto: { pad: stand[nr].foto }, film: films[0], films };
}
/** Alles voor Ontdek. Alleen aanroepen als klaar() waar is. Elke maandag begint de rij een regel verder in lijst.js. */
export function haal(vandaag = appDay()) {
  const begin = weekNr(Date.parse(vandaag + 'T12:00Z')) % BEKEND.length, makers = [...BEKEND.slice(begin), ...BEKEND.slice(0, begin)].filter(compleet).map(makerVorm);
  return { bekend: true, huizen: [], makers, week: { maker: makers[0], omslag: makers[0].foto, over: '', vragen: [], loopt: true, echt: true } };
}

/** De bekendste films van een regisseur, de bekendste eerst: al uitgebracht, met genoeg stemmen en met een breed beeld. */
export function besteFilms(j) {
  const goed = (j?.crew || []).filter(c => c.job === 'Director' && !c.adult && c.release_date && c.backdrop_path && c.vote_count >= STEMMEN);
  return [...new Map(goed.sort((a, b) => b.vote_count - a.vote_count).map(c => [c.id, c])).values()].slice(0, FILMS).map(metaOf).map(({ id, t, y, p, b }) => ({ id, t, y, p, b }));
}
async function haalMaker(nr) {
  const [wie, werk] = await Promise.all([tmdb(`/person/${nr}`), tmdb(`/person/${nr}/movie_credits`)]);
  return { at: Math.min(metaOf(wie).at, metaOf(werk).at), foto: wie.profile_path || '', films: besteFilms(werk) };
}

/** Ophalen wat er nog niet is of te oud is; via de server gaat dat samen in één keer (core/tmdb/bundel.js). anders() alleen als er iets te tekenen is.
 *  Is hij al bezig, dan wacht je daarop mee. */
export const laadAlsNodig = (anders, nu = Date.now()) => bezig ||= haalOp(anders, nu).finally(() => { bezig = null });
async function haalOp(anders, nu) {
  if (!bekendAan() || !kanTmdb() || geduld.nog(nu)) return;
  const nodig = BEKEND.map(([nr]) => nr).filter(nr => !stand[nr] || (nu - stand[nr].at > VERS_MS && Math.abs(nu - laatst) > RUST_MS));
  if (!nodig.length) return geduld.goed();
  const oud = JSON.stringify(stand), nieuw = { ...stand }; let mis = 0;
  await Promise.all(nodig.map(nr => haalMaker(nr).then(m => { nieuw[nr] = m }, e => {
    if (e.auth) keyBad();
    if (e.tijdelijk || e.auth || e.uit) mis++; else nieuw[nr] = { at: nu, foto: '', films: [] };   // bestaat niet meer bij TMDB: niet blijven vragen
  })));
  if (mis) geduld.mis(nu); else { geduld.goed(); laatst = nu }
  if (!bekendAan()) return anders();   // intussen ging TMDB uit (de noodknop): niets bewaren
  stand = Object.fromEntries(BEKEND.filter(([nr]) => nieuw[nr]).map(([nr]) => [nr, nieuw[nr]]));   // wie uit lijst.js is, gaat ook hier weg
  const veranderd = JSON.stringify(stand) !== oud;
  if (veranderd) cacheSet(SLEUTEL, { at: Math.min(...Object.values(stand).map(m => m.at)), makers: stand });   // de oudste datum telt
  if (veranderd || (mis && !klaar())) anders();
}
/** Mislukte de laatste keer, en heeft opnieuw proberen zin? Dan straks nog eens (actions.js), over nogWachten ms. */
export const misGing = () => geduld.stuk() && bekendAan() && kanTmdb(), nogWachten = geduld.nog;
/** Weer internet of terug in de app: na een fout niet wachten. */
export const probeerWeer = geduld.goed;
/** Opnieuw beginnen met wat er bewaard is (voor de tests). */
export function begin() { geduld.goed(); stand = lees(); bezig = null; laatst = 0 }
