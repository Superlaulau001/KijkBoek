// Start (tab 'zoek'): de Top 10 van TMDB, één keer per week ververst, en je laatst geziene films. De postzegels: vellen.js.
import { S, built, buildTab } from '../../core/shell.js';
import { refreshSheet, topS } from '../../core/sheets.js';
import { T, tmdb, tmdbRegion, kanTmdb } from '../../core/tmdb/client.js';
import { META, keyBad } from '../../core/tmdb/meta.js';
import { metaOf } from '../../core/tmdb/map.js';
import { cacheSet } from '../../core/cache.js';
import { tmdbCacheGet } from '../../core/tmdb/bewaar.js';
import { docOf, lastDate } from '../../core/films.js';
import { appWeek } from '../../core/tijd.js';
import { opOnline, opVoorgrond, isVoorgrond } from '../../core/levensloop.js';
import { maakGeduld } from '../../core/geduld.js';
import { vgl } from '../../core/format.js';
import { zodraLos } from '../../core/vinger.js';
import { kaartVan, topTien, voegToe } from './kies.js';

const SLEUTEL = 'kb-t-home-populair';   // met ophaaldatum `at` (6-maandenregel, core/tmdb/bewaar.js)
let top = tmdbCacheGet(SLEUTEL), bezig = false, straks = 0;
const geduld = maakGeduld();   // mislukt: niet bij elke keer tekenen opnieuw proberen
/** Er is iets binnen: Start opnieuw tekenen, of zodra je er weer komt. En 'Vorige vellen' als dat open staat (vorige.js). */
const tekenen = () => { if (S.tab === 'zoek') buildTab('zoek'); else built.zoek = -1; if (topS()?.k === 'vellen') refreshSheet() };
export const opgehaald = () => zodraLos(tekenen);
/** Mislukt: over ms nog eens tekenen, want dan probeert Start het opnieuw. Op de achtergrond niet: dat komt als je terugkomt. */
export const laterWeer = (was, ms) => { clearTimeout(was); return setTimeout(() => { if (isVoorgrond()) opgehaald() }, ms + 100) };
opOnline(() => geduld.goed());   // weer internet: niet wachten (vellen.js tekent daarna opnieuw)
/** Terug in de app na een misser: meteen nog eens. */
export const bijTerugkomst = g => opVoorgrond(() => { if (g.stuk()) { g.meteen(); opgehaald() } });
bijTerugkomst(geduld);
/** De films met affiche uit een antwoord van TMDB, zonder dubbele. */
export const filmsUit = j => voegToe([], (j.results || []).filter(x => x.poster_path).map(r => kaartVan(metaOf(r))));

const heel = l => topTien(l?.items || []).length > 0;
/** De Top 10 ophalen: één keer per week, vanaf maandag 00:00 (NL). Andere regio: opnieuw. Geeft TMDB er (even) geen tien, dan telt dat als mislukt: de vorige
 *  blijft staan en we vragen het zo nog eens. Zo'n lege lijst bleef eerst de hele week staan. */
export async function haalTop() {
  if (!kanTmdb() || !navigator.onLine || bezig || geduld.nog()) return;
  if (heel(top) && appWeek(top.at) === appWeek(Date.now()) && (top.r || 'NL') === tmdbRegion()) return;
  bezig = true;
  try {
    const items = filmsUit(await tmdb('/trending/movie/week')); if (!heel({ items })) throw new Error('geen hele Top 10');
    top = { at: Date.now(), r: tmdbRegion(), items }; geduld.goed(); cacheSet(SLEUTEL, top); opgehaald();
  } catch (e) { straks = laterWeer(straks, geduld.mis()); if (e.auth) keyBad(); else if (!top) opgehaald() }   // plaatshouders weg
  finally { bezig = false }
}

/** De Top 10 van deze week: [{id, t, y, p, r}], r = jouw cijfer. Leeg als er geen tien zijn. */
export const topFilms = () => topTien(T.key && top?.items || []).map(x => { bekend(x); const d = docOf(x.id); return { ...x, r: d?.logs.length ? d.rating : null } });
/** Allereerste start: de Top 10 komt eraan, dus alvast plaatshouders in dezelfde maten. */
export const topLaadt = () => kanTmdb() && navigator.onLine && !top && !geduld.stuk();

/** Titel en affiche alvast onthouden, zodat het filmscherm meteen iets laat zien. */
export function bekend(x) { if (!META.has(x.id)) META.set(x.id, { id: x.id, t: x.t, ot: '', y: x.y, p: x.p }); return x }

/** Heb je al iets gezien? (Zonder te sorteren: dit vraagt Start bij elke keer tekenen.) */
export const ietsGezien = () => { for (const d of S.docs.values()) if (d.logs.length) return true; return false };
/** Laatst gezien, nieuwste eerst. */
export const recentFilms = n => [...S.docs.values()].filter(d => d.logs.length).map(d => [lastDate(d), d])
  .sort(([x, a], [y, b]) => vgl(y, x) || (b.upd || 0) - (a.upd || 0)).slice(0, n).map(([, d]) => d);
