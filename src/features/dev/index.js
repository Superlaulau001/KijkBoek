// Feature dev (alleen met flags.devBackup): backup maken/terugzetten in Instellingen.
import { flags } from '../../flags.js';
import { addTexts } from '../../core/i18n/index.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { backupRij, backupKnoppen } from './screen.js';
import { initDevActions } from './actions.js';

addTexts('nl', nl, 'dev'); addTexts('en', en, 'dev');
if (flags.devBackup) {
  registerSettingsPart('rijen', backupRij);
  registerSettingsPart('beheer', () => (flags.instellingenLijst ? backupRij() : '') + backupKnoppen());
  initDevActions();
}
