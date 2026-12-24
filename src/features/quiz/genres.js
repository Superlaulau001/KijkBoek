// De genres van de filmquiz. De sleutels zijn die van de database (intern.quiz_genres, migratie 38); het getal is hetzelfde genre bij TMDB, om in het
// beheerscherm films voor te stellen. test/quiz-logic.test.js bewaakt dat de twee lijsten gelijk zijn.
import { t } from '../../core/i18n/index.js';

export const GENRES = {
  sciencefiction: 878, horror: 27, komedie: 35, thriller: 53, animatie: 16, misdaad: 80, fantasy: 14, drama: 18, actie: 28, romantiek: 10749,
  avontuur: 12, oorlog: 10752, mysterie: 9648, muziek: 10402, western: 37, geschiedenis: 36, familie: 10751, documentaire: 99
};
const bekend = g => (Object.hasOwn(GENRES, g) ? g : null);
/** 'komedie'. Een genre dat deze versie van de app nog niet kent: zoals het van de server komt. */
export const genreNaam = g => (bekend(g) ? t('quiz.genre.' + g) : String(g ?? ''));
/** Zoals het na 'over' staat: 'komedies', 'horrorfilms'. */
export const genreOver = g => (bekend(g) ? t('quiz.over.' + g) : String(g ?? ''));
/** De naam van de quizgroep: 'Filmquiz: sciencefiction'. */
export const quizNaam = g => t('quiz.titel', { genre: genreNaam(g) });
/** De film waarvan het beeld op de kaart bij Groepen staat: één vaste, bekende film per genre (nummers van TMDB). Nagekeken op de maat van de kaart:
 *  herkenbaar, rustig, en met de gezichten erop. Een nieuw genre krijgt er hier ook een. */
const BEELD = {
  sciencefiction: 62, horror: 694, komedie: 115, thriller: 274, animatie: 129, misdaad: 238, fantasy: 120, drama: 13, actie: 76341, romantiek: 597,
  avontuur: 85, oorlog: 857, mysterie: 546554, muziek: 313369, western: 429, geschiedenis: 872585, familie: 771, documentaire: 515042
};
/** Het nummer van die film. null bij een genre dat deze versie van de app nog niet kent: dan blijft het doek leeg. */
export const beeldFilm = g => (bekend(g) && BEELD[g]) || null;
