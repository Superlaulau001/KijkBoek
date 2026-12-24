// Feature quizprijs: wat Fillem in de chat stuurt over de filmquiz (kaart-screen.js), het kaartje dat de winnaar invult (formulier-screen.js, film-screen.js), en
// de bioscoopkaartjes bekijken (bekijk.js). De gegevens komen uit quiz/bron.js (echt of voorbeeld). Knoppen: actions.js.
import { addTexts } from '../../core/i18n/index.js';
import { opOnline, opVoorgrond } from '../../core/levensloop.js';
import { bijUitloggen } from '../../core/sessie.js';
import { opWijziging } from '../quiz/bron.js';
import { vergeetConcepten } from './concept.js';
import { hertekenen, vergeetStand, weer } from './logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import './actions.js';
import './style.css';
import './formulier.css';
import './bekijk.css';

addTexts('nl', nl, 'quizprijs'); addTexts('en', en, 'quizprijs');
opWijziging(hertekenen); opOnline(weer); opVoorgrond(weer);
bijUitloggen(() => { vergeetStand(); vergeetConcepten() });
