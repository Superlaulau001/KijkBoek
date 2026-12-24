// Feature snel raten: vegen door bekende films, als eigen laag (#swipe) over de pagina waar je bent. De knop (data-act="swipe") staat op de
// quizpagina (features/quiz): wie nog te weinig films heeft voor de filmquiz, komt er zo snel aan.
import './style.css';
import { addTexts } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { onBackupImport } from '../dev/logic.js';
import { importNee } from './logic.js';
import './actions.js';

addTexts('nl', nl, 'snelraten'); addTexts('en', en, 'snelraten');
onBackupImport(data => { if (data && !Array.isArray(data)) importNee(data.swipeNee) });
