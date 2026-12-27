// Feature profiel: de tab 'profiel' met vier onderdelen (S.cv, data-cv). Je kijklijst staat bij Lijsten: route tab/kijk opent hem daar.
import { registerTab, registerSheet } from '../../core/router.js';
import { registerSheetRefresh, keepTop } from '../../core/sheets.js';
import { registerOmleiding } from '../../core/shell.js';
import { addTexts, t } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import './style.css';
import './groot.css';
import { viewProfiel } from './screen.js';
import { drawKopKeuze, beeldRij } from './kop.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import { kiesDeel, opnieuw, thuis } from './actions.js';
import { openKijklijst } from '../kijklijst/actions.js';

addTexts('nl', nl, 'profiel'); addTexts('en', en, 'profiel');
registerTab({ id: 'profiel', account: 'profiel', view: viewProfiel, reset: opnieuw, thuis, order: 50,
  adres: { pad: 'profiel', veld: 'cv', delen: { profiel: '', dagboek: 'dagboek', films: 'films', lijsten: 'lijsten' }, titel: d => t('profiel.deel.' + d) } });
registerOmleiding('kijk', 'profiel', () => { kiesDeel('lijsten'); openKijklijst() });
registerSheet('kopkeuze', drawKopKeuze);
registerSheetRefresh('kopkeuze', keepTop);
registerSettingsPart('rijen', beeldRij);
