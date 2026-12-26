// De films van een week kiezen (qbFilms). Elke tik bewaart vanzelf. Tik je snel door, dan gaat er één verzoek tegelijk en telt de laatste stand. Tot de server
// het heeft, blijft je keuze op het toestel staan (toestel.js).
import { VAN_SERVER, zetWeek } from '../../core/gedeeld/quizbeheer.js';
import { store } from '../../core/store/index.js';
import { kanTmdb, tmdb } from '../../core/tmdb/client.js';
import { META, hasFailed, remember, want } from '../../core/tmdb/meta.js';
import { GENRES } from '../quiz/genres.js';
import { MAX_FILMS, MIN_FILMS, magKlaarzetten } from './taken.js';
import { nu, opWeek, verander, vraagWeek, weekVan } from './logic.js';
import { naarToestel, sleutel, vanToestel, wekenHier } from './toestel.js';
import { kanNog } from './vragen.js';

/** 'account:week' → {wens, vers, loopt, nog, zelf, fout, vol}. wens = wat je hier veranderde en de server nog niet heeft: [[nummer, erbij of niet]], het
 *  oudste vooraan. Alleen dat gaat mee, en niet de hele lijst: op een ander toestel koos je misschien ook films. vers = je tikte net, dus dit is de eerste
 *  poging. vol = samen met dat andere toestel zijn het er te veel: wat er niet bij past, wacht tot er plek is. zelf: zie bewaarFilms. */
const keuzes = new Map();
function keuze(quiz) {
  const k = sleutel(quiz), er = keuzes.has(k) ? null : vanToestel('films', k); if (er) keuzes.set(k, { wens: er.wens, loopt: null, fout: null });
  return keuzes.get(k);
}
const bewaarHier = (k, { wens, fout, vol }) => naarToestel('films', [[k, wens.length > 0 && { wens, n: wens.length, mee: !vol && !VAN_SERVER.has(fout) }]]);
const samen = (films, wens) => wens.reduce((l, [id, erbij]) => (l.includes(id) === erbij ? l : erbij ? [...l, id] : l.filter(x => x !== id)), films);
export function filmsVan(quiz) { const q = weekVan(quiz); return q ? samen(q.films, keuze(quiz)?.wens || []) : [] }
/** 'bezig', 'bewaard' of de fout. Te weinig is geen fout: zie filmsHier. */
export const filmStand = quiz => { const k = keuze(quiz); return !k ? 'bewaard' : !k.fout || k.fout === 'te-weinig' ? 'bezig' : k.fout };
/** Wat er van je keuze alleen op dit toestel staat, of null als de server alles heeft. wat: 'bezig' (je tikte net, het is onderweg), 'los' (dat lukte niet, of
 *  moet nog), 'veel' (samen met een ander toestel meer dan acht) of 'weinig' (het gaat er pas heen als het er vijf zijn). n = zoveel wijzigingen, eraf = er
 *  gaat ook een film af, nog = zoveel zijn het er te veel of te weinig, over = de titels die er nu niet bij passen, als we die allemaal weten. nee: zie
 *  alleenHier in vragen.js. */
export function filmsHier(quiz) {
  const k = keuze(quiz), films = filmsVan(quiz); if (!k?.wens.length) return null;
  const veel = films.slice(MAX_FILMS), over = veel.map(titelVan), weinig = MIN_FILMS - films.length;
  const wat = veel.length ? 'veel' : k.fout === 'te-weinig' && weinig > 0 ? 'weinig' : k.vers && k.loopt ? 'bezig' : 'los';
  return { wat, n: k.wens.length, eraf: k.wens.some(([, erbij]) => !erbij), nog: veel.length || weinig, over: over.every(Boolean) ? over : [], nee: VAN_SERVER.has(k.fout) };
}
/** Een week komt opnieuw binnen. Wat er daar al zo staat, hoeft niet meer: je tik kwam aan en alleen het antwoord niet, of je koos op een ander toestel
 *  hetzelfde. Niet zolang er iets onderweg is: dan kan deze week nog van ervoor zijn. Haalde je een film weg en zet je hem meteen terug, dan lijkt hij er
 *  nog te staan, en is hij even later weg. */
opWeek(({ week }) => {
  const sl = sleutel(week.id), k = keuze(week.id); if (!k?.wens.length || k.loopt) return;
  k.wens = k.wens.filter(([id, erbij]) => week.films.includes(id) !== erbij); bewaarHier(sl, k); if (!k.wens.length) keuzes.delete(sl);
});
export function vergeetFilms() { keuzes.clear(); lijsten.clear() }
/** Alles gewist: toestel.js haalt het van het toestel, en dan zetten we hier niets meer terug. */
store.subscribe(e => { if (e.type === 'wis') keuzes.clear() });

/** De naam van een film, of '' als we die nog niet weten (dan wordt hij opgehaald). */
export const titelVan = id => { const m = META.get(id); if (!m) want(id, false); return m?.t || '' };
/** De naam komt er niet (de film bestaat niet meer op TMDB, of TMDB laat ons er niet bij): dan is het nummer alles wat we hebben. */
export const zonderTitel = id => !titelVan(id) && (hasFailed(id) || !kanTmdb());
/** Voor het herkennen in geplakte tekst: ook de titel in het land waar de film vandaan komt. */
export const metTitels = ids => ids.map(id => { const m = META.get(id); if (!m) want(id, false); return { id, titels: [m?.t, m?.ot] } });

/** Een film erbij of eraf. → 'vol' als er al acht zijn. klaar() als er iets verandert, en klaar({ok, vol} of {fout}) als het bewaard is of niet. */
export function wissel(quiz, id, klaar) {
  const er = filmsVan(quiz), erin = er.includes(id); if (!erin && er.length >= MAX_FILMS) return 'vol';
  const sl = sleutel(quiz), k = keuze(quiz) || { wens: [], loopt: null }, wacht = er.length < MIN_FILMS && weekVan(quiz)?.films.length >= MIN_FILMS;
  Object.assign(k, { wens: [...k.wens.filter(([x]) => x !== id), [id, !erin]], vers: true, fout: null, vol: false });
  keuzes.set(sl, k); bewaarHier(sl, k); klaar(); bewaarFilms(quiz, klaar, erin && !wacht); return '';
}
/** Nog eens, op de knop na een fout. */
export function nogEens(quiz, klaar) {
  const k = keuze(quiz); if (!k) return undefined; Object.assign(k, { vers: true, fout: null }); klaar(); return bewaarFilms(quiz, klaar);
}
/** Wat nog niet bewaard is, alsnog. Tot dat lukt, blijft staan dat het nog niet bewaard is. */
export const filmsNog = (quiz, klaar) => { const k = keuze(quiz); return k && (k.loopt || bewaarFilms(quiz, klaar)) };
/** Hetzelfde, voor elke week. klaar(quiz) geeft wat er daarna moet gebeuren. */
export const filmsAlsnog = klaar => Promise.all(wekenHier('films', keuzes).map(quiz => filmsNog(quiz, klaar(quiz))));
/** Eerst kijken wat er nu op de server staat, en daar alleen op toepassen wat je hier veranderde. Wat daar staat gaat voor: samen hooguit acht. */
async function stuur(quiz, sl, k, zelf) {
  let mee = [], past = [], week = null; const r = await verander(async () => {
    const er = await vraagWeek(quiz); if (!er.ok) return er; week = er.week; const daar = week.films, nee = fout => ({ ...er, ok: false, fout });
    mee = k.wens; past = samen(daar, mee).slice(0, MAX_FILMS); if (mee.length && !magKlaarzetten(week, nu())) return nee('te-laat');
    if (!zelf && daar.length >= MIN_FILMS && past.length < MIN_FILMS) return nee('te-weinig');
    return String(past) === String(daar) ? er : zetWeek(quiz, { films: past });
  });
  const over = ([id, erbij]) => !!r.ok && erbij && !past.includes(id);   // paste er niet bij: dat blijft hier wachten
  // te laat: de quiz is begonnen. Kan hij niet meer naar een ander moment, dan hoeft dit ook niet meer
  if (r.ok || (r.fout === 'te-laat' && !kanNog(week))) k.wens = k.wens.filter(x => !mee.includes(x) || over(x));
  Object.assign(k, { vers: k.nog, fout: (!k.nog && r.fout) || null, vol: mee.some(over) });   // tikte je intussen door, dan is die tik nu aan de beurt
  if (r.fout !== 'weg' && keuzes.get(sl) === k) bewaarHier(sl, k); return { ...r, vol: k.vol };
}
/** Staan er op de server vijf of meer, dan worden het er daar alleen te weinig als je er net zelf een weghaalde (zelf). Anders wacht het hier tot het er vijf
 *  zijn. */
function bewaarFilms(quiz, klaar, zelf = false) {
  const sl = sleutel(quiz), k = keuzes.get(sl); k.nog = true; k.zelf ||= zelf;
  return k.loopt ||= (async () => {
    let r = {}; const ronde = () => { const mag = k.zelf; k.nog = k.zelf = false; return stuur(quiz, sl, k, mag) };
    try { while (k.nog && r.fout !== 'weg') r = await ronde() } finally { k.loopt = null }
    if (r.ok && !k.wens.length) keuzes.delete(sl); klaar(r);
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
