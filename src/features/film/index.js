// Feature film: het filmscherm (sheet 'film', route 'film'), reviews, deelkaartje en 'film zelf toevoegen'.
// Andere features gebruiken parts.js (posters, filmrijen) en openFilm() uit actions.js.
import { registerSheet, registerRoute } from '../../core/router.js';
import { registerSheetRefresh } from '../../core/sheets.js';
import { addTexts } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import './style.css';
import { drawFilm, drawPoster, refreshFilm } from './screen.js';
import { drawReviews, preloadReviews } from './reviews.js';
import { cur } from './logic.js';
import { drawAdd } from './add.js';
import { initStars } from './stars.js';
import { openFilm, naProfiel } from './actions.js';
import { laadBioscoop } from './kaartjes.js';
import { opRustigMoment } from '../../core/rust.js';
import { opVoorgrond } from '../../core/levensloop.js';

addTexts('nl', nl, 'film'); addTexts('en', en, 'film');
// reviews alvast op de achtergrond ophalen (na 0,6 s), zodat de knop 'Reviews' meteen iets laat zien; daarna tekenen
registerSheet('film', desc => { const c = cur(); if (c) { preloadReviews(c.f.id); naProfiel(c) } drawFilm(desc) });
registerSheet('reviews', drawReviews);
registerSheet('add', drawAdd);
registerSheet('filmPoster', drawPoster);
registerSheetRefresh('film', refreshFilm);
registerRoute('film', ({ id }) => openFilm(id));
initStars();
// welke films nu in de bioscoop draaien (voor de kaartjesknop): na het opstarten, en weer als de app voorop komt (nieuwe dag)
opRustigMoment(laadBioscoop); opVoorgrond(laadBioscoop);
