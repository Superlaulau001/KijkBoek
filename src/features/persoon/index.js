// Feature persoon: het scherm van een regisseur of acteur (sheet 'person', route 'persoon') en favoriete makers.
import { registerSheet, registerRoute } from '../../core/router.js';
import { registerSheetRefresh } from '../../core/sheets.js';
import { addTexts } from '../../core/i18n/index.js';
import { onBackupImport } from '../dev/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { drawPerson, refreshPerson } from './screen.js';
import { openPerson } from './actions.js';
import { mergeLikes } from './logic.js';

addTexts('nl', nl, 'persoon'); addTexts('en', en, 'persoon');
registerSheet('person', drawPerson);
registerSheetRefresh('person', refreshPerson);
registerRoute('persoon', ({ id, naam }) => openPerson(id, naam || ''));
onBackupImport(data => { if (data) mergeLikes(data.mensen) });
