// Feature dagboek: logboek per jaar (sheet 'ylog') en jaaroverzicht (sheet 'wrapped').
import { registerSheet } from '../../core/router.js';
import { show, registerSheetRefresh, keepTop } from '../../core/sheets.js';
import { registerAttrs } from '../../core/actions.js';
import { addTexts } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import './style.css';
import { drawYLog, drawWrapped } from './screen.js';

addTexts('nl', nl, 'dagboek'); addTexts('en', en, 'dagboek');
registerSheet('ylog', drawYLog);
registerSheet('wrapped', drawWrapped);
['wrapped', 'ylog'].forEach(k => registerSheetRefresh(k, keepTop));
registerAttrs({
  wrapped: (b, e, v) => show({ k: 'wrapped', y: v }),
  ylog: (b, e, v) => show({ k: 'ylog', y: v })
});
