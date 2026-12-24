// Feature quizprijs: wat Fillem in de chat stuurt over de filmquiz, het kaartje dat de winnaar invult, en de bioscoopkaartjes bekijken.
// De gegevens komen uit quiz/bron.js (echt of voorbeeld).
import { addTexts } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import './style.css';

addTexts('nl', nl, 'quizprijs'); addTexts('en', en, 'quizprijs');
