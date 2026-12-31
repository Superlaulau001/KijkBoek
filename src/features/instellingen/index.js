// Feature Instellingen: sheet 'settings' (het hoofdscherm) en 'instelling' (de pagina achter een regel, desc.id). Welke regels er zijn: lijst.js en regels.js.
// Met flags.instellingenLijst uit staat het oude scherm er weer, met de sheet 'services' (Mijn diensten).
import './style.css';
import { flags } from '../../flags.js';
import { registerSheet } from '../../core/router.js';
import { registerSheetRefresh, keepTop } from '../../core/sheets.js';
import { addTexts, t } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { drawSettings, drawServices, verversInstellingen } from './screen.js';
import { drawLijst, drawInstelling } from './lijst-screen.js';
import { drawOpnieuw } from './films-screen.js';
import { heeftPagina, instelling } from './lijst.js';
import './regels.js';
import './actions.js';

addTexts('nl', nl, 'instellingen'); addTexts('en', en, 'instellingen');
const lijst = () => flags.instellingenLijst;
registerSheet('settings', d => (lijst() ? drawLijst : drawSettings)(d), { pad: 'instellingen', titel: () => t('profiel.instellingen') });
registerSheet('instelling', drawInstelling, {
  pad: 'instellingen', id: d => d.id, op: 'settings', attr: 'instel', account: d => instelling(d.id)?.account,
  van: id => (lijst() && heeftPagina(id) ? { k: 'instelling', id } : null), weg: d => !lijst() || !heeftPagina(d.id), titel: d => instelling(d.id).naam(d)
});
registerSheet('opnieuwBeginnen', drawOpnieuw);   // een korte vraag over de pagina heen: geen eigen adres
registerSheet('services', drawServices, { account: 'diensten', onder: ['profiel'], titel: () => t('instellingen.dienstenTitel') });
registerSheetRefresh('services', keepTop); registerSheetRefresh('settings', () => (lijst() ? keepTop : verversInstellingen)()); registerSheetRefresh('instelling', keepTop);
