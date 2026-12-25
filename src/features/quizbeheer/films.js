// De films van een week kiezen (qbFilms). Elke tik bewaart vanzelf. Tik je snel door, dan gaat er één verzoek tegelijk en telt de laatste stand. Tot de server
// het heeft, blijft je keuze op het toestel staan (toestel.js).
import { VAN_SERVER, zetWeek } from '../../core/gedeeld/quizbeheer.js';
import { store } from '../../core/store/index.js';
import { kanTmdb, tmdb } from '../../core/tmdb/client.js';
import { META, hasFailed, remember, want } from '../../core/tmdb/meta.js';
import { GENRES } from '../quiz/genres.js';
import { MAX_FILMS } from './taken.js';
import { verander, vraagWeek, weekVan } from './logic.js';
import { naarToestel, sleutel, vanToestel, wekenHier } from './toestel.js';

/** 'account:week' → {wens, loopt, fout}. wens = wat je hier veranderde en de server nog niet heeft: [[nummer, erbij of niet]], het oudste vooraan. Alleen dat gaat
 *  mee, en niet de hele lijst: op een ander toestel koos je misschien ook films. */
const keuzes = new Map();
function keuze(quiz) {
  const k = sleutel(quiz), er = keuzes.has(k) ? null : vanToestel('films', k); if (er) keuzes.set(k, { wens: er.wens, loopt: null, fout: null });
  return keuzes.get(k);
}
const bewaarHier = (k, { wens, fout }) => naarToestel('films', [[k, wens.length > 0 && { wens, n: wens.length, mee: !VAN_SERVER.has(fout) }]]);
const samen = (films, wens) => wens.reduce((l, [id, erbij]) => (l.includes(id) === erbij ? l : erbij ? [...l, id] : l.filter(x => x !== id)), films);
export function filmsVan(quiz) { const q = weekVan(quiz); return q ? samen(q.films, keuze(quiz)?.wens || []) : [] }
/** 'bezig', 'bewaard' of de fout. */
export const filmStand = quiz => { const k = keuze(quiz); return !k ? 'bewaard' : k.fout || 'bezig' };
/** Zoveel films staan alleen op dit toestel, omdat bewaren niet lukte. */
export const filmsHier = quiz => { const k = keuze(quiz); return k?.fout ? k.wens.filter(([, erbij]) => erbij).length : 0 };
export function vergeetFilms() { keuzes.clear(); lijsten.clear() }
/** Alles gewist: toestel.js haalt het van het toestel, en dan zetten we hier niets meer terug. */
store.subscribe(e => { if (e.type === 'wis') keuzes.clear() });

/** De naam van een film, of '' als we die nog niet weten (dan wordt hij opgehaald). */
export const titelVan = id => { const m = META.get(id); if (!m) want(id, false); return m?.t || '' };
/** De naam komt er niet (de film bestaat niet meer op TMDB, of TMDB laat ons er niet bij): dan is het nummer alles wat we hebben. */
export const zonderTitel = id => !titelVan(id) && (hasFailed(id) || !kanTmdb());
/** Voor het herkennen in geplakte tekst: ook de titel in het land waar de film vandaan komt. */
export const metTitels = ids => ids.map(id => { const m = META.get(id); if (!m) want(id, false); return { id, titels: [m?.t, m?.ot] } });

/** Een film erbij of eraf. → 'vol' als er al acht zijn. klaar() als er iets verandert, en klaar({ok, vol} of {fout}) als het bewaard is of niet. vol: op een ander
 *  toestel koos je er intussen ook, en samen paste het niet. */
export function wissel(quiz, id, klaar) {
  const er = filmsVan(quiz), erin = er.includes(id); if (!erin && er.length >= MAX_FILMS) return 'vol';
  const sl = sleutel(quiz), k = keuze(quiz) || { wens: [], loopt: null }; Object.assign(k, { wens: [...k.wens.filter(([x]) => x !== id), [id, !erin]], fout: null });
  keuzes.set(sl, k); bewaarHier(sl, k); klaar(); bewaarFilms(quiz, klaar); return '';
}
/** Nog eens, na een fout of een herstart. */
export function nogEens(quiz, klaar) { const k = keuze(quiz); if (!k) return undefined; k.fout = null; klaar(); return bewaarFilms(quiz, klaar) }
/** Alles wat nog niet bewaard is, alsnog. klaar(quiz) geeft wat er daarna moet gebeuren. */
export const filmsAlsnog = klaar => Promise.all(wekenHier('films', keuzes).map(quiz => nogEens(quiz, klaar(quiz))));
/** Eerst kijken wat er nu op de server staat, en daar alleen op toepassen wat je hier veranderde. Wat daar staat gaat voor: samen hooguit acht. */
async function stuur(quiz, sl, k) {
  let mee = [], vol = false; const r = await verander(async () => {
    const er = await vraagWeek(quiz); if (!er.ok) return er; mee = k.wens;
    const wil = samen(er.week.films, mee), past = wil.slice(0, MAX_FILMS); vol = wil.length > MAX_FILMS;
    return String(past) === String(er.week.films) ? er : zetWeek(quiz, { films: past });
  });
  if (r.ok || r.fout === 'te-laat') k.wens = k.wens.filter(x => !mee.includes(x));   // te laat: de quiz is begonnen, dus dit hoeft niet meer
  k.fout = r.fout || null; if (r.fout !== 'weg' && keuzes.get(sl) === k) bewaarHier(sl, k); return { ...r, vol };
}
function bewaarFilms(quiz, klaar) {
  const sl = sleutel(quiz), k = keuzes.get(sl);
  return k.loopt ||= (async () => {
    let r, vol = false; try { do { r = await stuur(quiz, sl, k); vol ||= r.vol } while (r.ok && k.wens.length) } finally { k.loopt = null }
    if (r.ok) keuzes.delete(sl); klaar({ ...r, vol });
  })();
}

// ---------- voorstellen ----------
const lijsten = new Map();   // genre → {ids, pagina, paginas, loopt, fout}
/** Bekende films in dit genre: {ids, stand: 'laden' | 'klaar' | 'fout' | 'uit', meer}. */
export function voorstellen(genre) {
  const l = lijsten.get(genre); if (!kanTmdb() && !l?.ids.length) return { ids: [], stand: 'uit', meer: false };
  return { ids: l?.ids || [], stand: !l || l.loopt ? 'laden' : l.fout ? 'fout' : 'klaar', meer: !!l && l.pagina < l.paginas };
}
/** Haal (nog) een bladzijde op. Alleen op genre en hoe bekend een film is. */
export async function haalVoorstellen(genre, klaar) {
  const l = lijsten.get(genre) || { ids: [], pagina: 0, paginas: 1 }; if (l.loopt || !kanTmdb() || !GENRES[genre]) return;
  Object.assign(l, { loopt: true, fout: false }); lijsten.set(genre, l); klaar();
  try {
    const r = await tmdb('/discover/movie', { with_genres: GENRES[genre], sort_by: 'vote_count.desc', include_adult: 'false', page: l.pagina + 1 });
    const nieuw = (r.results || []).filter(x => x?.id && !x.adult).map(x => remember(x).id);
    Object.assign(l, { ids: [...new Set([...l.ids, ...nieuw])], pagina: l.pagina + 1, paginas: Math.min(r.total_pages || 1, 10) });
  } catch (e) { console.warn('Films voorstellen mislukt:', e); l.fout = true }
  l.loopt = false; klaar();
}
