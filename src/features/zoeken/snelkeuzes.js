// Snelkeuzes bij de filters Studio en Filmreeks: naam (eigennaam, niet vertalen) + vaste TMDB-id.
// Vaste id's, omdat zoeken op naam soms het verkeerde bedrijf geeft (er zijn bijv. twee bedrijven 'A24';
// 'Lucasfilm' gaf 'Luna-Film'). Gecontroleerd op 10 december 2026 via /company/{id} en /search/collection.
// Puur: geen DOM en geen opslag, zodat het te testen is.

/** [naam, TMDB-bedrijfs-id] */
export const STUDIOS = [
  ['A24', 41077], ['Pixar', 3], ['Walt Disney Pictures', 2], ['Marvel Studios', 420], ['Studio Ghibli', 10342],
  ['DreamWorks Animation', 521], ['Warner Bros. Pictures', 174], ['Universal Pictures', 33], ['Lucasfilm', 1],
  ['Blumhouse Productions', 3172], ['Legendary Pictures', 923], ['Illumination', 6704], ['Laika', 11537],
  ['Neon', 90733], ['Lionsgate', 1632], ['Paramount Pictures', 4],
];

/** [naam, TMDB-collectie-id] */
export const COLLS = [
  ['Harry Potter', 1241], ['Star Wars', 10], ['The Lord of the Rings', 119], ['Mission: Impossible', 87359],
  ['John Wick', 404609], ['Fast & Furious', 9485], ['James Bond', 645], ['Toy Story', 10194], ['The Dark Knight', 263],
  ['Jurassic Park', 328], ['Pirates of the Caribbean', 295], ['Shrek', 2150], ['The Hunger Games', 131635],
  ['The Matrix', 2344], ['The Avengers', 86311], ['Dune', 726871], ['Indiana Jones', 84], ['Back to the Future', 264],
];

/** Een snelkeuze geeft een vaste id als tekst ('41077') door; een thema een zoekwoord. Vaste id → getal, anders null. */
export const vasteId = q => /^\d+$/.test(String(q)) ? +q : null;
