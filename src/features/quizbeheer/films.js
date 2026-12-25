// De films van een week kiezen (qbFilms). Elke tik bewaart vanzelf. Tik je snel door, dan gaat er één verzoek tegelijk en telt de laatste stand.
import { onthoudenAccount } from '../../core/auth/index.js';
import { zetWeek } from '../../core/gedeeld/quizbeheer.js';
import { kanTmdb, tmdb } from '../../core/tmdb/client.js';
import { META, hasFailed, remember, want } from '../../core/tmdb/meta.js';
import { GENRES } from '../quiz/genres.js';
import { MAX_FILMS } from './taken.js';
import { verander, weekVan } from './logic.js';

/** 'account:week' → {wil: [nummers], loopt, fout}: wat je koos en nog niet op de server staat. */
const keuzes = new Map(), sleutel = quiz => `${onthoudenAccount()?.id || ''}:${quiz}`;
export const filmsVan = quiz => keuzes.get(sleutel(quiz))?.wil ?? weekVan(quiz)?.films ?? [];
/** 'bezig', 'bewaard' of de fout. */
export const filmStand = quiz => { const k = keuzes.get(sleutel(quiz)); return !k ? 'bewaard' : k.fout || 'bezig' };
export function vergeetFilms() { keuzes.clear(); lijsten.clear() }

/** De naam van een film, of '' als we die nog niet weten (dan wordt hij opgehaald). */
export const titelVan = id => { const m = META.get(id); if (!m) want(id, false); return m?.t || '' };
/** De naam komt er niet (de film bestaat niet meer op TMDB, of TMDB laat ons er niet bij): dan is het nummer alles wat we hebben. */
export const zonderTitel = id => !titelVan(id) && (hasFailed(id) || !kanTmdb());
/** Voor het herkennen in geplakte tekst: ook de titel in het land waar de film vandaan komt. */
export const metTitels = ids => ids.map(id => { const m = META.get(id); if (!m) want(id, false); return { id, titels: [m?.t, m?.ot] } });

/** Een film erbij of eraf. → 'vol' als er al acht zijn. klaar() als er iets verandert, ook als het bewaard is. */
export function wissel(quiz, id, klaar) {
  const nu = filmsVan(quiz), erin = nu.includes(id); if (!erin && nu.length >= MAX_FILMS) return 'vol';
  const k = keuzes.get(sleutel(quiz)) || {}; Object.assign(k, { wil: erin ? nu.filter(x => x !== id) : [...nu, id], fout: null });
  keuzes.set(sleutel(quiz), k); klaar(); bewaarFilms(quiz, klaar); return '';
}
/** Nog eens, na een fout. */
export const nogEens = (quiz, klaar) => { const k = keuzes.get(sleutel(quiz)); if (k) { k.fout = null; klaar(); bewaarFilms(quiz, klaar) } };
/** Alles wat eerder niet bewaard kon worden, alsnog. klaar(quiz) geeft wat er daarna moet gebeuren. */
export function filmsAlsnog(klaar) {
  for (const [sl, { fout }] of keuzes) { const quiz = sl.split(':')[1]; if (fout && sl === sleutel(quiz)) nogEens(quiz, klaar(quiz)) }
}
async function bewaarFilms(quiz, klaar) {
  const sl = sleutel(quiz), k = keuzes.get(sl); if (k.loopt) return;
  k.loopt = true; let r;
  do {   // koos je er intussen nog een, dan gaat die er meteen achteraan
    const { wil } = k; r = await verander(() => zetWeek(quiz, { films: wil })); if (r.ok && k.wil === wil) keuzes.delete(sl);
  } while (r.ok && keuzes.get(sl) === k);
  k.loopt = false; if (r.fout) k.fout = r.fout;
  klaar(r);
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
