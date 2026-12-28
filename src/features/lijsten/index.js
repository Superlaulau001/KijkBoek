// Feature lijsten: eigen verzamelingen (sheets 'lpick', 'lmake', 'list').
// Andere features gebruiken lijstenMuur() en lijstenRij() uit affiche.js en openLPick() uit actions.js.
import { registerSheet } from '../../core/router.js';
import { registerSheetRefresh, keepTop } from '../../core/sheets.js';
import { addTexts } from '../../core/i18n/index.js';
import { onBackupImport } from '../dev/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { drawLMake, drawList } from './screen.js';
import { drawLPick } from './kies-screen.js';
import { mergeLists, listOf } from './logic.js';
import './affiche.css';
import './kies.css';
import './style.css';
import './groot.css';
import './actions.js';

addTexts('nl', nl, 'lijsten'); addTexts('en', en, 'lijsten');
registerSheet('lpick', drawLPick);
registerSheet('lmake', drawLMake);
registerSheet('list', drawList, { account: 'lijst', pad: 'lijst', id: d => d.lid, van: lid => ({ k: 'list', lid }), onder: ['profiel', 'lijsten'], titel: d => listOf(d.lid)?.name, attr: 'list' });
// nieuwe gegevens: opnieuw tekenen, behalve als je net een naam typt
['list', 'lpick'].forEach(k => registerSheetRefresh(k, () => { if (!(document.activeElement && document.activeElement.id === 'ln')) keepTop() }));
onBackupImport(data => {
  const ls = data && Array.isArray(data.lijsten) ? data.lijsten.filter(l => l && l.id && l.name && Array.isArray(l.items)) : [];
  return { lijsten: mergeLists(ls) };
});
