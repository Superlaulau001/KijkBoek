// Feature import: importeren van Letterboxd (blijft in de release).
import { registerSheet } from '../../core/router.js';
import { registerSheetRefresh, drawTop } from '../../core/sheets.js';
import { addTexts } from '../../core/i18n/index.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { drawLB, drawLbStart, lbDeel, lbRegel } from './screen.js';
import './actions.js';
import './style.css';

addTexts('nl', nl, 'import'); addTexts('en', en, 'import');
registerSheet('lb', drawLB); registerSheet('lbStart', drawLbStart);
registerSheetRefresh('lb', drawTop);   // zo wacht het ook tot je het venster loslaat (actions.js, laatZien)
registerSettingsPart('films', lbRegel); registerSettingsPart('acties', lbDeel);
