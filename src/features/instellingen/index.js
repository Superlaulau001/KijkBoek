// Feature Instellingen: sheets 'settings' (Gegevens) en 'services' (Mijn diensten).
import { registerSheet } from '../../core/router.js';
import { registerSheetRefresh, keepTop } from '../../core/sheets.js';
import { addTexts, t } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { drawSettings, drawServices, verversInstellingen } from './screen.js';
import './actions.js';

addTexts('nl', nl, 'instellingen'); addTexts('en', en, 'instellingen');
registerSheet('settings', drawSettings, { pad: 'instellingen', onder: ['profiel'], titel: () => t('profiel.instellingen') });
registerSheet('services', drawServices, { account: 'diensten', onder: ['profiel'], titel: () => t('instellingen.dienstenTitel') });
registerSheetRefresh('services', keepTop); registerSheetRefresh('settings', verversInstellingen);
