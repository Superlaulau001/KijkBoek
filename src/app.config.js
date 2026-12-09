// Centrale app-instellingen. De naam is tijdelijk: verander hem alleen hier.
export const APP_NAME = 'KijkBoek';
// Verhoog bij elke zichtbare wijziging (wordt getoond in Instellingen).
export const VERSION = '10.8';
// TMDB-taal: altijd en-US (titels Engels; beschrijvingen in de app-taal via 'translations').
// De regio staat niet hier maar volgt de instelling (core/settings.js, regio()).
export const TMDB = { language: 'en-US' };
// Datum van de TMDB-gegevens in public/films.json. Na 180 dagen gebruikt de app het bestand niet
// meer (6-maandenregel, zie core/tmdb/bewaar.js). Pas aan als je films.json ververst.
export const FILMS_JSON_DATUM = '2026-12-03';
