// Feature film: het filmscherm (sheet 'film', route 'film') met zijn menu ('filmMenu'), reviews, deelkaartje en 'film zelf toevoegen'.
// Andere features gebruiken parts.js (posters, filmrijen) en openFilm() uit actions.js.
import { registerSheet, registerRoute } from '../../core/router.js';
import { registerSheetRefresh, drawTop } from '../../core/sheets.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { openOnbekend } from '../../ui/onbekend.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import './style.css';
import './menu.css';
import './groot.css';
import { drawFilm, drawPoster, refreshFilm } from './screen.js';
import { drawMenu, werkMenuBij } from './menu.js';
import './menu-actions.js';
import { drawReviews, preloadReviews } from './reviews.js';
import { cur, titelBekend, bestaatNiet, eldersVeranderd, hooguitVier } from './logic.js';
import { docOf, titelVan } from '../../core/films.js';
import { store } from '../../core/store/index.js';
import { toast } from '../../core/toast.js';
import { drawAdd } from './add.js';
import { initStars, veegt } from './stars.js';
import { openFilm, filmVan, naProfiel, nuBewaren } from './actions.js';
import { laadBioscoop } from './kaartjes.js';
import { opRustigMoment } from '../../core/rust.js';
import { opVoorgrond } from '../../core/levensloop.js';

addTexts('nl', nl, 'film'); addTexts('en', en, 'film');
// reviews alvast op de achtergrond ophalen (na 0,6 s), zodat de knop 'Reviews' meteen iets laat zien; daarna tekenen
registerSheet('film', desc => { nuBewaren(); const c = cur(); if (c && bestaatNiet(c)) return openOnbekend(); if (c) { preloadReviews(c.f.id); naProfiel(c) } drawFilm(desc) },
  { pad: 'film', id: d => d.cur.f.id, van: filmVan, titel: d => (bestaatNiet(d.cur) ? t('ui.geenPaginaKop') : titelBekend(d.cur.f.id)), weg: d => d.cur.f.custom && !docOf(d.cur.f.id), attr: 'open' });
registerSheet('filmMenu', drawMenu);
registerSheet('reviews', drawReviews);
registerSheet('add', drawAdd);
registerSheet('filmPoster', drawPoster);
registerSheetRefresh('film', d => (bestaatNiet(d.cur) ? drawTop() : refreshFilm(d)));
registerSheetRefresh('filmMenu', d => { if (eldersVeranderd(d.cur) && !d.cur.bezig && !veegt()) werkMenuBij(d.cur) });
registerRoute('film', ({ id }) => openFilm(id));
initStars();
store.subscribe(e => { const [d] = e.type === 'sync' && e.heel ? hooguitVier() : []; if (d) toast(t('film.favTeVeel', { titel: titelVan(d) })) });
// welke films nu in de bioscoop draaien (voor de kaartjesknop): na het opstarten, en weer als de app voorop komt (nieuwe dag)
opRustigMoment(laadBioscoop); opVoorgrond(laadBioscoop);
