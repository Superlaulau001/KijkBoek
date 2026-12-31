// De vier films op je pas zijn je favorieten van Profiel. Hier staat waaruit je kiest als er nog een plek vrij is: je films met de meeste sterren, of wat je zoekt.
// Alleen rekenen; films-screen.js tekent. d = de desc van het venster 'pasFilm': {q}
import { docFor, docOf, favs, filmOf, MAX_FAVS, titelVan } from '../../core/films.js';
import { t } from '../../core/i18n/index.js';
import { store } from '../../core/store/index.js';
import { eigenTreffers, laatstGezien } from '../chat/filmkies-logic.js';
import { toggleFav } from '../film/logic.js';
import { favFilms } from '../profiel/logic.js';
import { gesorteerd } from '../profiel/reken.js';
import { titelStand } from '../zoeken/titels.js';

const AANTAL = 24, titel = d => titelVan(d) || t('ui.onbekendeFilm');
/** De vier plekken op je pas: {id, titel, custom}, of null als er nog een vrij is. Vraagt de posters op. */
export function plekken() { const f = favFilms(); return Array.from({ length: MAX_FAVS }, (_, i) => (f[i] ? { id: f[i].id, titel: titel(f[i]), custom: !!f[i].custom } : null)) }
/** Staan er vier films op? */
export const vol = () => favs().length >= MAX_FAVS;

const metSterren = al => gesorteerd(store.films.all(), 'cijfer').filter(d => d.rating && !d.custom && !al.has(d.id)).slice(0, AANTAL).map(d => ({ id: d.id, t: titelVan(d) }));
/**
 * Waaruit je kunt kiezen. Films die al op je pas staan niet. → {stand, films: [{id, t}], oud, mis}
 * stand: 'sterren' (je hoogste cijfers) of 'gezien' zolang je niets zoekt, 'leeg' (je hebt nog geen films), 'gevonden', 'zoekt', 'niets', of 'dubbel' (die staat er al op).
 * mis: er is niet overal gezocht: 'offline', 'uit' of 'fout'. oud: dit zijn nog de vorige treffers.
 */
export function keuze(d) {
  const al = new Set(favs().map(f => f.id)), nieuw = films => films.filter(f => !al.has(f.id));
  if (!d.q?.trim()) {
    const beste = metSterren(al); if (beste.length) return { stand: 'sterren', films: beste };
    const gezien = nieuw(laatstGezien()); return { stand: gezien.length ? 'gezien' : 'leeg', films: gezien };
  }
  const s = titelStand(d.q), alle = eigenTreffers(d.q, s.films), films = nieuw(alle), mis = ['offline', 'uit', 'fout'].find(k => s[k]);
  return { stand: films.length ? 'gevonden' : alle.length ? 'dubbel' : s.klaar ? 'niets' : 'zoekt', films, oud: !!s.oud, mis };
}

/** Een film op je pas zetten. → 'aan', 'vol', of null (bewaren mislukte: dat heeft de app al gezegd) */
export async function zetErop(id) { const al = docOf(id); return al?.fav ? 'aan' : toggleFav(al || docFor(filmOf(id))) }
/** Een film van je pas halen: hij is geen favoriet meer. Je sterren en je kijkbeurten blijven. → zijn titel, of '' als het niet lukte */
export async function haalEraf(id) { const d = docOf(id), was = d && titel(d); return d?.fav && await toggleFav(d) === 'uit' ? was : '' }
