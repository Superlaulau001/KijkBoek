// Feature kijklijst: het venster 'kijklijst' (de eerste lijst bij Lijsten op Profiel) en zijn menu.
import { registerSheet } from '../../core/router.js';
import { registerSheetRefresh, keepTop } from '../../core/sheets.js';
import { addTexts, t } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import './style.css';
import { drawKijklijst, drawKijkMenu } from './screen.js';
import './actions.js';

addTexts('nl', nl, 'kijklijst'); addTexts('en', en, 'kijklijst');
registerSheet('kijklijst', drawKijklijst, { account: 'kijklijst', pad: 'kijklijst', onder: ['profiel', 'lijsten'], titel: () => t('ui.kijklijst') });
registerSheet('kijkMenu', drawKijkMenu, { account: 'kijklijst' });
registerSheetRefresh('kijklijst', keepTop);
