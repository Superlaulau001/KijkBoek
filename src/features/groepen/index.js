// Feature groepen: het deel Groepen in de Vrienden-tab, de groep met zijn zaal, een nieuwe groep en het menu van een groep.
import { registerSheet } from '../../core/router.js';
import { registerSheetRefresh, keepTop } from '../../core/sheets.js';
import { addTexts } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { drawGroep } from './screen.js';
import { drawNieuweGroep, drawGroepMenu } from './nieuw-screen.js';
import './actions.js';
import './style.css';
import './zaal.css';

addTexts('nl', nl, 'groepen'); addTexts('en', en, 'groepen');
registerSheet('groep', drawGroep); registerSheet('nieuweGroep', drawNieuweGroep); registerSheet('groepMenu', drawGroepMenu);
registerSheetRefresh('groep', keepTop);
