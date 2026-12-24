// Feature ontdek: de tab 'ontdek', met de maker van de week en de filmstraat (straat-screen.js, maker-screen.js). De inhoud komt
// uit bron.js. Is die er niet, dan staan er lege vakken zolang er nog iets komt (wacht.js), en anders een korte uitleg (insturen.js).
import './style.css';
import './straat.css';
import './maker.css';
import './banen.css';
import './groot.css';
import { registerTab, registerSheet } from '../../core/router.js';
import { registerActions } from '../../core/actions.js';
import { show } from '../../core/sheets.js';
import { addTexts, t } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { bron, onderweg, teZien } from './bron.js';
import { viewStraat } from './straat-screen.js';
import { viewLeeg, drawTalent } from './insturen.js';
import { viewWacht } from './wacht.js';
import { beginOpnieuw } from './straat-stand.js';
import { ververs } from './actions.js';

addTexts('nl', nl, 'ontdek'); addTexts('en', en, 'ontdek');
registerTab({ id: 'ontdek', view: m => { ververs(); (bron() ? viewStraat : onderweg() ? viewWacht : viewLeeg)(m) }, reset: beginOpnieuw, enabled: teZien, order: 20, adres: { pad: 'ontdek', titel: () => t('tab.ontdek') } });
registerSheet('talent', drawTalent, { onder: ['ontdek'], titel: () => t('ontdek.talent') });
registerActions({ talent: () => show({ k: 'talent' }) });
