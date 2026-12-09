// Feature Instellingen: sheets 'settings' (Gegevens) en 'services' (Mijn diensten).
import { registerSheet } from '../../core/router.js';
import { registerSheetRefresh, keepTop } from '../../core/sheets.js';
import { addTexts } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { drawSettings, drawServices } from './screen.js';
import './actions.js';

addTexts('nl', nl, 'instellingen'); addTexts('en', en, 'instellingen');
registerSheet('settings', drawSettings);
registerSheet('services', drawServices);
registerSheetRefresh('services', keepTop);
