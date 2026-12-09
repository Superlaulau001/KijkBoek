// Feature import: overstappen van Letterboxd (blijft in de release).
import { registerSheet } from '../../core/router.js';
import { addTexts } from '../../core/i18n/index.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { drawLB, lbDeel } from './screen.js';
import './actions.js';

addTexts('nl', nl, 'import'); addTexts('en', en, 'import');
registerSheet('lb', drawLB);
registerSettingsPart('acties', lbDeel);
