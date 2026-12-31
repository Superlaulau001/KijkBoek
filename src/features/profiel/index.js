// Feature profiel: de tab 'profiel' met vier onderdelen (S.cv, data-cv). Je kijklijst staat bij Lijsten: route tab/kijk opent hem daar.
import { registerTab, registerSheet } from '../../core/router.js';
import { registerSheetRefresh, keepTop } from '../../core/sheets.js';
import { registerOmleiding, render } from '../../core/shell.js';
import { bijWachten } from '../../core/wachten.js';
import { addTexts, t } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import './style.css';
import './groot.css';
import './mij.css';
import { viewProfiel } from './screen.js';
import { drawKopKeuze, beeldRij, instelKop } from './kop.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import { onBackupImport } from '../dev/logic.js';
import { kiesDeel, opnieuw, thuis } from './actions.js';
import { drawMij, drawMijFoto } from './mij.js';
import { alleenHier, uitBackup } from './mij-logic.js';
import './mij-acties.js';
import { openKijklijst } from '../kijklijst/actions.js';

addTexts('nl', nl, 'profiel'); addTexts('en', en, 'profiel');
registerTab({ id: 'profiel', account: 'profiel', view: viewProfiel, reset: opnieuw, thuis, order: 50,
  adres: { pad: 'profiel', veld: 'cv', delen: { profiel: '', dagboek: 'dagboek', films: 'films', lijsten: 'lijsten' }, titel: d => t('profiel.deel.' + d) } });
registerOmleiding('kijk', 'profiel', () => { kiesDeel('lijsten'); openKijklijst() });
registerSheet('kopkeuze', drawKopKeuze);
registerSheetRefresh('kopkeuze', keepTop);
registerSheet('mij', drawMij);
registerSheet('mijfoto', drawMijFoto);
registerSettingsPart('rijen', beeldRij); registerSettingsPart('kop', instelKop);
// Log je uit terwijl je foto, naam of zin nog niet op je account staat, dan ben je die kwijt: dat zegt de app dan eerst.
bijWachten({ tel: alleenHier, stuur: () => {}, waarom: () => t('profiel.mij.alleenHier') });
onBackupImport(data => { if (data?.overMij) uitBackup(data.overMij).then(() => render(false)).catch(e => console.warn('Foto, naam en zin uit de backup mislukt:', e)) });
