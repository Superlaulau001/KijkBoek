// Filters voor bladeren: welke er zijn, hun labels (chips), combineren en de TMDB-zoekopdracht.
// S.flt is het actieve filter, bijv. {genres:[35], decade:1990, serv:true}.
import { S } from '../../core/shell.js';
import { SERV } from '../../core/diensten.js';
import { seasonName } from '../../core/seizoenen.js';
import { t } from '../../core/i18n/index.js';
import { RUNTIMES, maakQuery } from './query.js';

S.flt = {};
const GIDS = [28, 12, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 53, 10752, 37];
export const genres = () => GIDS.map(id => [id, t('zoeken.genre.' + id)]);
/** Alle genres met animatie erbij, op naam (de open pagina van Zoeken). */
export const genresOpNaam = () => [...genres(), [16, t('zoeken.genre.16')]].sort((a, b) => a[1].localeCompare(b[1]));
export const genreName = id => t('zoeken.genre.' + id);
/** Genrenaam bij een TMDB-genre-id (ook animatie), of '' als onbekend. */
export const genreLabel = id => GIDS.includes(id) || id === 16 ? genreName(id) : '';
/** Zo noemt TMDB een genre bij een film: altijd in het Engels, en zonder id erbij. */
const TMDB_NAAM = { Action: 28, Adventure: 12, Animation: 16, Comedy: 35, Crime: 80, Documentary: 99, Drama: 18, Family: 10751, Fantasy: 14, History: 36,
  Horror: 27, Music: 10402, Mystery: 9648, Romance: 10749, 'Science Fiction': 878, Thriller: 53, War: 10752, Western: 37 };
/** De genrenaam van TMDB in de taal van de app. Kennen we hem niet (TV Movie), dan blijft hij zoals hij is. */
export const genreNaam = en => genreLabel(TMDB_NAAM[en]) || en;
const THEMEQ = ['heist', 'time travel', 'outer space', 'revenge', 'sports', 'superhero', 'zombie', 'artificial intelligence', 'serial killer', 'spy', 'mafia', 'dystopia', 'natural disaster', 'survival', 'courtroom', 'coming of age', 'road trip', 'prison'];
export const themes = () => THEMEQ.map(q => [t('zoeken.thema.' + q), q]);
export const runtimes = () => RUNTIMES.map(([k]) => [k, t('zoeken.looptijd.' + k)]);
export const certs = () => ['AL', '6', '9', '12', '14', '16'].map(k => [k, t('zoeken.cert.' + k)]);
const LANGK = ['en', 'nl', 'fr', 'es', 'it', 'de', 'ko', 'ja', 'zh', 'hi', 'da', 'sv', 'no', 'tr', 'pt', 'ru', 'pl', 'th'];
export const langs = () => LANGK.map(k => [k, t('zoeken.taal.' + k)]);
// studio's en filmreeksen (eigennamen, niet vertalen) staan met vaste TMDB-id's in snelkeuzes.js
export { STUDIOS, COLLS } from './snelkeuzes.js';
const FKEYS = ['serv', 'year', 'decade', 'recent', 'soon', 'classic', 'genre', 'anim', 'theme', 'truestory', 'season', 'runtime', 'cert', 'lang', 'studio', 'coll', 'crew', 'cast', 'pop', 'top', 'gems', 'like'];
export const filterName = k => t('zoeken.filter.' + k);
export const FGROUPS = [['kijken', ['serv']], ['tijd', ['year', 'decade', 'recent', 'soon', 'classic']], ['soort', ['genre', 'anim', 'theme', 'truestory', 'season', 'runtime', 'cert']], ['herkomst', ['lang', 'studio', 'coll']], ['mensen', ['crew', 'cast']], ['lijsten', ['pop', 'top', 'gems', 'like']]];
/** Filters die je met één tik aan/uit zet: sleutel → [veld, waarde]. */
export const TOGGLES = { serv: ['serv', true], recent: ['time', 'recent'], soon: ['time', 'soon'], classic: ['time', 'classic'], truestory: ['truestory', true], pop: ['list', 'pop'], top: ['list', 'top'], gems: ['list', 'gems'] };
export const decLabel = d => t('zoeken.jaren', { d: d < 2000 ? String(d).slice(2) : d });

/** Label van filter k als hij aan staat, anders ''. */
export function chipFor(k) {
  const F = S.flt, c = s => t('zoeken.chip.' + s);
  switch (k) {
    case 'serv': return F.serv && SERV.size ? c('serv') : '';   // geen diensten (meer): dan doet het filter niets
    case 'year': return F.year ? String(F.year) : ''; case 'decade': return F.decade ? decLabel(F.decade) : '';
    case 'recent': case 'soon': case 'classic': return F.time === k ? c(k) : '';
    case 'genre': return (F.genres || []).map(genreName).join(', ');
    case 'anim': return F.anim === 'only' || F.anim === 'none' ? c('anim.' + F.anim) : '';
    case 'theme': return F.theme ? F.theme.name : ''; case 'truestory': return F.truestory ? c('truestory') : '';
    case 'season': return F.season ? seasonName(F.season) : ''; case 'runtime': return F.runtime ? c('runtime.' + F.runtime) : '';
    case 'cert': return F.cert ? (F.cert === 'AL' ? t('zoeken.cert.AL') : t('zoeken.chip.cert', { n: F.cert })) : ''; case 'lang': return F.lang ? t('zoeken.taal.' + F.lang) : '';
    case 'studio': return F.studio ? F.studio.name : ''; case 'coll': return F.coll ? F.coll.name : '';
    case 'crew': return F.crew ? t('zoeken.chip.crew', { naam: F.crew.name }) : ''; case 'cast': return F.cast ? F.cast.name : '';
    case 'pop': case 'top': case 'gems': return F.list === k ? c(k) : '';
    case 'like': return F.like ? t('zoeken.chip.like', { naam: F.like.name }) : '';
  }
  return '';
}
/** Actieve filters als chips: [{k, l}] (elk genre apart). */
export function activeChips() {
  const out = [];
  for (const k of FKEYS) { if (k === 'genre') { (S.flt.genres || []).forEach(id => out.push({ k: 'genre:' + id, l: genreName(id) })); continue } const l = chipFor(k); if (l) out.push({ k, l }) }
  return out;
}
/** Filter zetten. Reeks, 'lijkt op' en lijsten staan altijd alleen; tijdfilters sluiten elkaar uit. */
export function setF(k, v) {
  const F = S.flt;
  if (k === 'coll' || k === 'like' || k === 'list') { S.flt = v == null ? {} : { [k]: v }; return }
  delete F.coll; delete F.like; delete F.list;
  if (['year', 'decade', 'time'].includes(k)) { delete F.year; delete F.decade; delete F.time }
  if (v == null || v === false || (Array.isArray(v) && !v.length)) delete F[k]; else F[k] = v;
}
export function removeF(key) {
  const F = S.flt;
  if (key.startsWith('genre:')) { const id = key.slice(6); F.genres = id === '*' ? [] : (F.genres || []).filter(g => String(g) !== id); if (!F.genres.length) delete F.genres; return }
  if (TOGGLES[key]) { const [fk] = TOGGLES[key]; delete F[fk]; return }
  delete F[key];
}
/** Tik op een aan/uit-filter. Geeft false als k geen aan/uit-filter is. */
export function toggleF(k) { if (!TOGGLES[k]) return false; const [fk, fv] = TOGGLES[k]; setF(fk, S.flt[fk] === fv ? null : fv); return true }
/** Filter k uit een keuzelijst (pills): nogmaals tikken haalt hem weg. */
export function pickF(k, v) { const val = k === 'year' || k === 'decade' ? +v : v; setF(k, String(S.flt[k]) === String(val) ? null : val) }
export function toggleGenre(id) { const g = S.flt.genres || []; setF('genres', g.includes(id) ? g.filter(x => x !== id) : [...g, id]) }

const TIMEK = ['year', 'decade', 'recent', 'soon', 'classic'], LISTK = ['pop', 'top', 'gems'];
/** Kan filter k er nog bij (of staat hij al aan)? */
export function fAvail(k) {
  const F = S.flt;
  if (chipFor(k)) return true;
  if (k === 'serv' && !SERV.size) return false;
  if (F.coll || F.like || F.list) return false;
  if (k === 'coll' || k === 'like' || LISTK.includes(k)) return !activeChips().length;
  if (TIMEK.includes(k) && (F.year || F.decade || F.time)) return false;
  return true;
}
export const anyFree = () => FKEYS.some(k => !chipFor(k) && fAvail(k));

/** De TMDB-opdracht bij het huidige filter (zie query.js). */
export const brQuery = (F = S.flt) => maakQuery(F);

/* suggesties onder 'Waar heb je zin in?': zie suggesties.js */
export { kprofs } from './suggesties.js';
