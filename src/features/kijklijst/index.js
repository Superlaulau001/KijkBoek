// Feature kijklijst: het venster 'kijklijst' (de eerste lijst bij Lijsten op Profiel) en 'Kies er een voor mij'.
import { registerSheet } from '../../core/router.js';
import { registerSheetRefresh, keepTop } from '../../core/sheets.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { registerPickHeader } from '../film/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import './style.css';
import { drawKijklijst, watchPickHeader } from './screen.js';
import './actions.js';

addTexts('nl', nl, 'kijklijst'); addTexts('en', en, 'kijklijst');
registerPickHeader('watch', watchPickHeader);
registerSheet('kijklijst', drawKijklijst, { account: 'kijklijst', pad: 'kijklijst', onder: ['profiel', 'lijsten'], titel: () => t('ui.kijklijst') });
registerSheetRefresh('kijklijst', keepTop);
