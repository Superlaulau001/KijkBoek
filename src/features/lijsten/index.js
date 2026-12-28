// Feature lijsten: eigen verzamelingen (sheets 'list', 'lpick', 'lmake', 'lijstNaam').
// Andere features gebruiken lijstenOverzicht() en lijstenKort() uit overzicht.js en openLPick() uit actions.js.
import { registerSheet } from '../../core/router.js';
import { registerSheetRefresh, keepTop } from '../../core/sheets.js';
import { addTexts } from '../../core/i18n/index.js';
import { bijUitloggen } from '../../core/sessie.js';
import { onBackupImport } from '../dev/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { drawList } from './screen.js';
import { drawLMake, drawNaam, tekenMaken } from './maak-screen.js';
import { vergeetConcept } from './maak-logic.js';
import { drawLijstMenu } from './menu.js';
import { drawRijen, tekenRijen } from './rijen-screen.js';
import { drawLPick } from './kies-screen.js';
import { mergeLists, listOf } from './logic.js';
import './affiche.css';
import './overzicht.css';
import './kies.css';
import './pagina.css';
import './affiche-pagina.css';
import './menu.css';
import './maak.css';
import './rijen.css';
import './groot.css';
import './actions.js';
import './erbij-actions.js';
import './menu-actions.js';
import './maak-actions.js';

addTexts('nl', nl, 'lijsten'); addTexts('en', en, 'lijsten');
registerSheet('lpick', drawLPick);
registerSheet('lmake', drawLMake);
registerSheet('lijstNaam', drawNaam, { account: 'lijst' });
registerSheet('lijstMenu', drawLijstMenu, { account: 'lijst' });
registerSheet('lijstRijen', drawRijen, { account: 'lijst' });
registerSheet('list', drawList, { account: 'lijst', pad: 'lijst', id: d => d.lid, van: lid => ({ k: 'list', lid }), onder: ['profiel', 'lijsten'], titel: d => listOf(d.lid)?.name, attr: 'list' });
// nieuwe gegevens: opnieuw tekenen; bij het maken blijft het veld waarin je typt staan
['list', 'lpick', 'lijstNaam'].forEach(k => registerSheetRefresh(k, keepTop)); registerSheetRefresh('lmake', tekenMaken); registerSheetRefresh('lijstRijen', tekenRijen);
bijUitloggen(vergeetConcept);
onBackupImport(data => {
  const ls = data && Array.isArray(data.lijsten) ? data.lijsten.filter(l => l && l.id && l.name && Array.isArray(l.items)) : [];
  return { lijsten: mergeLists(ls) };
});
