// Feature snel raten: swipe door bekende films (eigen laag #swipe; sinds 13.6 zonder eigen knop, zie docs/later.md).
import './style.css';
import { addTexts } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { onBackupImport } from '../dev/logic.js';
import { importNee } from './logic.js';
import './actions.js';

addTexts('nl', nl, 'snelraten'); addTexts('en', en, 'snelraten');
onBackupImport(data => { if (data && !Array.isArray(data)) importNee(data.swipeNee) });
