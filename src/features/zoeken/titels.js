// Zoeken op titel via TMDB (via onze server, deel C). Zo soepel mogelijk:
// - na een korte typpauze (PAUZE) één verzoek; elk antwoord blijft deze sessie in het geheugen, dus terug-wissen is meteen;
// - terwijl je typt blijven de vorige treffers staan die nog passen ('god' → 'godf'), dan knippert de lijst niet leeg;
// - 'Niets gevonden' pas als het antwoord er echt is; zonder internet of bij een storing een duidelijke stand.
// - volgorde: bekende films eerst, tenzij je zoekwoord precies een titel is (rangorde.js); per pagina, zodat 'meer'
//   alleen onderaan aanvult en er niets verspringt.
// - makers (makers.js): gaat in dezelfde bundel mee; mislukt dat deel, dan staan de films er gewoon.
// - titel met een jaartal erachter ('dune 2021'): TMDB zoekt dat jaartal in de titel. Heet er geen film zo, dan zoeken we
//   nog eens op de titel, met het jaar als jaar.
// Alleen in het geheugen (weg bij afsluiten), dus de 6-maandenregel speelt niet; de films zelf gaan via META zoals altijd.
import { T, tmdb } from '../../core/tmdb/client.js';
import { META, keyBad } from '../../core/tmdb/meta.js';
import { metaOf } from '../../core/tmdb/map.js';
import { norm, zoekVormen } from '../../core/format.js';
import { rangschik, overeenkomst, GEWICHT } from './rangorde.js';
import { makersVan, nogPassend, VANAF } from './makers.js';

export const PAUZE = 250;          // ms na de laatste toets
export const MAX_PAGINAS = 5;      // 'Meer resultaten': hooguit 5 pagina's van 20
export const ONTHOUD = 60;         // zoekopdrachten in het geheugen
export const OPNIEUW_NA = 3000;    // na een fout pas na 3 s vanzelf opnieuw (bij opnieuw tekenen, bijv. terug online)

const cache = new Map();   // zoekwoord → {films: [{id, t, ot, vc, pop, pos}], makers, pagina, paginas, vraag: {q, jaar?}, meerBezig, meerMis}
let timer = 0, wacht = '', bezig = '', fout = null, laatste = '';

/** Het zoekwoord zoals het naar TMDB gaat en in het geheugen staat. */
export const schoon = q => String(q || '').trim().toLowerCase().slice(0, 100);
const kan = () => !!T.key && !T.bad && navigator.onLine !== false;

function bewaar(q, z) { cache.delete(q); cache.set(q, z); while (cache.size > ONTHOUD) cache.delete(cache.keys().next().value) }
// vc (stemmen), pop (populariteit) en pos (plek bij TMDB op deze pagina) zijn voor de volgorde (rangorde.js)
const filmVan = (r, pos) => { const m = metaOf(r); if (!META.has(m.id)) META.set(m.id, m); return { id: m.id, t: m.t, ot: m.ot, vc: m.vc, pop: r.popularity || 0, pos } };

async function haal(vraag, pagina) {
  const j = await tmdb('/search/movie', { query: vraag.q, include_adult: 'false', ...(vraag.jaar ? { year: vraag.jaar } : {}), ...(pagina > 1 ? { page: pagina } : {}) });
  const films = (j.results || []).filter(r => r && !r.adult && r.id).map(filmVan);
  return { vraag, films: rangschik(films, vraag.q), paginas: Math.min(j.total_pages || 1, MAX_PAGINAS) };
}
const METJAAR = /^(.+?)[\s,]+\(?((?:19|20)\d\d)\)?$/;
/** De eerste pagina. Past er geen enkele film bij alles wat je typte en staat er een jaartal achter, dan de titel in dat jaar. */
async function haalEerst(q) {
  const r = await haal({ q }, 1), m = METJAAR.exec(q);
  if (!m || r.films.some(f => overeenkomst(f, q) > GEWICHT.geen)) return r;
  const j = await haal({ q: m[1], jaar: m[2] }, 1);
  return j.films.length ? j : r;
}

const haalMakers = q => (norm(q).length < VANAF ? [] : tmdb('/search/person', { query: q, include_adult: 'false' }).then(j => makersVan(j.results, q)).catch(() => []));

/** Zoek q bij TMDB, na de typpauze (of meteen). klaar() na een antwoord of een fout. Staat het al in het geheugen: niets. */
export function zoekTitel(qRuw, klaar, meteen = false) {
  const q = schoon(qRuw); clearTimeout(timer); wacht = '';
  if (!q || !kan() || cache.has(q) || bezig === q) return;
  wacht = q;
  timer = setTimeout(async () => {
    wacht = ''; bezig = q;
    try {
      const [r, makers] = await Promise.all([haalEerst(q), haalMakers(q)]);
      bewaar(q, { ...r, makers, pagina: 1 }); laatste = q;
      if (fout && fout.q === q) fout = null;
    } catch (e) { if (e && e.auth) keyBad(); fout = { q, at: Date.now() } }
    finally { if (bezig === q) bezig = '' }
    klaar();
  }, meteen ? 0 : PAUZE);
}

/** Na opnieuw tekenen (terug naar de tab, terug online): zoeken als dat nog moet. Niet tijdens een typpauze, niet dubbel,
 *  en na een fout pas na OPNIEUW_NA (geen kringetje). */
export function zorgVoor(qRuw, klaar) {
  const q = schoon(qRuw);
  if (!q || wacht || bezig === q || cache.has(q) || !kan()) return;
  if (fout && fout.q === q && Date.now() - fout.at < OPNIEUW_NA) return;
  zoekTitel(q, klaar, true);
}

/** De knop 'Opnieuw' na een fout. */
export function opnieuw(qRuw, klaar) { fout = null; zoekTitel(qRuw, klaar, true); klaar() }

/** Volgende pagina van TMDB achter de huidige treffers. Lukt dat niet (meerMis), dan zegt het scherm dat, met de knop 'Opnieuw'. */
export async function meer(qRuw, klaar) {
  const q = schoon(qRuw), z = cache.get(q);
  if (!z || z.meerBezig || z.pagina >= z.paginas) return;
  if (!kan()) { z.meerMis = true; return klaar() }
  z.meerBezig = true; z.meerMis = false; klaar();
  try {
    const r = await haal(z.vraag, z.pagina + 1), ids = new Set(z.films.map(f => f.id));
    z.films.push(...r.films.filter(f => !ids.has(f.id))); z.pagina++;
  } catch (e) { z.meerMis = true; if (e && e.auth) keyBad() }
  finally { z.meerBezig = false }
  klaar();
}

/** Past film f (titel of originele titel) bij alle woorden? */
const past = (f, woorden) => { const v = [f.t, f.ot].filter(Boolean).flatMap(zoekVormen); return woorden.every(w => v.some(n => n.includes(w))) };

/**
 * Nog geen antwoord voor q: de treffers van het langste eerdere zoekwoord waarmee q begint (anders het laatste) die nog
 * passen. Past er niets, maar typ je door op hetzelfde woord ('god' → 'godf'), dan blijft die vorige lijst gedimd staan
 * (oud) tot het antwoord er is, zoals bij de filters: één keer verspringen in plaats van twee.
 */
function voorlopig(q) {
  let beste = '';
  for (const k of cache.keys()) if (q.startsWith(k) && k.length > beste.length) beste = k;
  const bron = cache.get(beste || laatste); if (!bron) return { films: [] };
  const woorden = norm(q).split(' ').filter(Boolean), passend = woorden.length ? bron.films.filter(f => past(f, woorden)) : [];
  const makers = nogPassend(bron.makers || [], q);
  if (passend.length || !beste) return { films: rangschik(passend, q), makers };
  return { films: bron.films, oud: true };
}

/**
 * Wat er nu over q bekend is: {films, makers?, klaar, oud?, meer?, meerBezig?, meerMis?, offline?, uit?, fout?}.
 * klaar=false: er wordt nog gezocht (films = de voorlopige treffers; oud = de vorige lijst, gedimd tonen).
 * offline, uit (filmgegevens staan uit of de sleutel wordt geweigerd): alleen je eigen films zijn doorzocht.
 */
export function titelStand(qRuw) {
  const q = schoon(qRuw);
  if (!q) return { films: [], klaar: true };
  const z = cache.get(q);
  if (z) return { films: z.films, makers: z.makers, klaar: true, meer: z.pagina < z.paginas, meerBezig: !!z.meerBezig, meerMis: !!z.meerMis };
  if (navigator.onLine === false) return { films: [], klaar: true, offline: true };
  if (!T.key || T.bad) return { films: [], klaar: true, uit: true };
  if (fout && fout.q === q && wacht !== q && bezig !== q) { const v = voorlopig(q); return { films: v.oud ? [] : v.films, klaar: true, fout: true } }
  return { ...voorlopig(q), klaar: false };
}

/** Voor tests: alles vergeten. */
export function _wis() { clearTimeout(timer); cache.clear(); wacht = bezig = laatste = ''; fout = null }
