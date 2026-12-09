// Feature film: het filmscherm (sheet 'film', route 'film'), reviews, deelkaartje en 'film zelf toevoegen'.
// Andere features gebruiken parts.js (posters, filmrijen) en openFilm() uit actions.js.
import { registerSheet, registerRoute } from '../../core/router.js';
import { registerSheetRefresh } from '../../core/sheets.js';
import { addTexts } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { drawFilm, refreshFilm } from './screen.js';
import { drawReviews } from './reviews.js';
import { drawAdd } from './add.js';
import { initStars } from './stars.js';
import { openFilm } from './actions.js';

addTexts('nl', nl, 'film'); addTexts('en', en, 'film');
registerSheet('film', drawFilm);
registerSheet('reviews', drawReviews);
registerSheet('add', drawAdd);
registerSheetRefresh('film', refreshFilm);
registerRoute('film', ({ id }) => openFilm(id));
initStars();
