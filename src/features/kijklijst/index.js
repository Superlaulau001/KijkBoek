// Feature kijklijst: de pagina 'kijk' en 'Wat zal ik kijken?'.
import { registerTab } from '../../core/router.js';
import { addTexts } from '../../core/i18n/index.js';
import { registerPickHeader } from '../film/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { viewWatch, watchPickHeader } from './screen.js';
import { beginStand } from './logic.js';
import './actions.js';

addTexts('nl', nl, 'kijklijst'); addTexts('en', en, 'kijklijst');
registerTab({ id: 'kijk', view: viewWatch, reset: beginStand, nav: false });
registerPickHeader('watch', watchPickHeader);
