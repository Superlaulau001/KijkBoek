// Feature lijsten: eigen verzamelingen (sheets 'lpick', 'lmake', 'list').
// Andere features gebruiken listsRow() uit screen.js en openLPick() uit actions.js.
import { registerSheet } from '../../core/router.js';
import { registerSheetRefresh, keepTop } from '../../core/sheets.js';
import { addTexts } from '../../core/i18n/index.js';
import { onWipe } from '../instellingen/logic.js';
import { onBackupImport } from '../dev/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { drawLPick, drawLMake, drawList } from './screen.js';
import { mergeLists, wipeLists } from './logic.js';
import './actions.js';

addTexts('nl', nl, 'lijsten'); addTexts('en', en, 'lijsten');
registerSheet('lpick', drawLPick);
registerSheet('lmake', drawLMake);
registerSheet('list', drawList);
// nieuwe gegevens: opnieuw tekenen, behalve als je net een naam typt
['list', 'lpick'].forEach(k => registerSheetRefresh(k, () => { if (!(document.activeElement && document.activeElement.id === 'ln')) keepTop() }));
onWipe(wipeLists);
onBackupImport(data => {
  const ls = data && Array.isArray(data.lijsten) ? data.lijsten.filter(l => l && l.id && l.name && Array.isArray(l.items)) : [];
  return { lijsten: mergeLists(ls) };
});
