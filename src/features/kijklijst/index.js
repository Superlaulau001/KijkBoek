// Feature kijklijst: het onderdeel Kijklijst op Profiel (features/profiel) en 'Kies er een voor mij'.
import { onRender } from '../../core/shell.js';
import { addTexts } from '../../core/i18n/index.js';
import { registerPickHeader } from '../film/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import './style.css';
import { watchPickHeader } from './screen.js';
import { haalOp } from './logic.js';
import './actions.js';

addTexts('nl', nl, 'kijklijst'); addTexts('en', en, 'kijklijst');
registerPickHeader('watch', watchPickHeader);
onRender(haalOp);
