// Feature dagboek: logboek per jaar (sheet 'ylog') en jaaroverzicht (sheet 'wrapped').
import { registerSheet } from '../../core/router.js';
import { show, registerSheetRefresh, keepTop } from '../../core/sheets.js';
import { registerAttrs } from '../../core/actions.js';
import { addTexts, t } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import './style.css';
import { drawYLog, drawWrapped } from './screen.js';

addTexts('nl', nl, 'dagboek'); addTexts('en', en, 'dagboek');
const jaar = k => y => (/^\d{4}$/.test(y) ? { k, y } : null), onder = ['profiel', 'dagboek'];
registerSheet('ylog', drawYLog, { account: 'profiel', pad: 'logboek', id: d => d.y, van: jaar('ylog'), onder, titel: d => t('dagboek.logboek', { y: d.y }), attr: 'ylog' });
registerSheet('wrapped', drawWrapped, { account: 'profiel', pad: 'jaar', id: d => d.y, van: jaar('wrapped'), onder, titel: d => t('dagboek.jouwJaar', { y: d.y }), attr: 'wrapped' });
['wrapped', 'ylog'].forEach(k => registerSheetRefresh(k, keepTop));
registerAttrs({
  wrapped: (b, e, v) => show({ k: 'wrapped', y: v }),
  ylog: (b, e, v) => show({ k: 'ylog', y: v })
}, { account: 'profiel' });
