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
