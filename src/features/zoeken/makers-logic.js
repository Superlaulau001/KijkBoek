// Regisseurs, acteurs en studio's zoeken bij TMDB, voor de derde knop onder het zoekveld (waar.js). Het werkt net als zoeken op titel (titels.js):
// - na een korte typpauze één bundel met twee vragen (mensen en studio's); elk antwoord blijft deze sessie in het geheugen;
// - terwijl je typt blijven de vorige treffers staan die nog passen, en 'Niets gevonden' komt pas als het antwoord er echt is;
// - de bekende studio's kennen we zelf (snelkeuzes.js): die staan er meteen, ook zonder internet. Mislukt het deel met de studio's, dan staan de mensen er gewoon.
// Alleen in het geheugen (weg bij afsluiten), dus de 6-maandenregel speelt niet.
import { T, tmdb } from '../../core/tmdb/client.js';
import { keyBad } from '../../core/tmdb/meta.js';
import { norm } from '../../core/format.js';
import { alleMakers, nogPassend, studiosVan } from './makers.js';
import { ONTHOUD, OPNIEUW_NA, PAUZE, schoon } from './titels.js';

export const LETTERS = 2;   // vanaf zoveel letters: 'Bo' is een naam

const cache = new Map();    // zoekwoord → {mensen, bedrijven: het antwoord van TMDB, half: wanneer het deel met de studio's mislukte (anders 0)}
let timer = 0, wacht = '', bezig = '', fout = null, laatste = '';

const kort = q => norm(q).length < LETTERS;
const kan = () => !!T.key && !T.bad && navigator.onLine !== false;
function bewaar(q, z) { cache.delete(q); cache.set(q, z); while (cache.size > ONTHOUD) cache.delete(cache.keys().next().value) }
async function haal(q) {
  const vraag = { query: q, include_adult: 'false' };
  const [m, s] = await Promise.all([tmdb('/search/person', vraag), tmdb('/search/company', vraag).catch(() => null)]);
  return { mensen: alleMakers(m.results), bedrijven: s?.results || [], half: s ? 0 : Date.now() };
}
/** Hebben we het antwoord al? Mislukte het deel met de studio's, dan mag hij het even later nog eens vragen. */
const heb = q => { const z = cache.get(q); return !!z && !(z.half && Date.now() - z.half >= OPNIEUW_NA) };

/** Zoek q, na de typpauze (of meteen). klaar() na een antwoord of een fout. Staat het al in het geheugen: niets. */
export function zoekMakers(qRuw, klaar, meteen = false) {
  const q = schoon(qRuw); clearTimeout(timer); wacht = '';
  if (kort(q) || !kan() || heb(q) || bezig === q) return;
  wacht = q;
  timer = setTimeout(async () => {
    wacht = ''; bezig = q;
    try { bewaar(q, await haal(q)); laatste = q; if (fout?.q === q) fout = null }
    catch (e) { if (e && e.auth) keyBad(); fout = { q, at: Date.now() } }
    finally { if (bezig === q) bezig = '' }
    klaar();
  }, meteen ? 0 : PAUZE);
}
/** Na opnieuw tekenen (terug naar de tab, terug online, net deze knop gekozen): zoeken als dat nog moet. */
export function zorgVoorMakers(qRuw, klaar) {
  const q = schoon(qRuw);
  if (kort(q) || wacht || bezig === q || heb(q) || !kan()) return;
  if (fout?.q === q && Date.now() - fout.at < OPNIEUW_NA) return;
  zoekMakers(q, klaar, true);
}
/** De knop 'Opnieuw' na een fout. */
export function makersOpnieuw(qRuw, klaar) { fout = null; if (cache.get(schoon(qRuw))?.half) cache.delete(schoon(qRuw)); zoekMakers(qRuw, klaar, true); klaar() }

/** Nog geen antwoord voor q: dat van het langste eerdere zoekwoord waarmee q begint (anders het laatste), voor zover het nog past. */
function voorlopig(q) {
  let beste = ''; for (const k of cache.keys()) if (q.startsWith(k) && k.length > beste.length) beste = k;
  const z = cache.get(beste || laatste); if (!z) return { mensen: [], studios: studiosVan([], q) };
  return { mensen: nogPassend(z.mensen, q), studios: studiosVan(nogPassend(z.bedrijven.map(s => ({ ...s, naam: s.name || '' })), q), q) };
}
/**
 * Wat er nu over q bekend is: {mensen, studios, klaar, kort?, offline?, uit?, fout?}. klaar=false: er wordt nog gezocht.
 * kort = te weinig letters om te zoeken; offline, uit (filmgegevens staan uit) en fout: dan staan er alleen de bekende studio's.
 */
export function makerStand(qRuw) {
  const q = schoon(qRuw), z = cache.get(q), eigen = { mensen: [], studios: studiosVan([], q), klaar: true };
  if (kort(q)) return { ...eigen, kort: true };
  if (z) { const studios = studiosVan(z.bedrijven, q); return { mensen: z.mensen, studios, klaar: true, ...(z.half && !z.mensen.length && !studios.length && { fout: true }) } }   // niets gevonden, maar we konden ook niet alles vragen
  if (navigator.onLine === false) return { ...eigen, offline: true };
  if (!T.key || T.bad) return { ...eigen, uit: true };
  if (fout?.q === q && wacht !== q && bezig !== q) return { ...voorlopig(q), klaar: true, fout: true };
  return { ...voorlopig(q), klaar: false };
}

/** Voor tests: alles vergeten. */
export function _wis() { clearTimeout(timer); cache.clear(); wacht = bezig = laatste = ''; fout = null }
