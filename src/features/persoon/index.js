// Feature persoon: het scherm van een regisseur of acteur (sheet 'person', route 'persoon') en favoriete makers.
import { registerSheet, registerRoute } from '../../core/router.js';
import { registerSheetRefresh } from '../../core/sheets.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { openOnbekend } from '../../ui/onbekend.js';
import { onBackupImport } from '../dev/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { drawPerson, refreshPerson } from './screen.js';
import { openPerson, persoonVan } from './actions.js';
import { mergeLikes } from './logic.js';

addTexts('nl', nl, 'persoon'); addTexts('en', en, 'persoon');
registerSheet('person', desc => (desc.onbekend ? openOnbekend() : drawPerson(desc)),
  { pad: 'persoon', id: d => d.id, van: persoonVan, titel: d => (d.onbekend ? t('ui.geenPaginaKop') : d.name), attr: 'person' });
registerSheetRefresh('person', refreshPerson);
registerRoute('persoon', ({ id, naam }) => openPerson(id, naam || ''));
onBackupImport(data => { if (data) mergeLikes(data.mensen) });
